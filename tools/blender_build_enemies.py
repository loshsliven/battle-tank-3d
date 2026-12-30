"""
DEFENSE BUDGET — Distinct Per-Role Enemy Tank GLB Builder (Blender 4.0.2)

Generates 6 unmistakable, beveled, UV-mapped enemy tank silhouettes in assets/models/modular/:
  - enemy_scout.glb     (agile patrol buggy-tank, light turret, rear jerrycans, whip antenna)
  - enemy_mortar.glb    (squat wide siege hull, giant bell mortar, ammo rack)
  - enemy_engineer.glb  (support repair rig, rear boom arm, radar dish, cargo packs)
  - enemy_convoy.glb    (golden armored loot hauler, tall bullion cargo bay, roof bars)
  - enemy_sniper.glb    (sleek wedge hull, extra-long split-rail sniper barrel, optics pod)
  - enemy_shielder.glb  (wide armored front blast-shield plow, heavy boxy turret)

Zero external deps (pure-Python GLB writer). Front = Blender -Y -> glTF +Z.
"""

import json
import math
import os
import struct
import bpy
import bmesh
from mathutils import Matrix

OUT_DIR = "/home/loshkotel/.gemini/antigravity/scratch/battle-tank-3d/assets/models/modular"
os.makedirs(OUT_DIR, exist_ok=True)


def clear_scene():
    bpy.ops.wm.read_factory_settings(use_empty=True)


def bm_box(bm, sx, sy, sz, loc=(0, 0, 0), rot=(0, 0, 0), bevel=0.015, segs=2):
    mat = Matrix.Translation(loc) @ Matrix.Rotation(rot[2], 4, 'Z') @ Matrix.Rotation(rot[1], 4, 'Y') @ Matrix.Rotation(rot[0], 4, 'X') @ Matrix.Diagonal((sx, sy, sz, 1.0))
    ret = bmesh.ops.create_cube(bm, size=1.0, matrix=mat)
    verts = ret["verts"]
    if bevel > 0:
        edges = list({e for v in verts for e in v.link_edges})
        bmesh.ops.bevel(bm, geom=edges, offset=bevel, segments=segs, profile=0.5, affect='EDGES', clamp_overlap=True)
    return verts


def bm_cyl(bm, r, h, segs=14, loc=(0, 0, 0), rot=(0, 0, 0), r2=None):
    mat = Matrix.Translation(loc) @ Matrix.Rotation(rot[2], 4, 'Z') @ Matrix.Rotation(rot[1], 4, 'Y') @ Matrix.Rotation(rot[0], 4, 'X')
    ret = bmesh.ops.create_cone(
        bm, cap_ends=True, cap_tris=False, segments=segs,
        radius1=r, radius2=(r if r2 is None else r2), depth=h, matrix=mat
    )
    return ret["verts"]


def add_tracks(bm, x_off=0.33, width=0.13, length=0.76, radius=0.125, wheels=4):
    for sx in (-x_off, x_off):
        bm_box(bm, width, length - radius * 1.4, radius * 1.85, loc=(sx, 0.0, radius + 0.01), bevel=0.022, segs=2)
        for sy in (-length * 0.42, length * 0.42):
            bm_cyl(bm, radius, width * 1.02, segs=14, loc=(sx, sy, radius + 0.01), rot=(0, math.radians(90), 0))
        for i in range(wheels):
            t = -0.32 + 0.64 * i / max(1, wheels - 1)
            bm_cyl(bm, radius * 0.68, width * 1.12, segs=12, loc=(sx, t * length / 0.78, radius * 0.85), rot=(0, math.radians(90), 0))


def bm_box_uv(bm, scale=2.0):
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


