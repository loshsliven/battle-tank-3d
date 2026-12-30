"""
DEFENSE BUDGET — Modular Multi-Part Hero Tank Kit Builder (Blender 4.0.2)

Generates 19 beveled, riveted, UV-mapped, shared-pivot .glb parts in assets/models/modular/
so ANY Hull + Tracks + Armor Kit + Turret + Barrel snaps together cleanly with:
  - Independent rotating Turret (yaw)
  - Independent recoiling Barrel (local -Z kick)
  - Live Paint & Spray tinting in WebGL2 (and direct drag-and-drop into Unreal Engine!)

Blender uses Z-up, front = +Y  ->  glTF export (export_yup=True) outputs Y-up, front = -Z / +Z
We orient tank FRONT toward Blender -Y so glTF export_yup=True yields FRONT = +Z!
Run:
  blender --background --python tools/blender_build_modular_tank.py
"""

import json
import math
import os
import struct
import bpy
import bmesh
from mathutils import Matrix, Vector

OUT_DIR = "/home/loshkotel/.gemini/antigravity/scratch/battle-tank-3d/assets/models/modular"
os.makedirs(OUT_DIR, exist_ok=True)


def clear_scene():
    bpy.ops.wm.read_factory_settings(use_empty=True)


def new_mesh_obj(name):
    me = bpy.data.meshes.new(name)
    obj = bpy.data.objects.new(name, me)
    bpy.context.collection.objects.link(obj)
    return obj


def bm_box(bm, sx, sy, sz, loc=(0, 0, 0), rot=(0, 0, 0), bevel=0.015, segs=2):
    mat = Matrix.Translation(loc) @ Matrix.Rotation(rot[2], 4, 'Z') @ Matrix.Rotation(rot[1], 4, 'Y') @ Matrix.Rotation(rot[0], 4, 'X') @ Matrix.Diagonal((sx, sy, sz, 1.0))
    ret = bmesh.ops.create_cube(bm, size=1.0, matrix=mat)
    verts = ret["verts"]
    if bevel > 0:
        edges = list({e for v in verts for e in v.link_edges})
        bmesh.ops.bevel(bm, geom=edges, offset=bevel, segments=segs, profile=0.5, affect='EDGES', clamp_overlap=True)
    return verts


def bm_cyl(bm, r, h, segs=16, loc=(0, 0, 0), rot=(0, 0, 0), r2=None):
    mat = Matrix.Translation(loc) @ Matrix.Rotation(rot[2], 4, 'Z') @ Matrix.Rotation(rot[1], 4, 'Y') @ Matrix.Rotation(rot[0], 4, 'X')
    ret = bmesh.ops.create_cone(
        bm, cap_ends=True, cap_tris=False, segments=segs,
        radius1=r, radius2=(r if r2 is None else r2), depth=h, matrix=mat
    )
    return ret["verts"]


def bm_box_uv(bm, scale=1.8):
    uv_layer = bm.loops.layers.uv.verify()
    for f in bm.faces:
        n = f.normal
        ax, ay, az = abs(n.x), abs(n.y), abs(n.z)
        for loop in f.loops:
            co = loop.vert.co
            if az >= ax and az >= ay:
                loop[uv_layer].uv = (co.x * scale, co.y * scale)
            elif ax >= ay:
                loop[uv_layer].uv = (co.y * scale, co.z * scale)
            else:
                loop[uv_layer].uv = (co.x * scale, co.z * scale)


