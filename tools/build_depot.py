"""Build the modular Blender kit for Le Depot profond.

Safety contract:
- creates a uniquely named scene and material for this run;
- tracks every datablock it creates;
- restores the user's active scene and removes only its own datablocks;
- verifies the full user datablock ID sets before and after, even on failure;
- writes its own .blend and GLB, never the user's file.
"""

from __future__ import annotations

import os
import sys
import uuid

import bmesh
import bpy
from mathutils import Vector

RUN_ID = uuid.uuid4().hex[:8]
KIT_SCENE_NAME = f"DepotKitV3_{RUN_ID}"
MATERIAL_NAME = f"DepotStone_{RUN_ID}"


def project_root() -> str:
    here = globals().get("__file__")
    if here:
        return os.path.dirname(os.path.dirname(os.path.abspath(here)))
    return os.getcwd()


ROOT = project_root()
GLB_PATH = os.path.join(ROOT, "public", "assets", "depot-kit.glb")
BLEND_PATH = os.path.join(ROOT, "tools", "depot-kit.blend")


def user_state() -> dict[str, set[str]]:
    return {
        "scenes": set(bpy.data.scenes.keys()),
        "objects": set(bpy.data.objects.keys()),
        "meshes": set(bpy.data.meshes.keys()),
        "materials": set(bpy.data.materials.keys()),
        "collections": set(bpy.data.collections.keys()),
        "cameras": set(bpy.data.cameras.keys()),
        "lights": set(bpy.data.lights.keys()),
        "worlds": set(bpy.data.worlds.keys()),
    }


def box(bm: bmesh.types.BMesh, center, size) -> None:
    result = bmesh.ops.create_cube(bm, size=1.0)
    verts = result["verts"]
    bmesh.ops.scale(bm, vec=Vector(size), verts=verts)
    bmesh.ops.translate(bm, vec=Vector(center), verts=verts)


def frustum(bm: bmesh.types.BMesh, z0: float, bottom, top, height: float) -> None:
    bx, by = bottom
    tx, ty = top
    z1 = z0 + height
    verts = [
        bm.verts.new((-bx / 2, -by / 2, z0)),
        bm.verts.new((bx / 2, -by / 2, z0)),
        bm.verts.new((bx / 2, by / 2, z0)),
        bm.verts.new((-bx / 2, by / 2, z0)),
        bm.verts.new((-tx / 2, -ty / 2, z1)),
        bm.verts.new((tx / 2, -ty / 2, z1)),
        bm.verts.new((tx / 2, ty / 2, z1)),
        bm.verts.new((-tx / 2, ty / 2, z1)),
    ]
    faces = [
        (0, 3, 2, 1),
        (4, 5, 6, 7),
        (0, 1, 5, 4),
        (1, 2, 6, 5),
        (2, 3, 7, 6),
        (3, 0, 4, 7),
    ]
    for face in faces:
        bm.faces.new([verts[i] for i in face])
    bmesh.ops.recalc_face_normals(bm, faces=list(bm.faces))


def bevel(bm: bmesh.types.BMesh, offset: float = 0.05, segments: int = 2) -> None:
    bmesh.ops.bevel(
        bm,
        geom=list(bm.edges),
        offset=offset,
        offset_type="OFFSET",
        segments=segments,
        affect="EDGES",
        clamp_overlap=True,
    )


def add_object(
    scene: bpy.types.Scene,
    name: str,
    bm: bmesh.types.BMesh,
    mat: bpy.types.Material,
    created: dict[str, list],
) -> bpy.types.Object:
    mesh = bpy.data.meshes.new(name)
    bm.to_mesh(mesh)
    bm.free()
    obj = bpy.data.objects.new(name, mesh)
    obj.data.materials.append(mat)
    scene.collection.objects.link(obj)
    created["objects"].append(obj)
    created["meshes"].append(mesh)
    return obj