def export_glb(name, bm, uv_scale=2.0):
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    bm_box_uv(bm, uv_scale)
    bmesh.ops.triangulate(bm, faces=bm.faces)
    uv_layer = bm.loops.layers.uv.verify()
    pos, nrm, uvs, idx = [], [], [], []
    min_p, max_p = [1e9]*3, [-1e9]*3
    k = 0
    for f in bm.faces:
        fn = f.normal
        nx, ny, nz = fn.x, fn.z, -fn.y
        nl = math.sqrt(nx*nx + ny*ny + nz*nz) or 1.0
        nx /= nl; ny /= nl; nz /= nl
        for loop in f.loops:
            co = loop.vert.co
            gx, gy, gz = co.x, co.z, -co.y
            pos.extend((gx, gy, gz))
            nrm.extend((nx, ny, nz))
            uv = loop[uv_layer].uv
            uvs.extend((uv.x, 1.0 - uv.y))
            idx.append(k)
            min_p = [min(min_p[0], gx), min(min_p[1], gy), min(min_p[2], gz)]
            max_p = [max(max_p[0], gx), max(max_p[1], gy), max(max_p[2], gz)]
            k += 1
    bm.free()

    raw_p = struct.pack(f"<{len(pos)}f", *pos)
    raw_n = struct.pack(f"<{len(nrm)}f", *nrm)
    raw_u = struct.pack(f"<{len(uvs)}f", *uvs)
    raw_i = struct.pack(f"<{len(idx)}I", *idx)
    buf = bytearray()
    def put(b):
        off = len(buf); buf.extend(b)
        while len(buf) % 4: buf.append(0)
        return off, len(b)
    op, lp = put(raw_p); on, ln = put(raw_n); ou, lu = put(raw_u); oi, li = put(raw_i)
    gltf = {
        "asset": {"version": "2.0", "generator": "DEFENSE BUDGET Blender 4.0.2"},
        "scene": 0, "scenes": [{"nodes": [0]}],
        "nodes": [{"mesh": 0, "name": name}],
        "meshes": [{"primitives": [{"attributes": {"POSITION": 0, "NORMAL": 1, "TEXCOORD_0": 2}, "indices": 3, "mode": 4}]}],
        "buffers": [{"byteLength": len(buf)}],
        "bufferViews": [
            {"buffer": 0, "byteOffset": op, "byteLength": lp, "target": 34962},
            {"buffer": 0, "byteOffset": on, "byteLength": ln, "target": 34962},
            {"buffer": 0, "byteOffset": ou, "byteLength": lu, "target": 34962},
            {"buffer": 0, "byteOffset": oi, "byteLength": li, "target": 34963},
        ],
        "accessors": [
            {"bufferView": 0, "componentType": 5126, "count": k, "type": "VEC3", "min": min_p, "max": max_p},
            {"bufferView": 1, "componentType": 5126, "count": k, "type": "VEC3"},
            {"bufferView": 2, "componentType": 5126, "count": k, "type": "VEC2"},
            {"bufferView": 3, "componentType": 5125, "count": k, "type": "SCALAR"},
        ],
    }
    jb = json.dumps(gltf, separators=(",", ":")).encode("utf-8")
    while len(jb) % 4: jb += b" "
    out_path = os.path.join(OUT_DIR, f"{name}.glb")
    with open(out_path, "wb") as f:
        f.write(struct.pack("<III", 0x46546C67, 2, 12 + 8 + len(jb) + 8 + len(buf)))
        f.write(struct.pack("<II", len(jb), 0x4E4F534A)); f.write(jb)
        f.write(struct.pack("<II", len(buf), 0x004E4942)); f.write(buf)
    print(f"[ENEMY] {name:16s} -> {k//3:5d} tris | {os.path.getsize(out_path):6d} B")


def build_scout():
    clear_scene(); bm = bmesh.new()
    add_tracks(bm, x_off=0.31, width=0.11, length=0.72, radius=0.115, wheels=3)
    bm_box(bm, 0.48, 0.66, 0.21, loc=(0, 0.0, 0.24), bevel=0.02, segs=2)
    bm_box(bm, 0.44, 0.20, 0.12, loc=(0, -0.32, 0.21), rot=(math.radians(34), 0, 0), bevel=0.014, segs=1)
    # Compact sloped scout turret + stub gun + rear antenna & jerrycans
    bm_box(bm, 0.30, 0.34, 0.15, loc=(0, 0.02, 0.42), bevel=0.02, segs=2)
    bm_cyl(bm, 0.036, 0.48, segs=12, loc=(0, -0.36, 0.43), rot=(math.radians(90), 0, 0))
    bm_cyl(bm, 0.012, 0.44, segs=8, loc=(0.11, 0.14, 0.68))
    for sx in (-0.15, 0.15):
        bm_box(bm, 0.09, 0.10, 0.12, loc=(sx, 0.36, 0.31), bevel=0.01, segs=1)
    export_glb("enemy_scout", bm)


def build_mortar():
    clear_scene(); bm = bmesh.new()
    add_tracks(bm, x_off=0.38, width=0.17, length=0.84, radius=0.135, wheels=4)
    bm_box(bm, 0.64, 0.80, 0.26, loc=(0, 0.0, 0.26), bevel=0.024, segs=2)
    # Open-top siege bustle + massive upward-angled stubby bell mortar!
    bm_box(bm, 0.56, 0.52, 0.18, loc=(0, 0.08, 0.47), bevel=0.02, segs=2)
    bm_cyl(bm, 0.105, 0.52, segs=16, loc=(0, -0.22, 0.58), rot=(math.radians(52), 0, 0), r2=0.145)
    bm_cyl(bm, 0.16, 0.08, segs=16, loc=(0, -0.40, 0.72), rot=(math.radians(52), 0, 0))
    # Rear ammo shells rack
    for sx in (-0.16, 0.0, 0.16):
        bm_cyl(bm, 0.045, 0.18, segs=10, loc=(sx, 0.36, 0.44))
    export_glb("enemy_mortar", bm)