def export_glb_pure(out_path, bm):
    """Zero-dependency pure-Python GLB exporter (Blender Z-up, front=-Y -> glTF Y-up, front=+Z)."""
    bmesh.ops.triangulate(bm, faces=bm.faces)
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    uv_layer = bm.loops.layers.uv.verify()

    pos = []
    nrm = []
    uvs = []
    idx = []
    min_p = [1e9, 1e9, 1e9]
    max_p = [-1e9, -1e9, -1e9]

    k = 0
    for f in bm.faces:
        fn = f.normal
        # Blender (x, y, z) with front=-Y -> glTF (x, z, -y) with front=+Z
        nx, ny, nz = fn.x, fn.z, -fn.y
        nlen = math.sqrt(nx * nx + ny * ny + nz * nz) or 1.0
        nx /= nlen; ny /= nlen; nz /= nlen
        for loop in f.loops:
            co = loop.vert.co
            gx, gy, gz = co.x, co.z, -co.y
            pos.extend((gx, gy, gz))
            nrm.extend((nx, ny, nz))
            uv = loop[uv_layer].uv
            uvs.extend((uv.x, 1.0 - uv.y))
            idx.append(k)
            if gx < min_p[0]: min_p[0] = gx
            if gy < min_p[1]: min_p[1] = gy
            if gz < min_p[2]: min_p[2] = gz
            if gx > max_p[0]: max_p[0] = gx
            if gy > max_p[1]: max_p[1] = gy
            if gz > max_p[2]: max_p[2] = gz
            k += 1

    pos_b = struct.pack(f"<{len(pos)}f", *pos)
    nrm_b = struct.pack(f"<{len(nrm)}f", *nrm)
    uv_b  = struct.pack(f"<{len(uvs)}f", *uvs)
    idx_b = struct.pack(f"<{len(idx)}I", *idx)

    bin_data = bytearray()
    def append_chunk(raw):
        off = len(bin_data)
        bin_data.extend(raw)
        while len(bin_data) % 4 != 0:
            bin_data.append(0)
        return off, len(raw)

    off_p, len_p = append_chunk(pos_b)
    off_n, len_n = append_chunk(nrm_b)
    off_u, len_u = append_chunk(uv_b)
    off_i, len_i = append_chunk(idx_b)

    gltf = {
        "asset": {"version": "2.0", "generator": "DEFENSE BUDGET Blender 4.0.2"},
        "scene": 0,
        "scenes": [{"nodes": [0]}],
        "nodes": [{"mesh": 0, "name": os.path.splitext(os.path.basename(out_path))[0]}],
        "meshes": [{
            "primitives": [{
                "attributes": {"POSITION": 0, "NORMAL": 1, "TEXCOORD_0": 2},
                "indices": 3,
                "mode": 4
            }]
        }],
        "buffers": [{"byteLength": len(bin_data)}],
        "bufferViews": [
            {"buffer": 0, "byteOffset": off_p, "byteLength": len_p, "target": 34962},
            {"buffer": 0, "byteOffset": off_n, "byteLength": len_n, "target": 34962},
            {"buffer": 0, "byteOffset": off_u, "byteLength": len_u, "target": 34962},
            {"buffer": 0, "byteOffset": off_i, "byteLength": len_i, "target": 34963},
        ],
        "accessors": [
            {"bufferView": 0, "componentType": 5126, "count": k, "type": "VEC3", "min": min_p, "max": max_p},
            {"bufferView": 1, "componentType": 5126, "count": k, "type": "VEC3"},
            {"bufferView": 2, "componentType": 5126, "count": k, "type": "VEC2"},
            {"bufferView": 3, "componentType": 5125, "count": k, "type": "SCALAR"},
        ],
    }
    json_b = json.dumps(gltf, separators=(",", ":")).encode("utf-8")
    while len(json_b) % 4 != 0:
        json_b += b" "

    total_len = 12 + 8 + len(json_b) + 8 + len(bin_data)
    with open(out_path, "wb") as f:
        f.write(struct.pack("<III", 0x46546C67, 2, total_len))
        f.write(struct.pack("<II", len(json_b), 0x4E4F534A))
        f.write(json_b)
        f.write(struct.pack("<II", len(bin_data), 0x004E4942))
        f.write(bin_data)
    return k // 3


def finish_and_export(name, bm, uv_scale=1.9, smooth=False):
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    bm_box_uv(bm, scale=uv_scale)
    out_path = os.path.join(OUT_DIR, f"{name}.glb")
    tris = export_glb_pure(out_path, bm)
    bm.free()
    print(f"[MODULAR] {name:16s} -> {tris:5d} tris | {os.path.getsize(out_path):6d} B")


# ============================================================
# NOTE ON COORDINATES:
#   Blender local:  X = right,  -Y = FRONT,  +Z = UP
#   After glTF Y-up export: X = right, +Z = FRONT, +Y = UP
# ============================================================

