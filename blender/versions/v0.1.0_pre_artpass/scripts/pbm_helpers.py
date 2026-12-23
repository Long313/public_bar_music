"""
PUBLIC BAR MUSIC - shared bpy helpers.

All asset scripts build geometry procedurally with bmesh (no external assets),
so every model in the game is original and legally usable.
Units: metres. Blender axes: X = left/right, -Y = towards the street/camera, Z = up.
"""
import bpy
import bmesh
import math
import os
from mathutils import Vector, Matrix

ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), "..", ".."))
EXPORT_DIR = os.path.join(ROOT, "public", "models")
SCENE_DIR = os.path.join(ROOT, "blender", "scenes")

PALETTE = {
    "bg": "#101418",
    "dark_green": "#12261C",
    "neon_green": "#A8FF60",
    "warm_yellow": "#FFC857",
    "speaker_red": "#D93434",
    "wood": "#75452E",
    "cream": "#F5EBD8",
    "night_blue": "#19243A",
    "neon_purple": "#915BFF",
}


# --------------------------------------------------------------------------- colour
def _s2l(c):
    return c / 12.92 if c <= 0.04045 else ((c + 0.055) / 1.055) ** 2.4


def hex2lin(h):
    h = h.lstrip("#")
    r, g, b = [int(h[i:i + 2], 16) / 255.0 for i in (0, 2, 4)]
    return (_s2l(r), _s2l(g), _s2l(b), 1.0)


# --------------------------------------------------------------------------- scene
def reset_scene():
    bpy.ops.wm.read_factory_settings(use_empty=True)
    sc = bpy.context.scene
    sc.unit_settings.system = "METRIC"
    sc.unit_settings.scale_length = 1.0
    sc.render.fps = 24
    return sc


def coll(name, parent=None):
    if name in bpy.data.collections:
        return bpy.data.collections[name]
    c = bpy.data.collections.new(name)
    (parent or bpy.context.scene.collection).children.link(c)
    return c


# --------------------------------------------------------------------------- materials
def mat(name, color, rough=0.75, metal=0.0, emit=None, strength=0.0, alpha=1.0):
    if name in bpy.data.materials:
        return bpy.data.materials[name]
    m = bpy.data.materials.new(name)
    m.use_nodes = True
    b = m.node_tree.nodes.get("Principled BSDF")
    b.inputs["Base Color"].default_value = hex2lin(color)
    b.inputs["Roughness"].default_value = rough
    b.inputs["Metallic"].default_value = metal
    if emit:
        b.inputs["Emission Color"].default_value = hex2lin(emit)
        b.inputs["Emission Strength"].default_value = strength
    if alpha < 1.0:
        b.inputs["Alpha"].default_value = alpha
        for attr, val in (("surface_render_method", "BLENDED"), ("blend_method", "BLEND")):
            try:
                setattr(m, attr, val)
            except Exception:
                pass
    m.diffuse_color = hex2lin(color)
    return m


# --------------------------------------------------------------------------- objects
def _link(ob, c):
    (bpy.data.collections[c] if isinstance(c, str) else c).objects.link(ob)


def _finish(name, bm, m, c, loc, rot, smooth=False, scale=None):
    if smooth:
        for f in bm.faces:
            f.smooth = True
    me = bpy.data.meshes.new(name)
    bm.to_mesh(me)
    bm.free()
    ob = bpy.data.objects.new(name, me)
    _link(ob, c)
    if m is not None:
        me.materials.append(m)
    ob.location = loc
    ob.rotation_euler = rot
    if scale:
        ob.scale = scale
    return ob


def box(name, size, loc, m, c, bevel=0.012, rot=(0, 0, 0), seg=1):
    bm = bmesh.new()
    bmesh.ops.create_cube(bm, size=1.0)
    bmesh.ops.scale(bm, vec=Vector(size), verts=bm.verts)
    if bevel > 0:
        bv = min(bevel, min(size) * 0.45)
        bmesh.ops.bevel(bm, geom=list(bm.edges), offset=bv, segments=seg,
                        affect="EDGES", profile=0.5, clamp_overlap=True)
    return _finish(name, bm, m, c, loc, rot)


