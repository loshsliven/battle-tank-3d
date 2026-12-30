"""
DEFENSE BUDGET — Blender Optimization & Optional Hull/Turret Splitter

Works headless from terminal:
  blender --background --python tools/blender_optimize_split.py -- \
    --input raw_hero_gold_tank.glb \
    --output assets/models/hero_gold_tank.glb \
    --target-tris 12000 \
    --yaw-deg 0 \
    --split-turret \
    --turret-height-ratio 0.56

Also works inside Blender MCP by calling optimize_and_export(...) directly!
"""

import argparse
import math
import sys
import bpy
from mathutils import Vector, Matrix


def parse_args():
    argv = sys.argv
    if "--" in argv:
        argv = argv[argv.index("--") + 1 :]
    else:
        argv = []
    p = argparse.ArgumentParser(description="Optimize/orient/split a GLB tank for DEFENSE BUDGET")
    p.add_argument("--input", required=True, help="Path to raw input .glb")
    p.add_argument("--output", required=True, help="Path to output optimized .glb")
    p.add_argument("--target-tris", type=int, default=12000, help="Target triangle count")
    p.add_argument("--yaw-deg", type=float, default=0.0, help="Z-up yaw rotation to align front to +Z (glTF)")
    p.add_argument("--split-turret", action="store_true", help="Slice fused mesh into Hull & Turret objects")
    p.add_argument("--turret-height-ratio", type=float, default=0.56, help="Normalized Z height (0..1) cut plane")
    return p.parse_args(argv)


def clear_scene():
    bpy.ops.wm.read_factory_settings(use_empty=True)


def get_mesh_objects():
    return [o for o in bpy.context.scene.objects if o.type == "MESH"]


def count_tris(obj):
    return sum(max(0, len(poly.vertices) - 2) for poly in obj.data.polygons)


def world_bbox(objs):
    mins = Vector((1e9, 1e9, 1e9))
    maxs = Vector((-1e9, -1e9, -1e9))
    for obj in objs:
        for corner in obj.bound_box:
            wc = obj.matrix_world @ Vector(corner)
            mins.x = min(mins.x, wc.x)
            mins.y = min(mins.y, wc.y)
            mins.z = min(mins.z, wc.z)
            maxs.x = max(maxs.x, wc.x)
            maxs.y = max(maxs.y, wc.y)
            maxs.z = max(maxs.z, wc.z)
    return mins, maxs


def remove_floating_islands(obj, min_ratio=0.015):
    """Remove tiny stray AI reconstruction blobs (<1.5% of vertices)."""
    bpy.context.view_layer.objects.active = obj
    obj.select_set(True)
    bpy.ops.object.mode_set(mode="EDIT")
    bpy.ops.mesh.select_all(action="DESELECT")
    bpy.ops.object.mode_set(mode="OBJECT")

    total_verts = len(obj.data.vertices)
    if total_verts == 0:
        return

    # Group connected faces via simple BFS over vertex indices
    adj = {}
    for p in obj.data.polygons:
        vs = p.vertices
        for v in vs:
            adj.setdefault(v, set()).update(vs)
    visited = set()
    islands = []
    for v in range(total_verts):
        if v in visited:
            continue
        stack = [v]
        comp = []
        visited.add(v)
        while stack:
            cur = stack.pop()
            comp.append(cur)
            for nb in adj.get(cur, ()):
                if nb not in visited:
                    visited.add(nb)
                    stack.append(nb)
        islands.append(comp)

    if len(islands) <= 1:
        return
    islands.sort(key=len, reverse=True)
    keep_min = max(32, int(total_verts * min_ratio))
    to_del = set()
    for isl in islands[1:]:
        if len(isl) < keep_min:
            to_del.update(isl)
    if not to_del:
        return

    for v in obj.data.vertices:
        v.select = v.index in to_del
    bpy.ops.object.mode_set(mode="EDIT")
    bpy.ops.mesh.delete(type="VERT")
    bpy.ops.object.mode_set(mode="OBJECT")
    print(f"[Blender] Removed {len(to_del)} loose floating verts.")