def build_hull_surplus():
    """Humble starter MK I surplus tank hull (simple welded box + visor + basic exhaust)."""
    clear_scene(); bm = bmesh.new()
    bm_box(bm, 0.56, 0.78, 0.24, loc=(0, 0.0, 0.26), bevel=0.02, segs=2)
    # Sloped front glacis
    bm_box(bm, 0.52, 0.20, 0.14, loc=(0, -0.37, 0.23), rot=(math.radians(32), 0, 0), bevel=0.014, segs=1)
    # Simple mudguards
    for sx in (-0.34, 0.34):
        bm_box(bm, 0.15, 0.80, 0.035, loc=(sx, 0.0, 0.32), bevel=0.008, segs=1)
    # Driver visor & tiny rear exhaust
    bm_box(bm, 0.14, 0.05, 0.05, loc=(-0.10, -0.36, 0.31), bevel=0.005, segs=1)
    bm_cyl(bm, 0.03, 0.20, segs=10, loc=(0.14, 0.38, 0.33), rot=(math.radians(12), 0, 0))
    # Rear engine vent
    bm_box(bm, 0.32, 0.18, 0.04, loc=(0, 0.24, 0.39), bevel=0.006, segs=1)
    finish_and_export("hull_surplus", bm)


def build_hull_wedge():
    """Sleek low-profile sloped wedge scout hull."""
    clear_scene(); bm = bmesh.new()
    bm_box(bm, 0.58, 0.72, 0.20, loc=(0, 0.04, 0.25), bevel=0.022, segs=2)
    bm_box(bm, 0.56, 0.32, 0.13, loc=(0, -0.32, 0.22), rot=(math.radians(22), 0, 0), bevel=0.016, segs=2)
    for sx in (-0.34, 0.34):
        bm_box(bm, 0.14, 0.84, 0.04, loc=(sx, -0.02, 0.30), bevel=0.01, segs=1)
        bm_box(bm, 0.08, 0.24, 0.06, loc=(sx * 0.78, 0.36, 0.32), bevel=0.01, segs=1)
    # Twin slanted rear thrusters
    for sx in (-0.16, 0.16):
        bm_cyl(bm, 0.04, 0.18, segs=12, loc=(sx, 0.43, 0.26), rot=(math.radians(82), 0, 0), r2=0.05)
    bm_box(bm, 0.16, 0.05, 0.04, loc=(0, -0.34, 0.28), bevel=0.005, segs=1)
    finish_and_export("hull_wedge", bm)


def build_hull_heavy():
    """Wide chunky heavy brawler hull with thick front dozer plate & fuel drums."""
    clear_scene(); bm = bmesh.new()
    bm_box(bm, 0.68, 0.86, 0.28, loc=(0, 0.0, 0.28), bevel=0.025, segs=2)
    bm_box(bm, 0.64, 0.22, 0.18, loc=(0, -0.41, 0.24), rot=(math.radians(28), 0, 0), bevel=0.018, segs=2)
    # Wide reinforced fenders
    for sx in (-0.41, 0.41):
        bm_box(bm, 0.18, 0.88, 0.045, loc=(sx, 0.0, 0.36), bevel=0.01, segs=1)
        bm_box(bm, 0.16, 0.10, 0.10, loc=(sx, -0.41, 0.27), rot=(math.radians(36), 0, 0), bevel=0.008, segs=1)
    # Bow MG & tow hooks
    bm_cyl(bm, 0.022, 0.18, segs=10, loc=(0.17, -0.48, 0.30), rot=(math.radians(90), 0, 0))
    for sx in (-0.22, 0.22):
        bm_box(bm, 0.05, 0.07, 0.07, loc=(sx, -0.47, 0.22), bevel=0.008, segs=1)
    # Rear fuel drums
    for sx in (-0.19, 0.19):
        bm_cyl(bm, 0.07, 0.28, segs=12, loc=(sx, 0.47, 0.32), rot=(0, math.radians(90), 0))
    # Rear engine grill
    bm_box(bm, 0.44, 0.20, 0.05, loc=(0, 0.28, 0.43), bevel=0.008, segs=1)
    finish_and_export("hull_heavy", bm)