def cyl(name, r, depth, loc, m, c, verts=16, rot=(0, 0, 0), r2=None, smooth=False, bevel=0.0):
    bm = bmesh.new()
    bmesh.ops.create_cone(bm, cap_ends=True, cap_tris=False, segments=verts,
                          radius1=r, radius2=(r if r2 is None else r2), depth=depth)
    if bevel > 0:
        bm.normal_update()
        rim = [e for e in bm.edges if len(e.link_faces) == 2 and
               any(abs(f.normal.z) > 0.9 for f in e.link_faces)]
        try:
            bmesh.ops.bevel(bm, geom=rim, offset=bevel, segments=1, affect="EDGES", clamp_overlap=True)
        except Exception:
            pass
    return _finish(name, bm, m, c, loc, rot, smooth)


def sphere(name, r, loc, m, c, sub=2, scale=None, rot=(0, 0, 0), smooth=False, uv=None):
    bm = bmesh.new()
    if uv:
        bmesh.ops.create_uvsphere(bm, u_segments=uv[0], v_segments=uv[1], radius=r)
    else:
        bmesh.ops.create_icosphere(bm, subdivisions=sub, radius=r)
    return _finish(name, bm, m, c, loc, rot, smooth, scale)


def torus(name, R, r, loc, m, c, seg=24, rseg=8, rot=(0, 0, 0), arc=1.0):
    bm = bmesh.new()
    rings = []
    closed = arc >= 0.999
    n = seg if closed else seg + 1
    for i in range(n):
        a = 2 * math.pi * arc * i / seg
        ring = []
        for j in range(rseg):
            b = 2 * math.pi * j / rseg
            x = (R + r * math.cos(b)) * math.cos(a)
            y = (R + r * math.cos(b)) * math.sin(a)
            z = r * math.sin(b)
            ring.append(bm.verts.new((x, y, z)))
        rings.append(ring)
    for i in range(n if closed else n - 1):
        a, b2 = rings[i], rings[(i + 1) % n]
        for j in range(rseg):
            bm.faces.new((a[j], a[(j + 1) % rseg], b2[(j + 1) % rseg], b2[j]))
    return _finish(name, bm, m, c, loc, rot, True)