def split_by_height(obj, z_cut):
    """Duplicate & bisect into separate Hull and Turret objects at world Z = z_cut."""
    hull = obj
    hull.name = "Hull"
    turret = obj.copy()
    turret.data = obj.data.copy()
    turret.name = "Turret"
    bpy.context.collection.objects.link(turret)

    def keep_side(target, clear_inner, clear_outer):
        bpy.ops.object.select_all(action="DESELECT")
        target.select_set(True)
        bpy.context.view_layer.objects.active = target
        bpy.ops.object.mode_set(mode="EDIT")
        bpy.ops.mesh.select_all(action="SELECT")
        bpy.ops.mesh.bisect(
            plane_co=(0.0, 0.0, z_cut),
            plane_no=(0.0, 0.0, 1.0),
            clear_inner=clear_inner,
            clear_outer=clear_outer,
            use_fill=False,
        )
        bpy.ops.object.mode_set(mode="OBJECT")

    keep_side(hull, clear_inner=False, clear_outer=True)
    keep_side(turret, clear_inner=True, clear_outer=False)
    return hull, turret


def optimize_and_export(input_path, output_path, target_tris=12000, yaw_deg=0.0, split_turret=False, turret_height_ratio=0.56):
    clear_scene()
    bpy.ops.import_scene.gltf(filepath=input_path)
    meshes = get_mesh_objects()
    if not meshes:
        raise RuntimeError(f"No mesh objects found in {input_path}")

    # Join multiple primitives into one clean mesh before cleanup/decimation
    bpy.ops.object.select_all(action="DESELECT")
    for m in meshes:
        m.select_set(True)
    bpy.context.view_layer.objects.active = meshes[0]
    if len(meshes) > 1:
        bpy.ops.object.join()
    obj = bpy.context.view_layer.objects.active
    bpy.ops.object.transform_apply(location=True, rotation=True, scale=True)

    remove_floating_islands(obj)

    # Rotate around Blender Z-up so tank front matches glTF +Z
    if abs(yaw_deg) > 1e-4:
        obj.rotation_euler[2] += math.radians(yaw_deg)
        bpy.ops.object.transform_apply(rotation=True)

    # Center X/Y and sit bottom flush at Z=0 (which exports to Y=0 in glTF!)
    mins, maxs = world_bbox([obj])
    cx = (mins.x + maxs.x) * 0.5
    cy = (mins.y + maxs.y) * 0.5
    obj.location -= Vector((cx, cy, mins.z))
    bpy.ops.object.transform_apply(location=True)

    # Decimate smoothly to target triangle budget while keeping UVs/textures intact
    tris_before = count_tris(obj)
    if target_tris > 0 and tris_before > target_tris:
        ratio = max(0.05, min(1.0, target_tris / tris_before))
        mod = obj.modifiers.new(name="GameDecimate", type="DECIMATE")
        mod.ratio = ratio
        bpy.ops.object.modifier_apply(modifier=mod.name)
    tris_after = count_tris(obj)
    print(f"[Blender] Decimated tris: {tris_before} -> {tris_after}")

    # Clean smooth/recalc normals
    bpy.ops.object.mode_set(mode="EDIT")
    bpy.ops.mesh.select_all(action="SELECT")
    bpy.ops.mesh.normals_make_consistent(inside=False)
    bpy.ops.object.mode_set(mode="OBJECT")

    # Optional Hull / Turret height split
    if split_turret:
        mins2, maxs2 = world_bbox([obj])
        z_cut = mins2.z + (maxs2.z - mins2.z) * turret_height_ratio
        split_by_height(obj, z_cut)
        print(f"[Blender] Split into Hull & Turret at Z={z_cut:.3f}")

    bpy.ops.export_scene.gltf(
        filepath=output_path,
        export_format="GLB",
        export_yup=True,
        export_apply=True,
        export_texcoords=True,
        export_normals=True,
        export_materials="EXPORT",
    )
    print(f"[Blender] Exported -> {output_path}")


if __name__ == "__main__":
    args = parse_args()
    optimize_and_export(
        input_path=args.input,
        output_path=args.output,
        target_tris=args.target_tris,
        yaw_deg=args.yaw_deg,
        split_turret=args.split_turret,
        turret_height_ratio=args.turret_height_ratio,
    )