def build_hull_royal():
    """Endgame Prestige '800-Billion-Dollar' Royal Gilded Hull (sponsons, filigree rails, stacks)."""
    clear_scene(); bm = bmesh.new()
    bm_box(bm, 0.68, 0.86, 0.28, loc=(0, 0.0, 0.28), bevel=0.028, segs=3)
    bm_box(bm, 0.62, 0.26, 0.18, loc=(0, -0.41, 0.25), rot=(math.radians(30), 0, 0), bevel=0.02, segs=2)
    # Ornate front trim ridge + heavy bow MG
    bm_box(bm, 0.56, 0.05, 0.05, loc=(0, -0.44, 0.30), bevel=0.01, segs=2)
    bm_cyl(bm, 0.026, 0.22, segs=12, loc=(0.16, -0.50, 0.30), rot=(math.radians(90), 0, 0))
    bm_box(bm, 0.15, 0.06, 0.06, loc=(-0.12, -0.40, 0.34), bevel=0.008, segs=1)
    # Twin gilded side sponsons & vertical exhaust stacks
    for sx in (-0.42, 0.42):
        bm_box(bm, 0.19, 0.90, 0.05, loc=(sx, 0.0, 0.36), bevel=0.012, segs=2)
        bm_box(bm, 0.12, 0.48, 0.12, loc=(sx * 0.94, 0.04, 0.41), bevel=0.015, segs=2)
        bm_cyl(bm, 0.036, 0.24, segs=12, loc=(sx * 0.55, 0.40, 0.46), rot=(math.radians(-8), 0, 0))
        bm_cyl(bm, 0.046, 0.04, segs=12, loc=(sx * 0.55, 0.41, 0.58))
    # Rear stowage rack + heavy tow shackles
    bm_box(bm, 0.48, 0.16, 0.08, loc=(0, 0.42, 0.40), bevel=0.01, segs=1)
    for sx in (-0.23, 0.23):
        bm_box(bm, 0.055, 0.08, 0.08, loc=(sx, -0.48, 0.21), bevel=0.012, segs=2)
    finish_and_export("hull_royal", bm)


# ---------------- TRACKS / CHAINS ----------------

def _build_track_set(name, width=0.14, x_off=0.35, radius=0.135, wheel_n=4, spikes=False, length=0.82):
    clear_scene(); bm = bmesh.new()
    for sx in (-x_off, x_off):
        # Upper/lower track belt
        bm_box(bm, width, length - radius * 1.4, radius * 1.9, loc=(sx, 0.0, radius + 0.01), bevel=0.025, segs=2)
        # Front & rear sprocket drums
        for sy in (-length * 0.42, length * 0.42):
            bm_cyl(bm, radius, width * 1.02, segs=16, loc=(sx, sy, radius + 0.01), rot=(0, math.radians(90), 0))
        # Road wheels
        for i in range(wheel_n):
            t = -0.34 + (0.68 * i / max(1, wheel_n - 1))
            bm_cyl(bm, radius * 0.72, width * 1.12, segs=14, loc=(sx, t * length / 0.82, radius * 0.86), rot=(0, math.radians(90), 0))
        # External cleat ribs for crisp silhouette readability
        for k in range(7):
            yk = -length * 0.36 + k * (length * 0.72 / 6)
            bm_box(bm, width * 1.06, 0.028, 0.022, loc=(sx, yk, radius * 2.0), bevel=0.004, segs=1)
        if spikes:
            for k in range(5):
                yk = -length * 0.30 + k * (length * 0.60 / 4)
                bm_box(bm, 0.04, 0.05, 0.07, loc=(sx + (width * 0.56 if sx > 0 else -width * 0.56), yk, radius * 1.1), bevel=0.006, segs=1)
            # Front ramming bumper bar
            bm_box(bm, width * 0.9, 0.09, 0.09, loc=(sx, -length * 0.50, radius * 1.15), rot=(math.radians(35), 0, 0), bevel=0.008, segs=1)
    finish_and_export(name, bm, uv_scale=2.5)


# ---------------- SIDE ARMOR KITS ----------------