def tube_path(name, pts, radius, m, c, sides=6):
    """Polyline tube (wires, neon tubes, pipes). pts are world-space tuples."""
    cu = bpy.data.curves.new(name + "_crv", "CURVE")
    cu.dimensions = "3D"
    cu.bevel_depth = radius
    cu.bevel_resolution = max(0, sides // 4 - 1)
    cu.use_fill_caps = True
    sp = cu.splines.new("POLY")
    sp.points.add(len(pts) - 1)
    for i, p in enumerate(pts):
        sp.points[i].co = (p[0], p[1], p[2], 1)
    tmp = bpy.data.objects.new(name + "_tmp", cu)
    bpy.context.scene.collection.objects.link(tmp)
    dg = bpy.context.evaluated_depsgraph_get()
    me = bpy.data.meshes.new_from_object(tmp.evaluated_get(dg))
    bpy.data.objects.remove(tmp)
    bpy.data.curves.remove(cu)
    me.name = name
    ob = bpy.data.objects.new(name, me)
    _link(ob, c)
    me.materials.clear()
    me.materials.append(m)
    return ob


def catenary(p0, p1, sag, n=14):
    pts = []
    for i in range(n + 1):
        t = i / n
        x = p0[0] + (p1[0] - p0[0]) * t
        y = p0[1] + (p1[1] - p0[1]) * t
        z = p0[2] + (p1[2] - p0[2]) * t - sag * 4 * t * (1 - t)
        pts.append((x, y, z))
    return pts


def text(name, body, size, loc, m, c, extrude=0.01, rot=(math.pi / 2, 0, 0),
         align="CENTER", spacing=1.0, bold=False):
    cu = bpy.data.curves.new(name + "_txt", "FONT")
    cu.body = body
    cu.size = size
    cu.extrude = extrude
    cu.align_x = align
    cu.align_y = "CENTER"
    cu.space_character = spacing
    cu.resolution_u = 2
    tmp = bpy.data.objects.new(name + "_tmp", cu)
    bpy.context.scene.collection.objects.link(tmp)
    dg = bpy.context.evaluated_depsgraph_get()
    me = bpy.data.meshes.new_from_object(tmp.evaluated_get(dg))
    bpy.data.objects.remove(tmp)
    bpy.data.curves.remove(cu)
    me.name = name
    ob = bpy.data.objects.new(name, me)
    _link(ob, c)
    me.materials.clear()
    me.materials.append(m)
    ob.location = loc
    ob.rotation_euler = rot
    return ob


def empty(name, loc, c, rot=(0, 0, 0), parent=None, size=0.2):
    ob = bpy.data.objects.new(name, None)
    ob.empty_display_size = size
    ob.location = loc
    ob.rotation_euler = rot
    _link(ob, c)
    if parent:
        ob.parent = parent
    return ob


def parent_keep(child, parent):
    bpy.context.view_layer.update()
    mw = child.matrix_world.copy()
    child.parent = parent
    child.matrix_parent_inverse = Matrix.Identity(4)
    child.matrix_world = mw


def dyn(ob):
    ob["dyn"] = 1
    return ob


def group(name, loc, c, children=(), rot=(0, 0, 0), parent=None):
    g = empty(name, loc, c, rot)
    if parent:
        parent_keep(g, parent)
    for ch in children:
        parent_keep(ch, g)
    g["dyn"] = 1
    return g


# --------------------------------------------------------------------------- optimisation
def join_static(collections):
    """Merge non-dynamic leaf meshes that share (collection, parent, material).
    Cuts draw calls by an order of magnitude for the web build."""
    bpy.context.view_layer.update()
    total_before = 0
    total_after = 0
    for cname in collections:
        c = bpy.data.collections.get(cname)
        if not c:
            continue
        buckets = {}
        for ob in list(c.objects):
            if ob.type != "MESH" or ob.get("dyn") or ob.children or len(ob.data.materials) != 1:
                continue
            key = (ob.parent.name if ob.parent else "", ob.data.materials[0].name)
            buckets.setdefault(key, []).append(ob)
        for (pname, mname), obs in buckets.items():
            total_before += len(obs)
            total_after += 1
            if len(obs) == 1:
                continue
            parent = bpy.data.objects.get(pname) if pname else None
            inv = parent.matrix_world.inverted() if parent else Matrix.Identity(4)
            bm = bmesh.new()
            for ob in obs:
                me2 = ob.data.copy()
                me2.transform(inv @ ob.matrix_world)
                bm.from_mesh(me2)
                bpy.data.meshes.remove(me2)
            nm = f"{cname}__{mname}" + (f"__{pname}" if pname else "")
            me = bpy.data.meshes.new(nm)
            bm.to_mesh(me)
            bm.free()
            me.materials.append(bpy.data.materials[mname])
            for ob in obs:
                old = ob.data
                bpy.data.objects.remove(ob)
                if old.users == 0:
                    bpy.data.meshes.remove(old)
            new = bpy.data.objects.new(nm, me)
            c.objects.link(new)
            if parent:
                new.parent = parent
                new.matrix_parent_inverse = Matrix.Identity(4)
    print(f"[join_static] {total_before} meshes -> {total_after}")


def export_glb(path, collections=None, animations=False, draco=False):
    # select by collection
    for ob in bpy.context.scene.objects:
        ob.select_set(False)
    if collections:
        for cname in collections:
            c = bpy.data.collections.get(cname)
            if c:
                for ob in c.all_objects:
                    ob.select_set(True)
    kw = dict(
        filepath=path,
        export_format="GLB",
        use_selection=bool(collections),
        export_apply=True,
        export_yup=True,
        export_lights=False,
        export_cameras=False,
        export_extras=True,
        export_animations=animations,
    )
    if animations:
        kw.update(export_animation_mode="ACTIONS", export_force_sampling=True,
                  export_frame_range=False, export_optimize_animation_size=True)
    if draco:
        kw.update(export_draco_mesh_compression_enable=True, export_draco_mesh_compression_level=6)
    try:
        bpy.ops.export_scene.gltf(**kw)
    except TypeError as e:
        print("[export] retry without some kwargs:", e)
        for k in ("export_optimize_animation_size", "export_frame_range"):
            kw.pop(k, None)
        bpy.ops.export_scene.gltf(**kw)
    print("[export]", path, os.path.getsize(path) // 1024, "KB")


def lgroup(name, loc, c, children=(), rot=(0, 0, 0)):
    """Group whose children were modelled in LOCAL coordinates around the origin."""
    g = empty(name, loc, c, rot)
    for ch in children:
        ch.parent = g
    g["dyn"] = 1
    return g