def build_engineer():
    clear_scene(); bm = bmesh.new()
    add_tracks(bm, x_off=0.34, width=0.13, length=0.78, radius=0.125, wheels=4)
    bm_box(bm, 0.56, 0.74, 0.24, loc=(0, 0.0, 0.25), bevel=0.02, segs=2)
    # Boxy repair cabin + glowing cross dish + rear crane arm!
    bm_box(bm, 0.42, 0.44, 0.20, loc=(0, 0.05, 0.46), bevel=0.02, segs=2)
    bm_cyl(bm, 0.032, 0.38, segs=10, loc=(0, -0.34, 0.46), rot=(math.radians(90), 0, 0))
    # Repair radar dish on roof
    bm_cyl(bm, 0.035, 0.14, segs=10, loc=(-0.10, 0.06, 0.62))
    bm_cyl(bm, 0.15, 0.045, segs=14, loc=(-0.10, 0.06, 0.70), rot=(math.radians(58), 0, 0), r2=0.05)
    # Utility boom crane angled over back
    bm_box(bm, 0.07, 0.44, 0.07, loc=(0.18, 0.22, 0.62), rot=(math.radians(-30), 0, 0), bevel=0.008, segs=1)
    bm_box(bm, 0.44, 0.18, 0.14, loc=(0, 0.36, 0.36), bevel=0.015, segs=1)
    export_glb("enemy_engineer", bm)


def build_convoy():
    clear_scene(); bm = bmesh.new()
    add_tracks(bm, x_off=0.35, width=0.13, length=0.90, radius=0.13, wheels=5)
    bm_box(bm, 0.58, 0.88, 0.24, loc=(0, 0.0, 0.25), bevel=0.022, segs=2)
    # Front sloped cab
    bm_box(bm, 0.52, 0.28, 0.22, loc=(0, -0.26, 0.45), bevel=0.02, segs=2)
    # Tall armored gold bullion cargo vault on back + roof guard rails
    bm_box(bm, 0.56, 0.52, 0.34, loc=(0, 0.17, 0.51), bevel=0.025, segs=2)
    for sx in (-0.22, 0.22):
        bm_box(bm, 0.04, 0.46, 0.06, loc=(sx, 0.17, 0.70), bevel=0.006, segs=1)
        bm_cyl(bm, 0.032, 0.30, segs=10, loc=(sx * 1.15, -0.06, 0.52))
    bm_box(bm, 0.34, 0.14, 0.08, loc=(0, 0.16, 0.71), bevel=0.012, segs=1)  # stacked crate on roof
    export_glb("enemy_convoy", bm)


def build_sniper():
    clear_scene(); bm = bmesh.new()
    add_tracks(bm, x_off=0.32, width=0.12, length=0.82, radius=0.115, wheels=5)
    # Low-profile aggressive wedge hull
    bm_box(bm, 0.54, 0.78, 0.18, loc=(0, 0.02, 0.22), bevel=0.02, segs=2)
    bm_box(bm, 0.52, 0.28, 0.12, loc=(0, -0.34, 0.19), rot=(math.radians(20), 0, 0), bevel=0.014, segs=1)
    # Angular turret + optics pod + capacitor pack
    bm_box(bm, 0.36, 0.40, 0.15, loc=(0, 0.05, 0.38), bevel=0.02, segs=2)
    bm_box(bm, 0.12, 0.13, 0.10, loc=(0.22, -0.02, 0.40), bevel=0.012, segs=1)
    bm_box(bm, 0.30, 0.18, 0.16, loc=(0, 0.34, 0.41), bevel=0.016, segs=1)
    # Extra-long split-rail sniper cannon!
    bm_cyl(bm, 0.032, 0.96, segs=12, loc=(0, -0.58, 0.40), rot=(math.radians(90), 0, 0))
    for sy in (-0.36, -0.66, -0.96):
        bm_box(bm, 0.085, 0.055, 0.085, loc=(0, sy, 0.40), bevel=0.008, segs=1)
    export_glb("enemy_sniper", bm)


def build_shielder():
    clear_scene(); bm = bmesh.new()
    add_tracks(bm, x_off=0.39, width=0.17, length=0.84, radius=0.135, wheels=4)
    bm_box(bm, 0.66, 0.80, 0.28, loc=(0, 0.0, 0.27), bevel=0.024, segs=2)
    # Massive angled front bulldozer blast plow shield!
    bm_box(bm, 0.96, 0.10, 0.42, loc=(0, -0.50, 0.26), rot=(math.radians(-16), 0, 0), bevel=0.02, segs=2)
    for sx in (-0.32, 0.32):
        bm_box(bm, 0.08, 0.22, 0.10, loc=(sx, -0.40, 0.22), bevel=0.01, segs=1)
    # Heavy boxy bunker turret + twin vents
    bm_box(bm, 0.50, 0.46, 0.22, loc=(0, 0.04, 0.51), bevel=0.025, segs=2)
    bm_cyl(bm, 0.046, 0.44, segs=14, loc=(0, -0.34, 0.50), rot=(math.radians(90), 0, 0))
    bm_cyl(bm, 0.10, 0.05, segs=12, loc=(0, 0.06, 0.64))
    export_glb("enemy_shielder", bm)


if __name__ == "__main__":
    build_scout()
    build_mortar()
    build_engineer()
    build_convoy()
    build_sniper()
    build_shielder()
    print("[ENEMY] DONE! Built 6 distinct enemy GLBs.")