def build_armor_sandbags():
    clear_scene(); bm = bmesh.new()
    for sx in (-0.36, 0.36):
        for k in range(4):
            yk = -0.26 + k * 0.175
            bm_box(bm, 0.10, 0.15, 0.08, loc=(sx, yk, 0.37), bevel=0.028, segs=2)
    for sx in (-0.15, 0.0, 0.15):
        bm_box(bm, 0.14, 0.11, 0.075, loc=(sx, -0.35, 0.36), bevel=0.026, segs=2)
    finish_and_export("armor_sandbags", bm)


def build_armor_era():
    """Reactive ERA armor brick panels along both flanks + front nose."""
    clear_scene(); bm = bmesh.new()
    for sx in (-0.43, 0.43):
        for k in range(5):
            yk = -0.32 + k * 0.16
            bm_box(bm, 0.065, 0.135, 0.14, loc=(sx, yk, 0.25), bevel=0.012, segs=1)
    for sx in (-0.18, 0.0, 0.18):
        bm_box(bm, 0.15, 0.06, 0.10, loc=(sx, -0.45, 0.26), rot=(math.radians(30), 0, 0), bevel=0.01, segs=1)
    finish_and_export("armor_era", bm)


def build_armor_skirts():
    """Prestige sculpted brass side skirts wrapping the tracks + front brow."""
    clear_scene(); bm = bmesh.new()
    for sx in (-0.46, 0.46):
        bm_box(bm, 0.06, 0.88, 0.17, loc=(sx, 0.0, 0.26), bevel=0.016, segs=2)
        for k in range(3):
            bm_box(bm, 0.08, 0.04, 0.18, loc=(sx, -0.26 + k * 0.26, 0.26), bevel=0.008, segs=1)
    bm_box(bm, 0.72, 0.07, 0.09, loc=(0, -0.49, 0.24), rot=(math.radians(32), 0, 0), bevel=0.014, segs=2)
    finish_and_export("armor_skirts", bm)


# ---------------- TURRETS (pivot at X=0, Y=0, Z=0!) ----------------

def build_turret_std():
    clear_scene(); bm = bmesh.new()
    bm_cyl(bm, 0.24, 0.18, segs=16, loc=(0, 0.02, 0.49), r2=0.20)
    bm_box(bm, 0.24, 0.18, 0.14, loc=(0, -0.17, 0.48), bevel=0.018, segs=2)
    bm_cyl(bm, 0.09, 0.04, segs=12, loc=(-0.06, 0.04, 0.60))
    finish_and_export("turret_std", bm)


def build_turret_scout():
    clear_scene(); bm = bmesh.new()
    bm_box(bm, 0.36, 0.42, 0.14, loc=(0, 0.02, 0.47), bevel=0.025, segs=2)
    bm_box(bm, 0.28, 0.20, 0.11, loc=(0, -0.18, 0.46), rot=(math.radians(15), 0, 0), bevel=0.016, segs=2)
    bm_box(bm, 0.11, 0.12, 0.09, loc=(0.21, -0.02, 0.48), bevel=0.012, segs=1)  # optics pod
    bm_cyl(bm, 0.012, 0.34, segs=8, loc=(-0.13, 0.16, 0.68))  # whip antenna
    finish_and_export("turret_scout", bm)


def build_turret_siege():
    clear_scene(); bm = bmesh.new()
    bm_box(bm, 0.48, 0.50, 0.22, loc=(0, 0.04, 0.52), bevel=0.024, segs=2)
    bm_box(bm, 0.34, 0.16, 0.16, loc=(0, -0.22, 0.50), bevel=0.018, segs=2)
    # Rear bustle ammo rack
    bm_box(bm, 0.42, 0.20, 0.17, loc=(0, 0.32, 0.53), bevel=0.018, segs=1)
    bm_cyl(bm, 0.10, 0.05, segs=14, loc=(0.08, 0.04, 0.65))
    finish_and_export("turret_siege", bm)