def build_kit(scene: bpy.types.Scene, mat: bpy.types.Material, created: dict[str, list]) -> None:
    bm = bmesh.new()
    box(bm, (0, 0, 0.15), (8.58, 8.58, 0.3))
    box(bm, (0, 0, 0.41), (8.36, 8.36, 0.2))
    frustum(bm, 0.53, (8.15, 8.15), (6.35, 5.75), 1.62)
    box(bm, (0, 0, 2.33), (6.55, 5.95, 0.3))
    box(bm, (0, 0, 2.56), (6.7, 6.1, 0.12))
    bevel(bm, 0.025, 3)
    add_object(scene, "buttress_base", bm, mat, created)

    bm = bmesh.new()
    # Full-size courses preserve centimetre reveals and bevels instead of stretching a small mesh.
    for course in range(8):
        z = course * 6.0
        taper = course * 0.075
        frustum(bm, z + 0.025, (5.8 - taper, 5.0 - taper), (5.73 - taper, 4.93 - taper), 5.95)
        for side in (-1, 1):
            for x in (-2.15, -1.4, -0.65, 0.65, 1.4, 2.15):
                box(bm, (x * (1 - course * 0.008), side * (2.59 - taper / 2), z + 3), (0.22, 0.38, 5.94))
            box(bm, (0, side * (2.65 - taper / 2), z + 3), (0.68, 0.5, 5.94))
            for y in (-1.5, -0.75, 0.75, 1.5):
                box(bm, (side * (2.96 - taper / 2), y, z + 3), (0.3, 0.19, 5.94))
    box(bm, (0, 0, 48.10), (5.7, 5.05, 0.2))
    frustum(bm, 48.23, (5.7, 5.05), (6.45, 5.8), 0.62)
    box(bm, (0, 0, 49.00), (6.6, 5.95, 0.25))
    box(bm, (0, 0, 49.25), (6.8, 6.15, 0.16))
    bevel(bm, 0.022, 3)
    add_object(scene, "buttress_shaft", bm, mat, created)

    bm = bmesh.new()
    box(bm, (0, 0, 0), (20.0, 1.45, 1.6))
    box(bm, (0, 0, 0.9), (20.0, 1.7, 0.16))
    for x in (-8.3, 8.3):
        box(bm, (x, 0, -0.9), (2.5, 1.55, 0.25))
        box(bm, (x, 0, -1.45), (1.4, 1.4, 0.8))
    bevel(bm, 0.035, 3)
    add_object(scene, "tie_beam", bm, mat, created)

    bm = bmesh.new()
    frustum(bm, 0.0, (1.6, 1.6), (1.25, 1.25), 0.4)
    box(bm, (0, 0, 2.4), (1.1, 1.1, 4.0))
    frustum(bm, 4.4, (1.2, 1.2), (1.6, 1.6), 0.35)
    bevel(bm, 0.025, 3)
    add_object(scene, "pier", bm, mat, created)

    bm = bmesh.new()
    box(bm, (0, 0, 0), (20.0, 2.3, 0.4))
    for side in (-1, 1):
        box(bm, (0, side * 1.08, 0.28), (20.0, 0.18, 0.12))
        box(bm, (0, side * 1.08, 1.36), (20.0, 0.12, 0.12))
        for x in range(-9, 10, 2):
            box(bm, (x, side * 1.08, 0.83), (0.075, 0.075, 1.0))
    for x in (-8.5, 8.5):
        box(bm, (x, 0, -0.65), (2.2, 2.1, 0.8))
        box(bm, (x, 0, -1.2), (1.1, 1.5, 0.3))
    bevel(bm, 0.018, 3)
    add_object(scene, "walkway", bm, mat, created)

    bm = bmesh.new()
    box(bm, (0, 0, 0), (34.0, 2.2, 2.4))
    box(bm, (0, 0, 1.3), (34.0, 2.45, 0.16))
    for x in (-15.7, 15.7):
        box(bm, (x, 0, -1.4), (3.8, 2.2, 0.35))
        box(bm, (x, 0, -2.1), (2.6, 2.05, 1.0))
        box(bm, (x, 0, -2.9), (1.5, 1.8, 0.55))
    bevel(bm, 0.04, 3)
    add_object(scene, "lintel", bm, mat, created)

    bm = bmesh.new()
    box(bm, (0, 0, 0.09), (2.0, 0.42, 0.18))
    bevel(bm, 0.012, 3)
    add_object(scene, "step", bm, mat, created)

    bm = bmesh.new()
    box(bm, (0, 0, 0.14), (4.0, 0.85, 0.28))
    box(bm, (0, -0.05, -0.15), (4.0, 0.68, 0.25))
    box(bm, (0, -0.08, -0.34), (4.0, 0.5, 0.12))
    bevel(bm, 0.018, 3)
    add_object(scene, "ledge", bm, mat, created)