def build_turret_royal():
    clear_scene(); bm = bmesh.new()
    bm_box(bm, 0.44, 0.48, 0.21, loc=(0, 0.02, 0.52), bevel=0.032, segs=3)
    # Sloped cheek armor
    for sx in (-0.23, 0.23):
        bm_box(bm, 0.08, 0.30, 0.16, loc=(sx, -0.04, 0.51), rot=(0, 0, math.radians(-12 if sx > 0 else 12)), bevel=0.016, segs=2)
    bm_box(bm, 0.32, 0.16, 0.16, loc=(0, -0.22, 0.51), bevel=0.02, segs=2)
    # Rear bustle + cupola hatch + periscope + antenna
    bm_box(bm, 0.38, 0.18, 0.14, loc=(0, 0.30, 0.52), bevel=0.016, segs=2)
    bm_cyl(bm, 0.11, 0.055, segs=16, loc=(0, 0.02, 0.65))
    bm_box(bm, 0.06, 0.07, 0.06, loc=(-0.12, -0.10, 0.64), bevel=0.008, segs=1)
    bm_cyl(bm, 0.012, 0.38, segs=8, loc=(0.16, 0.22, 0.72))
    finish_and_export("turret_royal", bm)


# ---------------- BARRELS (pivot matches turret recoil!) ----------------

def build_barrel_single():
    clear_scene(); bm = bmesh.new()
    bm_cyl(bm, 0.042, 0.58, segs=14, loc=(0, -0.44, 0.50), rot=(math.radians(90), 0, 0))
    bm_cyl(bm, 0.058, 0.09, segs=14, loc=(0, -0.72, 0.50), rot=(math.radians(90), 0, 0))
    finish_and_export("barrel_single", bm)


def build_barrel_long():
    clear_scene(); bm = bmesh.new()
    bm_cyl(bm, 0.036, 0.88, segs=14, loc=(0, -0.58, 0.50), rot=(math.radians(90), 0, 0))
    # Split-rail collar bands
    for sy in (-0.36, -0.62, -0.92):
        bm_box(bm, 0.09, 0.06, 0.09, loc=(0, sy, 0.50), bevel=0.01, segs=1)
    finish_and_export("barrel_long", bm)


def build_barrel_mortar():
    clear_scene(); bm = bmesh.new()
    bm_cyl(bm, 0.088, 0.42, segs=16, loc=(0, -0.37, 0.52), rot=(math.radians(90), 0, 0))
    bm_cyl(bm, 0.115, 0.10, segs=16, loc=(0, -0.56, 0.52), rot=(math.radians(90), 0, 0))
    bm_box(bm, 0.22, 0.12, 0.16, loc=(0, -0.22, 0.51), bevel=0.015, segs=1)
    finish_and_export("barrel_mortar", bm)


def build_barrel_twin():
    clear_scene(); bm = bmesh.new()
    for sx in (-0.09, 0.09):
        bm_cyl(bm, 0.044, 0.64, segs=14, loc=(sx, -0.47, 0.51), rot=(math.radians(90), 0, 0))
        bm_cyl(bm, 0.060, 0.10, segs=14, loc=(sx, -0.78, 0.51), rot=(math.radians(90), 0, 0))
        bm_cyl(bm, 0.056, 0.16, segs=14, loc=(sx, -0.28, 0.51), rot=(math.radians(90), 0, 0))
    finish_and_export("barrel_twin", bm)


if __name__ == "__main__":
    # 4 Hulls
    build_hull_surplus()
    build_hull_wedge()
    build_hull_heavy()
    build_hull_royal()
    # 4 Track / Chain sets
    _build_track_set("tracks_std",    width=0.14, x_off=0.35, radius=0.13, wheel_n=4, spikes=False, length=0.80)
    _build_track_set("tracks_wide",   width=0.20, x_off=0.37, radius=0.14, wheel_n=5, spikes=False, length=0.86)
    _build_track_set("tracks_fast",   width=0.12, x_off=0.34, radius=0.115,wheel_n=5, spikes=False, length=0.84)
    _build_track_set("tracks_spiked", width=0.18, x_off=0.38, radius=0.145,wheel_n=4, spikes=True,  length=0.88)
    # 3 Side Armor kits
    build_armor_sandbags()
    build_armor_era()
    build_armor_skirts()
    # 4 Turrets
    build_turret_std()
    build_turret_scout()
    build_turret_siege()
    build_turret_royal()
    # 4 Barrels
    build_barrel_single()
    build_barrel_long()
    build_barrel_mortar()
    build_barrel_twin()
    print(f"[MODULAR] DONE! Built 19 modular GLBs in {OUT_DIR}")