def export_glb(scene: bpy.types.Scene) -> None:
    os.makedirs(os.path.dirname(GLB_PATH), exist_ok=True)
    props = set(bpy.ops.export_scene.gltf.get_rna_type().properties.keys())
    kwargs = {
        "filepath": GLB_PATH,
        "export_format": "GLB",
        "use_selection": False,
        "export_apply": True,
        "export_yup": True,
        "export_materials": "EXPORT",
        "use_active_scene": True,
    }
    bpy.ops.export_scene.gltf(**{k: v for k, v in kwargs.items() if k in props})


def write_kit_blend(scene: bpy.types.Scene, created: dict[str, list]) -> None:
    os.makedirs(os.path.dirname(BLEND_PATH), exist_ok=True)
    datablocks = {scene}
    datablocks.update(created["objects"])
    datablocks.update(created["meshes"])
    datablocks.update(created["materials"])
    bpy.data.libraries.write(BLEND_PATH, datablocks, path_remap="NONE", compress=True)


def cleanup_created(created: dict[str, list]) -> None:
    for obj in list(created["objects"]):
        if obj.name in bpy.data.objects:
            bpy.data.objects.remove(obj, do_unlink=True)
    for mesh in list(created["meshes"]):
        if mesh.name in bpy.data.meshes and mesh.users == 0:
            bpy.data.meshes.remove(mesh)
    for material in list(created["materials"]):
        if material.name in bpy.data.materials and material.users == 0:
            bpy.data.materials.remove(material)
    for scene in list(created["scenes"]):
        if scene.name in bpy.data.scenes:
            bpy.data.scenes.remove(scene)


def main() -> dict:
    before = user_state()
    user_scene = bpy.context.scene
    created = {"objects": [], "meshes": [], "materials": [], "scenes": []}
    error: BaseException | None = None

    try:
        scene = bpy.data.scenes.new(KIT_SCENE_NAME)
        created["scenes"].append(scene)
        scene.unit_settings.system = "METRIC"

        mat = bpy.data.materials.new(MATERIAL_NAME)
        mat.use_nodes = True
        bsdf = mat.node_tree.nodes.get("Principled BSDF")
        if bsdf is not None:
            bsdf.inputs["Base Color"].default_value = (0.36, 0.36, 0.36, 1.0)
            bsdf.inputs["Roughness"].default_value = 0.86
            bsdf.inputs["Metallic"].default_value = 0.0
        created["materials"].append(mat)

        build_kit(scene, mat, created)
        module_names = [obj.name for obj in created["objects"]]
        assert len(module_names) == 8 and len(set(module_names)) == 8
        base, shaft = created["objects"][:2]
        assert max(abs(v.co.x) for v in base.data.vertices) < 4.4, "Base exceeds collision footprint"
        assert max(v.co.z for v in shaft.data.vertices) > 49, "Shaft must be full-size"
        assert len(shaft.data.polygons) > 1000, "Detailed shaft geometry is missing"

        if bpy.context.window:
            bpy.context.window.scene = scene
        export_glb(scene)
        write_kit_blend(scene, created)
    except BaseException as exc:  # noqa: BLE001 - re-raised after cleanup
        error = exc
    finally:
        if bpy.context.window:
            bpy.context.window.scene = user_scene
        cleanup_created(created)
        after = user_state()
        if after != before:
            changed = {
                key: {"missing": sorted(before[key] - after[key]), "extra": sorted(after[key] - before[key])}
                for key in before
                if before[key] != after[key]
            }
            error = error or RuntimeError(f"User datablocks changed: {changed}")

    if error is not None:
        raise error

    if not os.path.exists(GLB_PATH):
        raise RuntimeError(f"GLB missing after export: {GLB_PATH}")

    return {
        "run_id": RUN_ID,
        "scene": KIT_SCENE_NAME,
        "material": MATERIAL_NAME,
        "modules": module_names,
        "glb": GLB_PATH,
        "blend": BLEND_PATH,
        "user_state_verified": True,
        "user_objects": [obj.name for obj in user_scene.objects],
    }


if __name__ == "__main__":
    summary = main()
    print("KIT_SUMMARY", summary)
    if not os.path.exists(GLB_PATH):
        print("KIT_ERROR missing GLB", file=sys.stderr)
        raise SystemExit(1)
