"""
PUBLIC BAR MUSIC - Character builder.
One shared stylised rig ("PBM_Rig") with rigid low-poly body parts parented to bones,
every hair/outfit/accessory variant included as a named node (toggled + recoloured at runtime),
and all animation clips authored as Blender Actions.

v0.3 "chibi": ~2.5-head proportions. Body parts / hair / hats are still authored in the original adult
coordinates (OLD_*) and then remapped per bone onto the chibi skeleton (remap_legacy); the face (big eyes with
highlights, blush, small mouth, brows) is rebuilt directly on the new round head.

Run:  Blender -b -P blender/scripts/build_characters.py
Outputs: blender/characters/pbm_characters.blend, public/models/characters.glb
"""
import bpy, sys, os, math
sys.path.insert(0, os.path.dirname(__file__))
from pbm_helpers import *  # noqa
from mathutils import Euler, Quaternion, Vector, Matrix

R = math.radians
reset_scene()
C = coll("PBM_Characters")
coll("PBM_Animation")

# --------------------------------------------------------------------------- materials (recoloured per character at runtime)
MS = {
    "skin": mat("CH_Skin", "#e8b48f", 0.8),
    "shirt": mat("CH_Shirt", "#202020", 0.85),
    "pants": mat("CH_Pants", "#2a3140", 0.85),
    "shoes": mat("CH_Shoes", "#e8e4da", 0.7),
    "hair": mat("CH_Hair", "#151515", 0.7),
    "acc": mat("CH_Accent", "#6b4a2f", 0.7),
    "acc2": mat("CH_Accent2", "#d93434", 0.6),
    "eye": mat("CH_Eye", "#2a1a14", 0.25),
    "iris": mat("CH_Iris", "#7a4a2c", 0.3),
    "lash": mat("CH_Lash", "#140f0e", 0.5),
    "white": mat("CH_White", "#ffffff", 0.3),
    "mouth": mat("CH_Mouth", "#5a2020", 0.6),
    "blush": mat("CH_Blush", "#ff8f9a", 0.9),
    "metal": mat("CH_Metal", "#bfc4c9", 0.3, 1.0),
    "black": mat("CH_Black", "#161616", 0.5),
    "cup": mat("CH_Cup", "#f3efe6", 0.4),
    "coffee": mat("CH_Coffee", "#3b1f10", 0.3),
    "phone": mat("CH_PhoneScreen", "#9fd0ff", 0.3, emit="#7fb8ff", strength=1.5),
    "guitar": mat("CH_GuitarWood", "#b8743d", 0.5),
}

# --------------------------------------------------------------------------- armature
arm_data = bpy.data.armatures.new("PBM_RigData")
arm = bpy.data.objects.new("PBM_Rig", arm_data)
C.objects.link(arm)
bpy.context.view_layer.objects.active = arm
bpy.ops.object.mode_set(mode="EDIT")
def _bones(H, arm_, leg_):
    """H: dict of torso heights, arm_/leg_: (x, z) joint tables"""
    b = {
        "root": ((0, 0, 0), (0, 0, 0.12), None),
        "hips": ((0, 0, H["hips"]), (0, 0, H["spine"]), "root"),
        "spine": ((0, 0, H["spine"]), (0, 0, H["chest"]), "hips"),
        "chest": ((0, 0, H["chest"]), (0, 0, H["neck"]), "spine"),
        "neck": ((0, 0, H["neck"]), (0, 0, H["head"]), "chest"),
        "head": ((0, 0, H["head"]), (0, 0, H["top"]), "neck"),
    }
    (sx0, sz0), (ex0, ez0), (wx0, wz0), hz = arm_
    (lx, hz2), kz, az, toe = leg_
    for s_, sx in (("L", 1), ("R", -1)):
        b.update({
            f"upper_arm.{s_}": ((sx0 * sx, 0, sz0), (ex0 * sx, 0, ez0), "chest"),
            f"forearm.{s_}": ((ex0 * sx, 0, ez0), (wx0 * sx, 0, wz0), f"upper_arm.{s_}"),
            f"hand.{s_}": ((wx0 * sx, 0, wz0), (wx0 * sx, 0, hz), f"forearm.{s_}"),
            f"thigh.{s_}": ((lx * sx, 0, hz2), (lx * sx, 0, kz), "hips"),
            f"shin.{s_}": ((lx * sx, 0, kz), (lx * sx, 0, az), f"thigh.{s_}"),
            f"foot.{s_}": ((lx * sx, 0, az), (lx * sx, -toe, az - 0.045), f"shin.{s_}"),
        })
    return b


# original adult skeleton: body parts below are authored against it and then remapped
OLD_BONES = _bones({"hips": 0.62, "spine": 0.72, "chest": 0.92, "neck": 1.1, "head": 1.17, "top": 1.55},
                   ((0.19, 1.06), (0.22, 0.85), (0.235, 0.66), 0.58), ((0.09, 0.6), 0.34, 0.08, 0.12))
# chibi skeleton (~1.3 m incl. hair, head ~0.5 m)
BONES = _bones({"hips": 0.40, "spine": 0.46, "chest": 0.58, "neck": 0.74, "head": 0.78, "top": 1.30},
               ((0.135, 0.71), (0.15, 0.59), (0.16, 0.47), 0.41), ((0.075, 0.40), 0.23, 0.07, 0.1))
# per-bone scale of the remap (x = sideways, y = depth, z = along the body)
REMAP_SCALE = {
    "hips": (0.85, 0.95, 0.6), "spine": (0.82, 0.95, 0.6), "chest": (0.75, 0.95, 0.85), "neck": (0.8, 0.8, 0.57),
    "upper_arm": (0.85, 0.85, 0.57), "forearm": (0.85, 0.85, 0.63), "hand": (1.1, 1.1, 1.1),
    "thigh": (0.8, 0.85, 0.65), "shin": (0.8, 0.85, 0.62), "foot": (0.9, 0.9, 0.9),
}
eb = arm_data.edit_bones
for name, (h, t, p) in BONES.items():
    b = eb.new(name)
    b.head, b.tail = h, t
    b.roll = 0
for name, (h, t, p) in BONES.items():
    if p:
        eb[name].parent = eb[p]
        eb[name].use_connect = False
bpy.ops.object.mode_set(mode="OBJECT")
for pb in arm.pose.bones:
    pb.rotation_mode = "QUATERNION"


# --------------------------------------------------------------------------- body parts
def attach(ob, bone):
    bpy.context.view_layer.update()
    mw = ob.matrix_world.copy()
    ob.parent = arm
    ob.parent_type = "BONE"
    ob.parent_bone = bone
    bpy.context.view_layer.update()
    ob.matrix_world = mw
    return ob


def P(fn, *a, bone, **k):
    return attach(fn(*a, **k), bone)


def limb(name, p0, p1, r0, r1, m, bone, verts=8):
    p0, p1 = Vector(p0), Vector(p1)
    d = p1 - p0
    mid = (p0 + p1) / 2
    ob = cyl(name, r0, d.length, mid, m, C, verts=verts, r2=r1, smooth=True)
    ob.rotation_mode = "QUATERNION"
    # cylinder radius1 sits at the -Z end: map +Z onto (p1 - p0) so r0 lands on p0
    ob.rotation_quaternion = Vector((0, 0, 1)).rotation_difference(d.normalized())
    return attach(ob, bone)


# legacy head frame (hair / hats / headphones are authored here, then remapped onto the chibi head) ---------
HC = (0.0, 0.0, 1.345)           # old head centre
HR = (0.168, 0.155, 0.172)       # old head radii
# chibi head: big round skull + soft cheek mass
NHC = (0.0, 0.0, 1.03)
NHR = (0.245, 0.225, 0.235)
NCC = (0.0, -0.03, 0.915)
NCR = (0.19, 0.175, 0.125)


def _ell_y(x, z, c, r):
    k = 1 - ((x - c[0]) / r[0]) ** 2 - ((z - c[2]) / r[2]) ** 2
    return c[1] - r[1] * math.sqrt(k) if k > 0 else 1.0


def face_y(x, z):
    """Front surface (most negative y) of the chibi head at (x, z)."""
    return min(_ell_y(x, z, NHC, NHR), _ell_y(x, z, NCC, NCR))


def ell(name, c, r, m, uv=(16, 10)):
    return sphere(name, 1.0, c, m, C, uv=uv, scale=r, smooth=True)


def join_parts(name, parts, bone):
    bpy.context.view_layer.update()
    import bmesh
    bm = bmesh.new()
    m = parts[0].data.materials[0]
    for p in parts:
        me2 = p.data.copy()
        me2.transform(p.matrix_world)
        bm.from_mesh(me2)
        bpy.data.meshes.remove(me2)
        bpy.data.objects.remove(p)
    me = bpy.data.meshes.new(name)
    bm.to_mesh(me)
    bm.free()
    me.materials.append(m)
    for poly in me.polygons:
        poly.use_smooth = True
    ob = bpy.data.objects.new(name, me)
    C.objects.link(ob)
    return attach(ob, bone)


# hair variants: a shell hugging the skull, cut by a tilted plane (fringe line in front, nape at the back) -------
def hair_shell(prefix, front_z=1.425, tilt=0.55, grow=1.05, keep_below=None, keep_back_of=None):
    import bmesh
    bm = bmesh.new()
    bmesh.ops.create_uvsphere(bm, u_segments=20, v_segments=12, radius=1.0)
    sc = (HR[0] * 1.09 * grow, HR[1] * 1.12 * grow, HR[2] * 1.07 * grow)
    for v in bm.verts:
        v.co = Vector((v.co.x * sc[0], v.co.y * sc[1] + 0.008, v.co.z * sc[2] + 0.012))
    geom = lambda: bm.verts[:] + bm.edges[:] + bm.faces[:]
    n = Vector((0, tilt, 1)).normalized()
    bmesh.ops.bisect_plane(bm, geom=geom(), plane_co=(0, -0.17, front_z - HC[2]), plane_no=n, clear_inner=True)
    if keep_below is not None:
        bmesh.ops.bisect_plane(bm, geom=geom(), plane_co=(0, 0, keep_below - HC[2]), plane_no=(0, 0, 1), clear_outer=True)
    if keep_back_of is not None:
        bmesh.ops.bisect_plane(bm, geom=geom(), plane_co=(0, keep_back_of, 0), plane_no=(0, 1, 0), clear_inner=True)
    for f in bm.faces:
        f.smooth = True
    me = bpy.data.meshes.new(prefix + "_Shell")
    bm.to_mesh(me)
    bm.free()
    ob = bpy.data.objects.new(prefix + "_Shell", me)
    C.objects.link(ob)
    me.materials.append(MS["hair"])
    ob.location = HC
    return ob


def lock(name, loc, size, rot=(0, 0, 0)):
    return box(name, size, loc, MS["hair"], C, bevel=min(size) * 0.45, seg=2, rot=rot)


def _old_front_y(x, z, grow=1.12):
    k = 1 - (x / HR[0]) ** 2 - ((z - HC[2]) / HR[2]) ** 2
    return -HR[1] * math.sqrt(max(k, 0.02)) * grow


def bangs(prefix, xs, top=1.505, tip=1.382, width=0.056, sweep=0.0, side=True):
    """Chibi fringe: soft pointed locks hanging over the forehead (+ two cheek-framing side locks)."""
    out = []
    for i, x in enumerate(xs):
        # root tucked inside the hair shell, tip resting just in front of the forehead
        spread = -math.atan2(x, 0.35) * 0.35 + R(sweep) * 0.35
        top_x = top - (abs(x) / 0.12) ** 2 * 0.055  # outer locks start lower so their roots stay inside the shell
        root = Vector((x, _old_front_y(x, top_x, 0.98), top_x))
        tipv = Vector((x + math.sin(spread) * (top_x - tip), _old_front_y(x, tip, 1.13), tip))
        d = tipv - root
        # soft rounded clump (an ellipsoid along root->tip) instead of a pointed cone
        ob = sphere(f"{prefix}_Bang{i}", 1.0, (root + tipv) / 2, MS["hair"], C, uv=(12, 8), smooth=True,
                    scale=(width * 1.05, width * 0.5, d.length * 0.58))
        ob.rotation_mode = "QUATERNION"
        ob.rotation_quaternion = Vector((0, 0, 1)).rotation_difference(d.normalized())
        out.append(ob)
    if side:
        for sx in (1, -1):
            out.append(cyl(f"{prefix}_Side{sx}", 0.032, 0.17, (0.158 * sx, -0.055, 1.3), MS["hair"], C, verts=8, r2=0.006,
                           smooth=True, rot=(R(180), R(-8 * sx), 0)))
            out[-1].scale = (0.6, 1.0, 1.0)
    return out


# short (Long, Huy): side-swept fringe
p = [hair_shell("hs", front_z=1.43)] + bangs("hs", (-0.115, -0.07, -0.025, 0.02, 0.065, 0.11), sweep=8, side=False)
join_parts("Hair_Short", p, "head")
# spiky (Nam): soft anime tufts leaning outwards + a fringe (no sharp points)
p = [hair_shell("hk", front_z=1.43, grow=1.06)] + bangs("hk", (-0.11, -0.06, -0.01, 0.04, 0.09), width=0.058, sweep=-10, side=False)
for i, (a_deg, el, ln) in enumerate([(-160, 35, 0.085), (-125, 52, 0.09), (-90, 62, 0.095), (-55, 52, 0.09), (-20, 35, 0.085),
                                     (170, 20, 0.08), (130, 22, 0.085), (90, 25, 0.09), (50, 22, 0.085), (10, 20, 0.08)]):
    az = R(a_deg)
    base = Vector((math.cos(az) * 0.09, math.sin(az) * 0.085 + 0.02, 1.48))
    dirv = Vector((math.cos(az) * math.cos(R(el)), math.sin(az) * math.cos(R(el)) * 0.6 + 0.45, math.sin(R(el)))).normalized()
    tipv = base + dirv * ln
    ob = cyl(f"hk_Tuft{i}", 0.07, ln, (base + tipv) / 2, MS["hair"], C, verts=10, r2=0.022, smooth=True)
    ob.rotation_mode = "QUATERNION"
    ob.rotation_quaternion = Vector((0, 0, 1)).rotation_difference(dirv)
    p.append(ob)
    p.append(sphere(f"hk_TuftTip{i}", 0.023, tuple(tipv), MS["hair"], C, uv=(8, 6), smooth=True))
join_parts("Hair_Spiky", p, "head")
# long (Linh, Thao): shell + curtain of hair at the back + face-framing locks
p = [hair_shell("hl", front_z=1.43, tilt=0.95),
     sphere("hl_Back", 1.0, (0, 0.085, 1.2), MS["hair"], C, uv=(20, 12), smooth=True, scale=(0.175, 0.095, 0.24)),
     sphere("hl_BackTip", 1.0, (0, 0.1, 1.04), MS["hair"], C, uv=(16, 10), smooth=True, scale=(0.15, 0.07, 0.1)),
     sphere("hl_LockL", 1.0, (0.152, -0.045, 1.25), MS["hair"], C, uv=(12, 10), smooth=True, scale=(0.035, 0.045, 0.16), rot=(0, R(-6), 0)),
     sphere("hl_LockR", 1.0, (-0.152, -0.045, 1.25), MS["hair"], C, uv=(12, 10), smooth=True, scale=(0.035, 0.045, 0.16), rot=(0, R(6), 0)),
     ] + bangs("hl", (-0.12, -0.075, -0.03, 0.015, 0.06, 0.105), side=False)
join_parts("Hair_Long", p, "head")
# bun (An)
p = [hair_shell("hb", tilt=0.75), sphere("hb_Bun", 0.085, (0, 0.11, 1.57), MS["hair"], C, uv=(12, 8), smooth=True),
     ] + bangs("hb", (-0.11, -0.065, -0.02, 0.025, 0.07, 0.115), sweep=-6)
join_parts("Hair_Bun", p, "head")
# messy (Minh)
p = [hair_shell("hm", grow=1.08, front_z=1.43)] + bangs("hm", (-0.115, -0.06, -0.005, 0.05, 0.105), width=0.055, sweep=14, side=False)
for i in range(9):
    a = i / 9 * math.pi * 2
    p.append(sphere(f"hm_Tuft{i}", 0.065, (math.cos(a) * 0.12, math.sin(a) * 0.11, 1.5 + 0.02 * math.sin(a * 3)), MS["hair"], C,
                    uv=(8, 6), smooth=True, scale=(1, 1, 0.7)))
join_parts("Hair_Messy", p, "head")
# undercut top (Kai): short shell + tall top volume + quiff
p = [hair_shell("hu", front_z=1.44, tilt=0.3),
     lock("hu_Top", (0, 0.0, 1.53), (0.28, 0.28, 0.12)),
     lock("hu_Quiff", (0, -0.1, 1.575), (0.22, 0.12, 0.08), rot=(R(-22), 0, 0))]
join_parts("Hair_Undercut", p, "head")
# old man (Bac Tu): grey horseshoe ring, bald top
# soft grey puffs over the ears and round the back (was a flat ring that read like a bandage)
p = [sphere(f"ho_Puff{sx}", 1.0, (0.15 * sx, 0.03, 1.36), MS["hair"], C, uv=(14, 10), smooth=True, scale=(0.05, 0.085, 0.07))
     for sx in (1, -1)]
p += [sphere(f"ho_Back{i}", 1.0, (math.sin(R(a)) * 0.13, math.cos(R(a)) * 0.13 + 0.01, 1.35), MS["hair"], C, uv=(12, 8), smooth=True,
             scale=(0.07, 0.05, 0.065)) for i, a in enumerate((-55, -20, 20, 55))]
join_parts("Hair_Old", p, "head")

# hats & head accessories ----------------------------------------------------------
p = [sphere("cap_Dome", 0.19, (0, 0.01, 1.455), MS["acc"], C, uv=(18, 10), smooth=True, scale=(1, 1, 0.62)),
     box("cap_Brim", (0.25, 0.17, 0.015), (0, -0.21, 1.445), MS["acc"], C, bevel=0.03, rot=(R(-8), 0, 0)),
     box("cap_Band", (0.37, 0.34, 0.03), (0, 0.01, 1.44), MS["acc"], C, bevel=0.012)]
join_parts("Hat_Cap", p, "head")
p = [sphere("hel_Dome", 0.205, (0, 0.0, 1.45), MS["acc2"], C, uv=(18, 10), smooth=True, scale=(1, 1.02, 0.72)),
     box("hel_Rim", (0.41, 0.39, 0.03), (0, 0.0, 1.42), MS["acc2"], C, bevel=0.015),
     box("hel_Visor", (0.26, 0.1, 0.02), (0, -0.215, 1.43), MS["acc2"], C, bevel=0.01, rot=(R(-10), 0, 0))]
join_parts("Hat_Helmet", p, "head")
p = [torus("hp_Band", 0.185, 0.018, (0, 0.0, 1.38), MS["black"], C, seg=16, rseg=5, rot=(R(90), 0, R(90)), arc=0.5)]
p[0].rotation_euler = (R(90), R(0), R(90))
for sx in (1, -1):
    p.append(cyl(f"hp_Cup{sx}", 0.075, 0.06, (0.185 * sx, 0, 1.34), MS["black"], C, verts=14, rot=(0, R(90), 0)))
    p.append(cyl(f"hp_Pad{sx}", 0.06, 0.02, (0.215 * sx, 0, 1.34), MS["acc2"], C, verts=14, rot=(0, R(90), 0)))
for q in p[1:]:
    q.data.materials.clear()
    q.data.materials.append(MS["black"])
join_parts("Acc_HeadphonesBig", p, "head")


# neck & torso (tapered ellipses, rounded shoulders) ------------------------------------
def tcyl(name, rb, rt, depth, z, sy, m, verts=14):
    return cyl(name, rb, depth, (0, 0, z), m, C, verts=verts, r2=rt, smooth=True)


def torso(name, rb, rt, depth, z, sy, m, bone, shoulders=None):
    t = tcyl(name + "_c", rb, rt, depth, z, sy, m)
    t.scale = (1, sy, 1)
    parts = [t]
    if shoulders:
        r, x, sz = shoulders
        for s in (1, -1):
            parts.append(sphere(f"{name}_Sh{s}", r, (x * s, 0, sz), m, C, uv=(10, 8), smooth=True, scale=(1, 0.95, 0.85)))
    return join_parts(name, parts, bone)


P(cyl, "Neck", 0.05, 0.12, (0, 0, 1.13), MS["skin"], C, verts=10, smooth=True, bone="neck")
torso("Torso_Tee_Up", 0.15, 0.172, 0.25, 0.99, 0.64, MS["shirt"], "chest", shoulders=(0.068, 0.172, 1.065))
torso("Torso_Tee_Low", 0.152, 0.15, 0.24, 0.8, 0.66, MS["shirt"], "spine")
torso("Torso_Over_Up", 0.172, 0.195, 0.28, 0.985, 0.7, MS["shirt"], "chest", shoulders=(0.082, 0.19, 1.07))
torso("Torso_Over_Low", 0.18, 0.174, 0.31, 0.77, 0.72, MS["shirt"], "spine")
P(torus, "Torso_Over_Hood", 0.11, 0.035, (0, 0.07, 1.12), MS["shirt"], C, seg=14, rseg=6, rot=(R(-20), 0, 0), bone="chest")
p = [box("col_L", (0.09, 0.05, 0.06), (0.06, -0.1, 1.1), MS["white"], C, bevel=0.01, rot=(0, R(25), 0)),
     box("col_R", (0.09, 0.05, 0.06), (-0.06, -0.1, 1.1), MS["white"], C, bevel=0.01, rot=(0, R(-25), 0)),
     box("col_Strip", (0.03, 0.01, 0.3), (0, -0.113, 0.95), MS["white"], C, bevel=0)]
join_parts("Acc_Collar", p, "chest")
P(box, "Acc_Tie", (0.04, 0.012, 0.22), (0, -0.12, 0.96), MS["acc2"], C, bevel=0.005, bone="chest")
torso("Hips", 0.158, 0.152, 0.16, 0.645, 0.66, MS["pants"], "hips")


# arms & legs (+ elbow / knee caps that hide the gap when a joint bends) ----------------
def limb_join(name, p0, p1, r0, r1, m, bone, cap=None):
    pa, pb = Vector(p0), Vector(p1)
    d = pb - pa
    c = cyl(name + "_c", r0, d.length, (pa + pb) / 2, m, C, verts=10, r2=r1, smooth=True)
    c.rotation_mode = "QUATERNION"
    c.rotation_quaternion = Vector((0, 0, 1)).rotation_difference(d.normalized())
    parts = [c]
    if cap:
        parts.append(sphere(name + "_cap", cap[1], cap[0], m, C, uv=(10, 6), smooth=True))
    return join_parts(name, parts, bone)


for s, sx in (("L", 1), ("R", -1)):
    sh, el, wr = (0.19 * sx, 0, 1.06), (0.22 * sx, 0, 0.85), (0.235 * sx, 0, 0.67)
    limb_join(f"Arm_Up_{s}", sh, el, 0.054, 0.046, MS["shirt"], f"upper_arm.{s}")
    limb_join(f"Arm_UpOver_{s}", (0.2 * sx, 0, 1.06), (0.225 * sx, 0, 0.84), 0.07, 0.06, MS["shirt"], f"upper_arm.{s}")
    limb_join(f"Arm_Low_Skin_{s}", (0.22 * sx, 0, 0.86), wr, 0.04, 0.033, MS["skin"], f"forearm.{s}", cap=(el, 0.043))
    limb_join(f"Arm_Low_Sleeve_{s}", (0.22 * sx, 0, 0.86), (0.235 * sx, 0, 0.68), 0.05, 0.043, MS["shirt"], f"forearm.{s}",
              cap=(el, 0.052))
    hand = [sphere(f"hd{s}_Palm", 0.042, (0.235 * sx, -0.005, 0.625), MS["skin"], C, uv=(10, 8), smooth=True, scale=(0.72, 1.0, 1.2)),
            sphere(f"hd{s}_Thumb", 0.017, (0.225 * sx, -0.042, 0.645), MS["skin"], C, uv=(8, 6), smooth=True, scale=(0.9, 1, 1.5))]
    join_parts(f"Hand_{s}", hand, f"hand.{s}")
    limb_join(f"Leg_Up_{s}", (0.09 * sx, 0, 0.64), (0.09 * sx, 0, 0.34), 0.074, 0.06, MS["pants"], f"thigh.{s}")
    limb_join(f"Leg_Low_{s}", (0.09 * sx, 0, 0.35), (0.09 * sx, 0, 0.09), 0.056, 0.047, MS["pants"], f"shin.{s}",
              cap=((0.09 * sx, 0, 0.34), 0.062))
    shoe = [box(f"sh{s}_Body", (0.1, 0.17, 0.075), (0.09 * sx, -0.02, 0.05), MS["shoes"], C, bevel=0.03, seg=2),
            sphere(f"sh{s}_Toe", 0.05, (0.09 * sx, -0.1, 0.042), MS["shoes"], C, uv=(10, 6), smooth=True, scale=(1, 1, 0.75))]
    join_parts(f"Shoe_{s}", shoe, f"foot.{s}")
    P(box, f"ShoeSole_{s}", (0.094, 0.18, 0.022), (0.09 * sx, -0.035, 0.013), MS["white"], C, bevel=0.01, bone=f"foot.{s}")

# body accessories ------------------------------------------------------------------
P(box, "Acc_ApronUp", (0.33, 0.02, 0.24), (0, -0.124, 0.95), MS["acc"], C, bevel=0.01, bone="chest")
P(box, "Acc_ApronLow", (0.3, 0.02, 0.46), (0, -0.122, 0.65), MS["acc"], C, bevel=0.01, bone="hips")
P(box, "Acc_ApronPocket", (0.18, 0.01, 0.08), (0, -0.138, 0.66), MS["acc2"], C, bevel=0.005, bone="hips")
p = [torus("hn_Band", 0.12, 0.016, (0, 0.0, 1.12), MS["black"], C, seg=14, rseg=4)]
for sx in (1, -1):
    p.append(cyl(f"hn_Cup{sx}", 0.065, 0.05, (0.12 * sx, -0.06, 1.1), MS["black"], C, verts=12, rot=(0, R(90), 0)))
join_parts("Acc_HeadphonesNeck", p, "chest")
P(box, "Acc_Backpack", (0.3, 0.14, 0.34), (0, 0.18, 0.92), MS["acc"], C, bevel=0.05, seg=2, bone="chest")
P(box, "Acc_BackpackPocket", (0.22, 0.04, 0.12), (0, 0.255, 0.85), MS["acc2"], C, bevel=0.02, bone="chest")
for sx in (1, -1):
    P(box, f"Acc_Strap{sx}", (0.035, 0.24, 0.02), (0.1 * sx, -0.0, 1.11), MS["acc"], C, bevel=0.005, bone="chest")
    P(box, f"Acc_StrapF{sx}", (0.035, 0.015, 0.22), (0.1 * sx, -0.118, 0.98), MS["acc"], C, bevel=0.005, bone="chest")
p = [box("cam_Body", (0.13, 0.06, 0.08), (0, -0.14, 0.92), MS["black"], C, bevel=0.012),
     cyl("cam_Lens", 0.03, 0.05, (0, -0.19, 0.92), MS["black"], C, verts=12, rot=(R(90), 0, 0)),
     box("cam_StrapL", (0.015, 0.012, 0.24), (0.07, -0.12, 1.02), MS["black"], C, bevel=0, rot=(0, R(-15), 0)),
     box("cam_StrapR", (0.015, 0.012, 0.24), (-0.07, -0.12, 1.02), MS["black"], C, bevel=0, rot=(0, R(15), 0))]
join_parts("Acc_Camera", p, "chest")
P(cyl, "Acc_CameraGlass", 0.022, 0.01, (0, -0.215, 0.92), MS["phone"], C, verts=10, rot=(R(90), 0, 0), bone="chest")

# hand props (hidden by default, enabled per animation) ----------------------------
p = [cyl("pc_Cup", 0.035, 0.1, (-0.235, -0.05, 0.61), MS["cup"], C, verts=10, r2=0.04),
     cyl("pc_Coffee", 0.034, 0.01, (-0.235, -0.05, 0.655), MS["coffee"], C, verts=10)]
for q in p[1:]:
    q.data.materials.clear()
    q.data.materials.append(MS["cup"])
join_parts("Prop_Cup", p, "hand.R")
P(box, "Prop_Phone", (0.06, 0.012, 0.11), (0.235, -0.06, 0.62), MS["phone"], C, bevel=0.008, bone="hand.L")
P(cyl, "Prop_Shaker", 0.04, 0.2, (-0.235, -0.05, 0.64), MS["metal"], C, verts=12, r2=0.03, bone="hand.R")
P(box, "Prop_Rag", (0.1, 0.12, 0.03), (-0.235, -0.04, 0.58), MS["white"], C, bevel=0.01, bone="hand.R")
P(cyl, "Prop_Pitcher", 0.05, 0.14, (-0.235, -0.06, 0.62), MS["metal"], C, verts=12, bone="hand.R")
p = [sphere("gt_Body", 0.17, (0.0, -0.2, 0.82), MS["guitar"], C, sub=2, scale=(1.0, 0.35, 1.15)),
     box("gt_Neck", (0.05, 0.03, 0.45), (-0.2, -0.22, 1.0), MS["guitar"], C, bevel=0.01, rot=(0, R(-60), 0)),
     cyl("gt_Hole", 0.05, 0.01, (0.0, -0.265, 0.84), MS["guitar"], C, verts=12, rot=(R(90), 0, 0))]
join_parts("Prop_Guitar", p, "chest")

# --------------------------------------------------------------------------- chibi remap of the legacy parts
def _bone_kind(b):
    return b.split(".")[0]


def remap_legacy():
    """Move every part authored on the adult frame onto the chibi skeleton, per bone (head: ellipsoid to ellipsoid)."""
    bpy.context.view_layer.update()
    S_head = Vector((NHR[0] / HR[0], NHR[1] / HR[1], NHR[2] / HR[2]))
    for ob in list(C.objects):
        if ob.type != "MESH" or ob.parent != arm:
            continue
        b = ob.parent_bone
        mw = ob.matrix_world.copy()
        me = ob.data
        me.transform(mw)
        if b == "head":
            o, n, sc = Vector(HC), Vector(NHC), S_head
        else:
            o, n = Vector(OLD_BONES[b][0]), Vector(BONES[b][0])
            sc = Vector(REMAP_SCALE[_bone_kind(b)])
        for v in me.vertices:
            d = v.co - o
            v.co = n + Vector((d.x * sc.x, d.y * sc.y, d.z * sc.z))
        me.update()
        ob.matrix_world = Matrix.Identity(4)
    bpy.context.view_layer.update()


remap_legacy()


# --------------------------------------------------------------------------- v0.4 "cute" body (built natively on the chibi skeleton)
# Replaces the remapped stick limbs / boxy torso / plank apron with soft bean shapes: one-piece capsule limbs (no visible
# joints), round mitten hands, chunky rounded shoes and an apron that wraps the tummy.
CUTE_REPLACE = ["Neck", "Torso_Tee_Up", "Torso_Tee_Low", "Torso_Over_Up", "Torso_Over_Low", "Hips",
                "Acc_ApronUp", "Acc_ApronLow", "Acc_ApronPocket"]
for s_ in ("L", "R"):
    CUTE_REPLACE += [f"Arm_Up_{s_}", f"Arm_UpOver_{s_}", f"Arm_Low_Skin_{s_}", f"Arm_Low_Sleeve_{s_}", f"Hand_{s_}",
                     f"Leg_Up_{s_}", f"Leg_Low_{s_}", f"Shoe_{s_}", f"ShoeSole_{s_}"]
for n_ in CUTE_REPLACE:
    if n_ in bpy.data.objects:
        bpy.data.objects.remove(bpy.data.objects[n_])


def capsule_parts(name, p0, p1, r0, r1, m, caps=(True, True)):
    pa, pb = Vector(p0), Vector(p1)
    d = pb - pa
    c = cyl(name + "_c", r0, d.length, (pa + pb) / 2, m, C, verts=16, r2=r1, smooth=True)
    c.rotation_mode = "QUATERNION"
    c.rotation_quaternion = Vector((0, 0, 1)).rotation_difference(d.normalized())
    out = [c]
    if caps[0]:
        out.append(sphere(name + "_a", r0, tuple(pa), m, C, uv=(16, 10), smooth=True))
    if caps[1]:
        out.append(sphere(name + "_b", r1, tuple(pb), m, C, uv=(16, 10), smooth=True))
    return out


def blob(name, c, r, m):
    return sphere(name, 1.0, c, m, C, uv=(20, 12), smooth=True, scale=r)


def front_shell(name, c, r, zmin, zmax, ymax, m, bone, uv=(28, 16)):
    """Front part of an ellipsoid surface (aprons): hugs the body instead of floating like a board."""
    import bmesh
    bm = bmesh.new()
    bmesh.ops.create_uvsphere(bm, u_segments=uv[0], v_segments=uv[1], radius=1.0)
    for v in bm.verts:
        v.co = Vector((v.co.x * r[0] + c[0], v.co.y * r[1] + c[1], v.co.z * r[2] + c[2]))
    geom = lambda: bm.verts[:] + bm.edges[:] + bm.faces[:]
    bmesh.ops.bisect_plane(bm, geom=geom(), plane_co=(0, 0, zmin), plane_no=(0, 0, 1), clear_inner=True)
    bmesh.ops.bisect_plane(bm, geom=geom(), plane_co=(0, 0, zmax), plane_no=(0, 0, 1), clear_outer=True)
    bmesh.ops.bisect_plane(bm, geom=geom(), plane_co=(0, ymax, 0), plane_no=(0, 1, 0), clear_outer=True)
    # give the cloth a little thickness so it reads from the side too
    ret = bmesh.ops.solidify(bm, geom=bm.faces[:], thickness=-0.008)
    for f in bm.faces:
        f.smooth = True
    me = bpy.data.meshes.new(name)
    bm.to_mesh(me)
    bm.free()
    me.materials.append(m)
    ob = bpy.data.objects.new(name, me)
    C.objects.link(ob)
    return attach(ob, bone)


P(cyl, "Neck", 0.056, 0.08, (0, 0, 0.765), MS["skin"], C, verts=12, smooth=True, bone="neck")
# torso: a soft bean (tee) or a puffier one (oversize hoodie); shoulders are round
join_parts("Torso_Tee_Up", [blob("tu_b", (0, 0, 0.642), (0.13, 0.099, 0.112), MS["shirt"])] +
           [blob(f"tu_s{sx}", (0.112 * sx, 0, 0.69), (0.052, 0.05, 0.047), MS["shirt"]) for sx in (1, -1)], "chest")
join_parts("Torso_Tee_Low", [blob("tl_b", (0, 0, 0.51), (0.13, 0.099, 0.1), MS["shirt"])], "spine")
join_parts("Torso_Over_Up", [blob("ou_b", (0, 0, 0.638), (0.148, 0.112, 0.122), MS["shirt"])] +
           [blob(f"ou_s{sx}", (0.124 * sx, 0, 0.684), (0.06, 0.06, 0.052), MS["shirt"]) for sx in (1, -1)], "chest")
join_parts("Torso_Over_Low", [blob("ol_b", (0, 0, 0.495), (0.15, 0.114, 0.118), MS["shirt"])], "spine")
join_parts("Hips", [blob("hp_b", (0, 0, 0.425), (0.121, 0.094, 0.072), MS["pants"])], "hips")

for s, sx in (("L", 1), ("R", -1)):
    SH, EL, WR = (0.128 * sx, 0, 0.7), (0.148 * sx, 0, 0.59), (0.158 * sx, 0, 0.475)
    join_parts(f"Arm_Up_{s}", capsule_parts(f"au{s}", SH, EL, 0.041, 0.037, MS["shirt"]), f"upper_arm.{s}")
    join_parts(f"Arm_UpOver_{s}", capsule_parts(f"ao{s}", SH, EL, 0.052, 0.047, MS["shirt"]), f"upper_arm.{s}")
    join_parts(f"Arm_Low_Skin_{s}", capsule_parts(f"al{s}", EL, WR, 0.035, 0.031, MS["skin"]), f"forearm.{s}")
    join_parts(f"Arm_Low_Sleeve_{s}", capsule_parts(f"as{s}", EL, (0.157 * sx, 0, 0.49), 0.046, 0.042, MS["shirt"]), f"forearm.{s}")
    # round mitten hand with a little thumb
    join_parts(f"Hand_{s}", [blob(f"hd{s}_m", (0.161 * sx, -0.004, 0.437), (0.036, 0.04, 0.045), MS["skin"]),
                             blob(f"hd{s}_t", (0.15 * sx, -0.036, 0.452), (0.016, 0.016, 0.022), MS["skin"])], f"hand.{s}")
    LX = 0.072 * sx
    join_parts(f"Leg_Up_{s}", capsule_parts(f"lu{s}", (LX, 0, 0.4), (LX, 0, 0.235), 0.058, 0.052, MS["pants"]), f"thigh.{s}")
    join_parts(f"Leg_Low_{s}", capsule_parts(f"ll{s}", (LX, 0, 0.235), (LX, 0, 0.085), 0.052, 0.046, MS["pants"], caps=(False, True)), f"shin.{s}")
    # chunky rounded sneaker + white sole
    join_parts(f"Shoe_{s}", [blob(f"sh{s}_b", (LX, -0.028, 0.05), (0.058, 0.088, 0.044), MS["shoes"]),
                             blob(f"sh{s}_c", (LX, 0.0, 0.075), (0.048, 0.05, 0.03), MS["shoes"])], f"foot.{s}")
    P(sphere, f"ShoeSole_{s}", 1.0, (LX, -0.028, 0.014), MS["white"], C, uv=(18, 8), smooth=True, scale=(0.06, 0.09, 0.016), bone=f"foot.{s}")

# apron that wraps the tummy (bib + skirt) and a pocket
front_shell("Acc_ApronUp", (0, 0, 0.625), (0.138, 0.108, 0.112), 0.575, 0.705, -0.035, MS["acc"], "chest")
front_shell("Acc_ApronLow", (0, 0, 0.47), (0.142, 0.112, 0.19), 0.3, 0.578, -0.02, MS["acc"], "hips")
P(box, "Acc_ApronPocket", (0.1, 0.008, 0.05), (0, -0.117, 0.44), MS["acc2"], C, bevel=0.003, bone="hips")


# --------------------------------------------------------------------------- chibi face (built directly on the new head)
def tube(name, pts, r, m, bone, n=6):
    """Round tube through 3D points (eyelashes, brows, mouths) with capped ends."""
    import bmesh
    bm = bmesh.new()
    pts = [Vector(p) for p in pts]
    rings = []
    for i, p in enumerate(pts):
        t = (pts[min(i + 1, len(pts) - 1)] - pts[max(i - 1, 0)]).normalized()
        nrm = Vector((0, -1, 0))
        bi = t.cross(nrm).normalized()
        nrm = bi.cross(t).normalized()
        rings.append([bm.verts.new(p + r * (math.cos(a) * nrm + math.sin(a) * bi))
                      for a in (2 * math.pi * k / n for k in range(n))])
    for a, b2 in zip(rings, rings[1:]):
        for k in range(n):
            bm.faces.new((a[k], a[(k + 1) % n], b2[(k + 1) % n], b2[k]))
    for ring, p in ((rings[0], pts[0]), (rings[-1], pts[-1])):
        c = bm.verts.new(p)
        for k in range(n):
            try:
                bm.faces.new((ring[k], ring[(k + 1) % n], c))
            except ValueError:
                pass
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    me = bpy.data.meshes.new(name)
    bm.to_mesh(me)
    bm.free()
    for poly in me.polygons:
        poly.use_smooth = True
    me.materials.append(m)
    ob = bpy.data.objects.new(name, me)
    C.objects.link(ob)
    return attach(ob, bone)


def on_face(x, z, lift=0.0):
    return (x, face_y(x, z) - lift, z)


def face_arc(cx, cz, rx, rz, a0, a1, lift, steps=9):
    out = []
    for i in range(steps):
        t = R(a0 + (a1 - a0) * i / (steps - 1))
        x, z = cx + rx * math.cos(t), cz + rz * math.sin(t)
        out.append(on_face(x, z, lift))
    return out


def face_disc(name, x, z, rx, rz, depth, m, lift, bone="head", uv=(14, 10)):
    """Flattened ellipsoid lying on the face surface, turned to follow the head curvature."""
    yaw = math.asin(max(-0.9, min(0.9, x / NHR[0])))
    return P(sphere, name, 1.0, on_face(x, z, lift), m, C, uv=uv, smooth=True, scale=(rx, depth, rz), rot=(0, 0, yaw), bone=bone)


join_parts("Head", [ell("hd_Skull", NHC, NHR, MS["skin"], uv=(24, 16)), ell("hd_Cheeks", NCC, NCR, MS["skin"], uv=(20, 12)),
                    sphere("hd_Nose", 0.011, on_face(0, 0.943, -0.004), MS["skin"], C, uv=(8, 6), smooth=True)], "head")
for sx in (1, -1):
    P(sphere, f"Ear{sx}", 0.05, (0.236 * sx, 0.02, 0.985), MS["skin"], C, uv=(10, 8), smooth=True, scale=(0.45, 0.75, 1.0), bone="head")
    EX, EZ = 0.088 * sx, 0.978
    # big anime eye: dark oval, warm lower iris, two catch-lights, upper lash with a little flick
    face_disc(f"Eye{sx}", EX, EZ, 0.04, 0.052, 0.012, MS["eye"], -0.002)
    face_disc(f"EyeIris{sx}", EX, EZ - 0.016, 0.028, 0.026, 0.01, MS["iris"], 0.002)
    face_disc(f"EyeHi{sx}", EX + 0.012 * sx, EZ + 0.02, 0.015, 0.017, 0.008, MS["white"], 0.007, uv=(10, 8))
    face_disc(f"EyeHi2{sx}", EX - 0.013 * sx, EZ - 0.022, 0.007, 0.007, 0.006, MS["white"], 0.007, uv=(8, 6))
    lash = face_arc(EX, EZ - 0.006, 0.047, 0.058, 160 if sx > 0 else 20, 20 if sx > 0 else 160, 0.004)
    lash.append(on_face(EX + 0.058 * sx, EZ + 0.03, 0.004))
    tube(f"Lash{sx}", lash, 0.0055, MS["lash"], "head")
    face_disc(f"Blush{sx}", 0.142 * sx, 0.915, 0.036, 0.018, 0.006, MS["blush"], 0.001, uv=(12, 8))
    # eyebrows (expressions): short soft strokes high on the forehead
    BX, BZ = 0.09 * sx, 1.06
    tube(f"Brow_Neutral{sx}", face_arc(BX, BZ - 0.03, 0.034, 0.03, 140, 40, 0.003, 7), 0.0065, MS["hair"], "head")
    tube(f"Brow_Angry{sx}", [on_face(BX + 0.036 * sx, BZ + 0.012, 0.003), on_face(BX, BZ, 0.003), on_face(BX - 0.034 * sx, BZ - 0.02, 0.003)],
         0.0075, MS["hair"], "head")
    tube(f"Brow_Sad{sx}", [on_face(BX + 0.036 * sx, BZ - 0.012, 0.003), on_face(BX, BZ, 0.003), on_face(BX - 0.032 * sx, BZ + 0.018, 0.003)],
         0.0065, MS["hair"], "head")
# mouths (expressions): small and soft, chibi style
MZ = 0.9
tube("Mouth_Neutral", face_arc(0, MZ + 0.03, 0.018, 0.03, 245, 295, 0.002, 6), 0.0055, MS["mouth"], "head")
tube("Mouth_Happy", face_arc(0, MZ + 0.012, 0.03, 0.022, 200, 340, 0.002), 0.006, MS["mouth"], "head")
tube("Mouth_Sad", face_arc(0, MZ - 0.022, 0.022, 0.016, 30, 150, 0.002), 0.006, MS["mouth"], "head")
face_disc("Mouth_Open", 0, MZ, 0.02, 0.018, 0.008, MS["mouth"], -0.001, uv=(12, 8))
# glasses (round, around the new eyes) & moustache
p = []
for sx in (1, -1):
    gx, gz = 0.088 * sx, 0.978
    yaw = math.asin(gx / NHR[0])
    p.append(torus(f"gl_Ring{sx}", 0.058, 0.0065, on_face(gx, gz, 0.02), MS["black"], C, seg=16, rseg=5, rot=(R(90), 0, yaw)))
    p.append(box(f"gl_Arm{sx}", (0.012, 0.2, 0.012), (0.2 * sx, -0.07, gz + 0.01), MS["black"], C, bevel=0))
p.append(tube("gl_Bridge", [on_face(-0.03, 0.985, 0.022), on_face(0, 0.995, 0.024), on_face(0.03, 0.985, 0.022)], 0.006, MS["black"], "head"))
join_parts("Acc_Glasses", p, "head")
p = [sphere(f"mu_{sx}", 0.03, on_face(0.026 * sx, 0.925, -0.006), MS["hair"], C, uv=(10, 8), smooth=True, scale=(1.2, 0.5, 0.55),
            rot=(0, R(-12 * sx), 0)) for sx in (1, -1)]
join_parts("Acc_Mustache", p, "head")


# --------------------------------------------------------------------------- rain gear + waiter tray (v0.5)
# CH_Rain is recoloured per character at runtime (umbrella canopy, poncho, hood)
MS["rain"] = mat("CH_Rain", "#4aa3e0", 0.35)


def rod(name, a, b, r, m, verts=8):
    a, b = Vector(a), Vector(b)
    d = b - a
    o = cyl(name, r, d.length, tuple((a + b) / 2), m, C, verts=verts)
    o.rotation_mode = "QUATERNION"
    o.rotation_quaternion = Vector((0, 0, 1)).rotation_difference(d.normalized())
    return o


# umbrella held in the right hand (pose UMB_ARM below): built on the chest so it stays above the head while walking
UMB_GRIP = Vector((-0.155, -0.2, 0.63))
UMB_TOP = Vector((-0.05, -0.04, 1.63))
_ax = (UMB_TOP - UMB_GRIP).normalized()
_canopy = cyl("um_Canopy", 0.47, 0.19, tuple(UMB_TOP - _ax * 0.105), MS["rain"], C, verts=8, r2=0.03)
_canopy.rotation_mode = "QUATERNION"
_canopy.rotation_quaternion = Vector((0, 0, 1)).rotation_difference(_ax)
_tips = []
for i in range(8):
    a = (i + 0.5) / 8 * 2 * math.pi
    _tips.append(sphere(f"um_Tip{i}", 0.012, (0, 0, 0), MS["black"], C, uv=(6, 4)))
    off = Vector((0.462 * math.cos(a), 0.462 * math.sin(a), 0))
    _tips[-1].location = tuple(UMB_TOP - _ax * 0.2 + _canopy.rotation_quaternion @ off)
# (one material per node: the canopy takes the character's rain colour, the frame stays dark)
join_parts("Prop_Umbrella", [_canopy], "chest")
join_parts("Prop_UmbrellaFrame", [*_tips, rod("um_Shaft", UMB_GRIP - _ax * 0.06, UMB_TOP + _ax * 0.03, 0.009, MS["black"]),
                                  sphere("um_Top", 0.02, tuple(UMB_TOP + _ax * 0.035), MS["black"], C, uv=(8, 6)),
                                  rod("um_Grip", UMB_GRIP - _ax * 0.09, UMB_GRIP + _ax * 0.04, 0.017, MS["black"])], "chest")

# poncho (áo mưa cánh dơi): a soft bell from the shoulders to the knees + rounded shoulders
_bell = cyl("rc_Bell", 0.275, 0.45, (0, 0.0, 0.525), MS["rain"], C, verts=20, r2=0.165, smooth=True)
_bell.scale = (1.0, 0.84, 1.0)
join_parts("Acc_Raincoat", [_bell, blob("rc_Sh", (0, 0, 0.735), (0.172, 0.142, 0.075), MS["rain"]),
                            blob("rc_Col", (0, 0, 0.775), (0.075, 0.07, 0.03), MS["rain"])], "chest")


def hood(name):
    import bmesh
    bm = bmesh.new()
    bmesh.ops.create_uvsphere(bm, u_segments=24, v_segments=14, radius=1.0)
    c, r = Vector((0, 0.018, 1.045)), Vector((0.29, 0.275, 0.285))
    for v in bm.verts:
        v.co = Vector((v.co.x * r.x, v.co.y * r.y, v.co.z * r.z)) + c
    cut = [v for v in bm.verts if (v.co.y < -0.1 and v.co.z < 1.24) or v.co.z < 0.86]
    bmesh.ops.delete(bm, geom=cut, context="VERTS")
    bmesh.ops.solidify(bm, geom=bm.faces[:], thickness=0.012)
    for f in bm.faces:
        f.smooth = True
    me = bpy.data.meshes.new(name)
    bm.to_mesh(me)
    bm.free()
    me.materials.append(MS["rain"])
    ob = bpy.data.objects.new(name, me)
    C.objects.link(ob)
    return attach(ob, "head")


hood("Acc_RainHood")

# waiter tray on the left hand (pose CARRY_ARM below): tray + a coffee and a glass of juice
TRAY = Vector((0.152, -0.215, 0.655))
join_parts("Prop_Tray", [cyl("tr_Disc", 0.13, 0.012, tuple(TRAY), MS["metal"], C, verts=20),
                         torus("tr_Rim", 0.128, 0.007, tuple(TRAY + Vector((0, 0, 0.006))), MS["metal"], C, seg=20, rseg=5)], "chest")
join_parts("Prop_TrayCups", [cyl("tr_Cup", 0.03, 0.075, tuple(TRAY + Vector((-0.045, 0.01, 0.044))), MS["cup"], C, verts=10, r2=0.035),
                             cyl("tr_Glass", 0.026, 0.1, tuple(TRAY + Vector((0.05, -0.02, 0.056))), MS["cup"], C, verts=10, r2=0.03)], "chest")


# --------------------------------------------------------------------------- animation authoring
ALL = [b.name for b in arm_data.bones]
REST = {b.name: b.matrix_local.to_3x3() for b in arm_data.bones}


def q_from_world(bone, e):
    """rotation in armature axes (degrees XYZ) -> bone-local quaternion"""
    Rw = Euler((R(e[0]), R(e[1]), R(e[2])), "XYZ").to_matrix()
    B = REST[bone]
    return (B.inverted() @ Rw @ B).to_quaternion()


def merge(*poses):
    out = {}
    for p in poses:
        for k, v in p.items():
            if k in out and k != "loc":
                a = out[k]
                out[k] = (a[0] + v[0], a[1] + v[1], a[2] + v[2])
            elif k == "loc" and "loc" in out:
                a = out[k]
                out[k] = (a[0] + v[0], a[1] + v[1], a[2] + v[2])
            else:
                out[k] = v
    return out


STAND = {"upper_arm.L": (0, 3, 0), "upper_arm.R": (0, -3, 0)}
# chibi: hips drop 0.082 so the seat of the pants rests on the 0.285 m plastic stool; short legs dangle slightly
SIT = {"loc": (0, 0, -0.082), "thigh.L": (-76, 0, -6), "thigh.R": (-76, 0, 6), "shin.L": (80, 0, 0), "shin.R": (80, 0, 0),
       "spine": (6, 0, 0), "upper_arm.L": (-25, 6, 0), "upper_arm.R": (-25, -6, 0), "forearm.L": (-35, 0, 0),
       "forearm.R": (-35, 0, 0), "foot.L": (-4, 0, 0), "foot.R": (-4, 0, 0)}
RIDE = merge(SIT, {"thigh.L": (12, 0, -10), "thigh.R": (12, 0, 10), "upper_arm.L": (-30, 0, 0), "upper_arm.R": (-30, 0, 0),
                   "forearm.L": (-20, 0, 0), "forearm.R": (-20, 0, 0), "spine": (6, 0, 0)})
DJ_ARMS = {"upper_arm.L": (-45, 10, 0), "upper_arm.R": (-45, -10, 0), "forearm.L": (-55, 0, -25), "forearm.R": (-55, 0, 25),
           "spine": (7, 0, 0), "neck": (2, 0, 0)}

ACTIONS = []


ARM_BONES = {"upper_arm.L", "upper_arm.R", "forearm.L", "forearm.R"}


def make_action(name, keys, loop=True, props=None, side_arms=False):
    """keys: list of (frame, pose_dict). Every bone is keyed on every key so clips blend cleanly.
    side_arms: the chibi arms hang straight down, so a Z (vertical axis) rotation only twists them. For raised / spread arms
    the pose is written with Z meaning "lift sideways" (+ = left arm outward-up, - = right arm), converted here to the
    armature Y axis that really abducts the arm."""
    act = bpy.data.actions.new(name)
    act.use_fake_user = True
    if arm.animation_data is None:
        arm.animation_data_create()
    arm.animation_data.action = act
    prev = {}
    for frame, pose in keys:
        for bn in ALL:
            pb = arm.pose.bones[bn]
            e = pose.get(bn, (0, 0, 0))
            if side_arms and bn in ARM_BONES:
                e = (e[0], e[1] - e[2], 0)
            q = q_from_world(bn, e)
            if bn in prev and prev[bn].dot(q) < 0:
                q.negate()
            prev[bn] = q.copy()
            pb.rotation_quaternion = q
            pb.keyframe_insert("rotation_quaternion", frame=frame, group=bn)
            if bn == "hips":
                l = pose.get("loc", (0, 0, 0))
                pb.location = REST["hips"].inverted() @ Vector(l)
                pb.keyframe_insert("location", frame=frame, group=bn)
    act["loop"] = 1 if loop else 0
    if props:
        act["props"] = props
    ACTIONS.append(act)
    return act


def cyc(n, f):
    return [(i * f, None) for i in range(n)]


# Idle (48f)
make_action("Idle", [(1, STAND), (25, merge(STAND, {"chest": (2, 0, 0), "loc": (0, 0, -0.006), "head": (-3, 4, 2),
                                                   "upper_arm.L": (0, 2, 0), "upper_arm.R": (0, -2, 0)})), (49, STAND)])
# Walk (24f, 0.9 m/s)
def walk_pose(t):
    a = math.sin(t * 2 * math.pi)
    b = math.cos(t * 2 * math.pi)
    swingL = max(0, -b) * 40 if True else 0
    return {
        "thigh.L": (-34 * a, 0, 0), "thigh.R": (34 * a, 0, 0),
        "shin.L": (max(0, math.sin(t * 2 * math.pi + math.pi * 0.5)) * 45 + 5, 0, 0),
        "shin.R": (max(0, math.sin(t * 2 * math.pi - math.pi * 0.5)) * 45 + 5, 0, 0),
        "foot.L": (8 * a, 0, 0), "foot.R": (-8 * a, 0, 0),
        "upper_arm.L": (28 * a, 8, 0), "upper_arm.R": (-28 * a, -8, 0),
        "forearm.L": (-15, 0, 0), "forearm.R": (-15, 0, 0),
        "spine": (4, 0, 3 * a), "chest": (0, 0, -6 * a), "head": (-2, 0, 3 * a),
        "loc": (0, 0, 0.02 * abs(b) - 0.008),
    }
make_action("Walk", [(1 + i * 3, walk_pose(i / 8)) for i in range(9)])
# Leave: walk + looking back over the shoulder and waving
def leave_pose(t):
    p = walk_pose(t)
    p.update({"head": (0, 0, 35), "chest": (0, 0, 10), "upper_arm.R": (-30, -10, -150), "forearm.R": (0, 0, 20 * math.sin(t * 4 * math.pi))})
    return p
make_action("Leave", [(1 + i * 3, leave_pose(i / 8)) for i in range(9)], side_arms=True)
# SitDown / StandUp (24f, one-shot)
HALF = merge({"loc": (0, -0.03, -0.05), "thigh.L": (-55, 0, -2), "thigh.R": (-55, 0, 2), "shin.L": (60, 0, 0), "shin.R": (60, 0, 0),
              "spine": (25, 0, 0), "upper_arm.L": (-35, 5, 0), "upper_arm.R": (-35, -5, 0)})
make_action("SitDown", [(1, STAND), (12, HALF), (24, SIT)], loop=False)
make_action("StandUp", [(1, SIT), (12, HALF), (24, STAND)], loop=False)
make_action("SitIdle", [(1, SIT), (25, merge(SIT, {"chest": (3, 0, 0), "head": (-3, -4, 0)})), (49, SIT)])
# DrinkCoffee (sit, 72f)
DRINK = merge(SIT, {"upper_arm.R": (-30, 0, 0), "forearm.R": (-100, 0, 20), "head": (-12, 0, 0)})
HOLD = merge(SIT, {"upper_arm.R": (-5, 0, 0), "forearm.R": (-40, 0, 10)})
make_action("DrinkCoffee", [(1, HOLD), (18, DRINK), (40, DRINK), (56, HOLD), (73, HOLD)], props="Prop_Cup")
# Talk (sit, 48f)
make_action("Talk", [(1, merge(SIT, {"head": (3, 0, 4), "forearm.L": (-30, 0, -20)})),
                     (12, merge(SIT, {"head": (-4, 0, -3), "upper_arm.L": (-20, 0, 0), "forearm.L": (-70, 0, -35)})),
                     (24, merge(SIT, {"head": (4, 0, 5), "upper_arm.R": (-20, 0, 0), "forearm.R": (-75, 0, 35)})),
                     (36, merge(SIT, {"head": (-2, 0, 0), "forearm.L": (-50, 0, -10)})),
                     (49, merge(SIT, {"head": (3, 0, 4), "forearm.L": (-30, 0, -20)}))])
# Laugh (sit, 36f)
L1 = merge(SIT, {"head": (-22, 0, 0), "chest": (-8, 0, 0), "upper_arm.L": (-10, 0, 0), "upper_arm.R": (-10, 0, 0)})
L2 = merge(SIT, {"head": (-14, 0, 0), "chest": (-2, 0, 0), "loc": (0, 0, 0.01)})
make_action("Laugh", [(1, SIT), (6, L1), (10, L2), (14, L1), (18, L2), (22, L1), (30, L2), (37, SIT)])
# LookAround (sit, 96f)
make_action("LookAround", [(1, SIT), (20, merge(SIT, {"head": (0, 0, 45), "chest": (0, 0, 10)})), (40, merge(SIT, {"head": (0, 0, 45), "chest": (0, 0, 10)})),
                           (60, merge(SIT, {"head": (-5, 0, -40), "chest": (0, 0, -8)})), (80, merge(SIT, {"head": (-5, 0, -40)})), (97, SIT)])
# CheckPhone (sit, 48f)
PH = merge(SIT, {"upper_arm.L": (-25, -10, 0), "forearm.L": (-85, 0, -25), "upper_arm.R": (-25, 10, 0), "forearm.R": (-80, 0, 25),
                 "head": (25, 0, 0), "neck": (8, 0, 0)})
make_action("CheckPhone", [(1, PH), (24, merge(PH, {"head": (2, 0, 4)})), (49, PH)], props="Prop_Phone")
# HeadBob (sit, 24f = 2 beats @120bpm)
HB = merge(SIT, {"head": (14, 0, 0), "chest": (4, 0, 0), "loc": (0, 0, -0.01)})
make_action("HeadBob", [(1, SIT), (6, HB), (13, SIT), (18, HB), (25, SIT)])
# Dance (stand, 24f)
D1 = {"loc": (0.02, 0, -0.03), "thigh.L": (-15, 0, 0), "shin.L": (30, 0, 0), "thigh.R": (-15, 0, 0), "shin.R": (30, 0, 0),
      "upper_arm.L": (-40, 0, 60), "upper_arm.R": (-60, 0, -40), "forearm.L": (-60, 0, 0), "forearm.R": (-50, 0, 0),
      "head": (10, 0, 8), "chest": (0, 6, 8)}
D2 = {"loc": (-0.02, 0, 0.0), "upper_arm.L": (-60, 0, 40), "upper_arm.R": (-40, 0, -60), "forearm.L": (-50, 0, 0),
      "forearm.R": (-60, 0, 0), "head": (-5, 0, -8), "chest": (0, -6, -8)}
make_action("Dance", [(1, D1), (7, D2), (13, merge(D1, {"loc": (-0.04, 0, 0)})), (19, D2), (25, D1)], side_arms=True)
# DanceB (stand, 24f): bounce with both arms pumping overhead — online lounge dance floor
DB1 = {"loc": (0, 0, -0.035), "thigh.L": (-18, 0, -6), "thigh.R": (-18, 0, 6), "shin.L": (34, 0, 0), "shin.R": (34, 0, 0),
       "upper_arm.L": (0, 0, 150), "upper_arm.R": (0, 0, -150), "forearm.L": (0, 0, 20), "forearm.R": (0, 0, -20),
       "head": (12, 0, 0), "chest": (4, 0, 0)}
DB2 = {"loc": (0, 0, 0.02), "upper_arm.L": (0, 0, 120), "upper_arm.R": (0, 0, -120), "forearm.L": (0, 0, 40), "forearm.R": (0, 0, -40),
       "head": (-8, 0, 0), "chest": (-4, 0, 0)}
make_action("DanceB", [(1, DB1), (7, DB2), (13, merge(DB1, {"head": (-8, 0, 10), "chest": (0, 0, 8)})), (19, DB2), (25, DB1)], side_arms=True)
# --- v0.8 dance pack: all 24f (2 beats @120bpm), bpm-synced, loop back to the first pose ---
KNEE = {"thigh.L": (-16, 0, 0), "thigh.R": (-16, 0, 0), "shin.L": (32, 0, 0), "shin.R": (32, 0, 0)}
# DanceSway: side step, hips swaying, loose arms swinging low
SW1 = merge(KNEE, {"loc": (0.05, 0, -0.03), "spine": (0, 8, 0), "chest": (0, -10, 6), "head": (4, 6, 6),
                   "thigh.R": (-10, 0, 14), "upper_arm.L": (-25, 0, 35), "upper_arm.R": (20, 0, -25),
                   "forearm.L": (-50, 0, 0), "forearm.R": (-30, 0, 0)})
SW2 = merge(KNEE, {"loc": (-0.05, 0, -0.03), "spine": (0, -8, 0), "chest": (0, 10, -6), "head": (4, -6, -6),
                   "thigh.L": (-10, 0, -14), "upper_arm.L": (20, 0, 25), "upper_arm.R": (-25, 0, -35),
                   "forearm.L": (-30, 0, 0), "forearm.R": (-50, 0, 0)})
SWM = {"loc": (0, 0, 0.0), "upper_arm.L": (-5, 0, 15), "upper_arm.R": (-5, 0, -15), "head": (-3, 0, 0)}
make_action("DanceSway", [(1, SW1), (7, SWM), (13, SW2), (19, SWM), (25, SW1)], side_arms=True)
# DanceTwist: knees bent, hips and chest twisting against each other, elbows out
TW_ARMS = {"upper_arm.L": (-45, 0, 45), "upper_arm.R": (-45, 0, -45), "forearm.L": (-80, 0, 0), "forearm.R": (-80, 0, 0)}
TW1 = merge(KNEE, TW_ARMS, {"loc": (0, 0, -0.05), "thigh.L": (-8, 0, 0), "hips": (0, 0, 22), "chest": (0, 0, -30), "head": (6, 0, -6)})
TW2 = merge(KNEE, TW_ARMS, {"loc": (0, 0, -0.03), "thigh.R": (-8, 0, 0), "hips": (0, 0, -22), "chest": (0, 0, 30), "head": (6, 0, 6)})
make_action("DanceTwist", [(1, TW1), (7, TW2), (13, merge(TW1, {"loc": (0, 0, -0.07)})), (19, TW2), (25, TW1)])
# DancePoint: disco point — right finger up to the sky, then down across the hips
PT_UP = {"loc": (0.02, 0, 0.0), "upper_arm.R": (0, 0, -155), "forearm.R": (0, 0, -5), "upper_arm.L": (10, 0, 25), "forearm.L": (-60, 0, -40),
         "chest": (0, 8, -8), "head": (-14, 0, -12), "thigh.L": (-8, 0, -8), "shin.L": (16, 0, 0)}
PT_DN = merge(KNEE, {"loc": (-0.02, 0, -0.04), "upper_arm.R": (-30, 0, 30), "forearm.R": (-10, 0, 20), "upper_arm.L": (10, 0, 25),
                     "forearm.L": (-60, 0, -40), "chest": (0, -6, 10), "head": (14, 0, 10)})
make_action("DancePoint", [(1, PT_UP), (7, PT_DN), (13, PT_UP), (19, PT_DN), (25, PT_UP)], side_arms=True)
# DanceRobot: stiff, sharp 90° arms alternating up / down, head snapping
RB1 = {"upper_arm.L": (0, 0, 85), "forearm.L": (0, 0, 90), "upper_arm.R": (0, 0, -85), "forearm.R": (0, 0, -90),
       "head": (0, 0, 20), "chest": (0, 0, 8)}
RB2 = {"upper_arm.L": (0, 0, 85), "forearm.L": (0, 0, -90), "upper_arm.R": (0, 0, -85), "forearm.R": (0, 0, 90),
       "head": (0, 0, -20), "chest": (0, 0, -8), "loc": (0, 0, -0.015)}
make_action("DanceRobot", [(1, RB1), (5, RB1), (7, RB2), (11, RB2), (13, merge(RB1, {"head": (10, 0, 0)})), (17, merge(RB1, {"head": (10, 0, 0)})),
                           (19, RB2), (23, RB2), (25, RB1)], side_arms=True)
# DanceClap: bounce and clap overhead on every beat
CP_OPEN = merge(KNEE, {"loc": (0, 0, -0.04), "upper_arm.L": (0, 0, 135), "upper_arm.R": (0, 0, -135), "forearm.L": (0, 0, 35),
                       "forearm.R": (0, 0, -35), "head": (-12, 0, 0)})
CP_CLAP = {"loc": (0, 0, 0.015), "upper_arm.L": (-20, 0, 160), "upper_arm.R": (-20, 0, -160), "forearm.L": (0, 0, 20),
           "forearm.R": (0, 0, -20), "head": (-18, 0, 0), "chest": (-4, 0, 0)}
make_action("DanceClap", [(1, CP_OPEN), (7, CP_CLAP), (13, merge(CP_OPEN, {"head": (-12, 0, 10)})), (19, CP_CLAP), (25, CP_OPEN)], side_arms=True)
# DanceRun: "running man" — knees lifting in turn, arms pumping like a jog
RN1 = {"loc": (0, 0, 0.01), "thigh.L": (-60, 0, 0), "shin.L": (75, 0, 0), "thigh.R": (8, 0, 0), "shin.R": (10, 0, 0),
       "upper_arm.L": (35, 0, 10), "upper_arm.R": (-55, 0, -10), "forearm.L": (-70, 0, 0), "forearm.R": (-80, 0, 0),
       "spine": (6, 0, 0), "head": (8, 0, 0)}
RN2 = {"loc": (0, 0, 0.01), "thigh.R": (-60, 0, 0), "shin.R": (75, 0, 0), "thigh.L": (8, 0, 0), "shin.L": (10, 0, 0),
       "upper_arm.R": (35, 0, -10), "upper_arm.L": (-55, 0, 10), "forearm.L": (-80, 0, 0), "forearm.R": (-70, 0, 0),
       "spine": (6, 0, 0), "head": (8, 0, 0)}
RNM = merge(KNEE, {"loc": (0, 0, -0.035), "upper_arm.L": (-10, 0, 10), "upper_arm.R": (-10, 0, -10), "forearm.L": (-75, 0, 0),
                   "forearm.R": (-75, 0, 0), "spine": (6, 0, 0), "head": (14, 0, 0)})
make_action("DanceRun", [(1, RN1), (7, RNM), (13, RN2), (19, RNM), (25, RN1)])
# Cheer (stand, 32f): jump with a fist in the air
CH1 = {"upper_arm.R": (0, 0, -165), "forearm.R": (0, 0, -10), "upper_arm.L": (-20, 0, 30), "forearm.L": (-80, 0, -30), "head": (-10, 0, 0)}
CH2 = merge(CH1, {"loc": (0, 0, 0.07), "thigh.L": (-20, 0, 0), "thigh.R": (-20, 0, 0), "shin.L": (40, 0, 0), "shin.R": (40, 0, 0),
                  "upper_arm.R": (0, 0, 10)})
make_action("Cheer", [(1, CH1), (8, CH2), (14, CH1), (20, merge(CH1, {"loc": (0, 0, -0.02)})), (26, CH2), (33, CH1)], side_arms=True)
# StandDrink (stand, 72f): holding a glass at the bar, sipping now and then
SD_HOLD = merge(STAND, {"upper_arm.R": (-10, 0, 0), "forearm.R": (-70, 0, 12), "head": (0, 0, 4)})
SD_SIP = merge(STAND, {"upper_arm.R": (-40, 0, 0), "forearm.R": (-105, 0, 20), "head": (-14, 0, 0)})
make_action("StandDrink", [(1, SD_HOLD), (30, SD_HOLD), (40, SD_SIP), (52, SD_SIP), (62, SD_HOLD), (73, SD_HOLD)], props="Prop_Cup")
# DJMix (stand, 24f)
make_action("DJMix", [(1, merge(DJ_ARMS, {"head": (2, 0, 0)})),
                      (7, merge(DJ_ARMS, {"head": (9, 0, 0), "forearm.R": (-60, 0, 45), "loc": (0, 0, -0.012)})),
                      (13, merge(DJ_ARMS, {"head": (2, 0, 0)})),
                      (19, merge(DJ_ARMS, {"head": (9, 0, 0), "forearm.R": (-60, 0, 5), "loc": (0, 0, -0.012)})),
                      (25, merge(DJ_ARMS, {"head": (2, 0, 0)}))])
make_action("DJTurnKnob", [(1, merge(DJ_ARMS, {"hand.R": (0, 0, 0), "head": (8, 0, -6)})),
                           (12, merge(DJ_ARMS, {"hand.R": (0, 0, 70), "forearm.R": (-60, 0, 20), "head": (10, 0, -8)})),
                           (25, merge(DJ_ARMS, {"hand.R": (0, 0, 0), "head": (8, 0, -6)}))])
HP = merge(DJ_ARMS, {"upper_arm.L": (-20, 0, 70), "forearm.L": (-10, 0, 100), "head": (3, -14, 0)})
make_action("DJHeadphone", [(1, HP), (12, merge(HP, {"head": (8, -16, 0)})), (24, HP), (36, merge(HP, {"head": (8, -16, 0)})), (49, HP)])
# PourDrink (stand, 48f)
PO = {"upper_arm.R": (-50, 0, 10), "forearm.R": (-40, 0, 30), "upper_arm.L": (-30, 0, 0), "forearm.L": (-50, 0, -30),
      "spine": (10, 0, 0), "head": (20, 0, 0)}
make_action("PourDrink", [(1, PO), (16, merge(PO, {"hand.R": (0, -70, 0)})), (32, merge(PO, {"hand.R": (0, -70, 0)})), (49, PO)],
            props="Prop_Pitcher")
SH = {"upper_arm.R": (-60, 0, 30), "forearm.R": (-110, 0, 30), "upper_arm.L": (-60, 0, -30), "forearm.L": (-110, 0, -30),
      "head": (-5, 0, 0)}
make_action("ShakeDrink", [(1, SH), (4, merge(SH, {"upper_arm.R": (-80, 0, 30), "upper_arm.L": (-80, 0, -30), "loc": (0, 0, 0.01)})),
                           (7, SH), (10, merge(SH, {"upper_arm.R": (-80, 0, 30), "upper_arm.L": (-80, 0, -30), "loc": (0, 0, 0.01)})),
                           (13, SH)], props="Prop_Shaker")
CL = {"spine": (30, 0, 0), "chest": (10, 0, 0), "upper_arm.R": (-70, 0, 0), "forearm.R": (-20, 0, 0), "head": (10, 0, 0),
      "thigh.L": (-10, 0, 0), "shin.L": (15, 0, 0), "upper_arm.L": (-30, 0, 0)}
make_action("CleanTable", [(1, CL), (12, merge(CL, {"upper_arm.R": (0, 0, -30)})), (24, merge(CL, {"upper_arm.R": (-10, 0, 0)})),
                           (36, merge(CL, {"upper_arm.R": (0, 0, 30)})), (49, CL)], props="Prop_Rag")
WV = {"upper_arm.R": (0, -20, -150), "forearm.R": (0, 0, 0), "head": (0, 0, -5)}
make_action("Wave", [(1, STAND), (8, WV), (14, merge(WV, {"forearm.R": (0, 0, 30)})), (20, merge(WV, {"forearm.R": (0, 0, -20)})),
                     (26, merge(WV, {"forearm.R": (0, 0, 30)})), (32, WV), (40, STAND)], side_arms=True)
AN = {"upper_arm.L": (10, 0, 35), "forearm.L": (-90, 0, -60), "upper_arm.R": (10, 0, -35), "forearm.R": (-90, 0, 60),
      "spine": (5, 0, 0), "head": (8, 0, 0)}
make_action("Angry", [(1, AN), (8, merge(AN, {"head": (8, 0, 15)})), (16, merge(AN, {"head": (8, 0, -15)})),
                      (22, merge(AN, {"upper_arm.R": (-80, 0, -10), "forearm.R": (-30, 0, 0), "head": (0, 0, 0)})),
                      (28, merge(AN, {"upper_arm.R": (-60, 0, -10), "forearm.R": (-30, 0, 0)})), (37, AN)])
SL = merge(SIT, {"head": (35, 0, 6), "spine": (18, 0, 0), "upper_arm.L": (-15, 0, 0), "upper_arm.R": (-15, 0, 0)})
make_action("Sleepy", [(1, SIT), (40, SL), (60, merge(SL, {"head": (42, 0, 8)})), (66, merge(SIT, {"head": (-6, 0, 0)})), (97, SIT)])
make_action("Ride", [(1, RIDE), (13, merge(RIDE, {"head": (0, 0, 4), "loc": (0, 0, -0.006)})), (25, RIDE)])
GT = merge(SIT, {"upper_arm.L": (-50, 0, -40), "forearm.L": (-80, 0, -50), "upper_arm.R": (-20, 0, 20), "forearm.R": (-60, 0, 40),
                 "head": (14, 0, 10)})
make_action("PlayGuitar", [(1, GT), (7, merge(GT, {"forearm.R": (-45, 0, 40)})), (13, GT), (19, merge(GT, {"forearm.R": (-45, 0, 40), "head": (18, 0, 6)})),
                           (25, GT)], props="Prop_Guitar")
# SitAngry (complaining while seated)
make_action("SitAngry", [(1, merge(SIT, {"upper_arm.R": (-40, 0, 0), "forearm.R": (-60, 0, 0)})),
                         (10, merge(SIT, {"upper_arm.R": (-70, 0, 0), "forearm.R": (-20, 0, 0), "head": (5, 0, 12)})),
                         (20, merge(SIT, {"upper_arm.R": (-40, 0, 0), "forearm.R": (-60, 0, 0), "head": (5, 0, -12)})),
                         (31, merge(SIT, {"upper_arm.R": (-40, 0, 0), "forearm.R": (-60, 0, 0)}))])

# --- rain gear / waiter (v0.5)
UMB_ARM = {"upper_arm.R": (-30, 0, 0), "forearm.R": (-70, 0, 0), "hand.R": (0, 0, 0)}
CARRY_ARM = {"upper_arm.L": (-20, 0, 0), "forearm.L": (-70, 0, 0), "hand.L": (20, 0, 0)}


def with_arm(p, arm_):
    q = dict(p)
    q.update(arm_)
    return q


make_action("WalkUmbrella", [(1 + i * 3, with_arm(merge(walk_pose(i / 8), {"chest": (0, 0, 0)}), UMB_ARM)) for i in range(9)],
            props="Prop_Umbrella")
make_action("StandUmbrella", [(1, with_arm(STAND, UMB_ARM)), (25, with_arm(merge(STAND, {"head": (-3, 0, 6), "loc": (0, 0, -0.005)}), UMB_ARM)),
                              (49, with_arm(STAND, UMB_ARM))], props="Prop_Umbrella")
make_action("CarryTray", [(1 + i * 3, with_arm(walk_pose(i / 8), CARRY_ARM)) for i in range(9)], props="Prop_Tray")
make_action("HoldTray", [(1, with_arm(STAND, CARRY_ARM)),
                         (16, with_arm(merge(STAND, {"spine": (12, 0, 0), "head": (8, 0, 0), "upper_arm.R": (-35, 0, 0), "forearm.R": (-40, 0, 0)}), CARRY_ARM)),
                         (32, with_arm(merge(STAND, {"spine": (12, 0, 0), "head": (8, 0, 0), "upper_arm.R": (-35, 0, 0), "forearm.R": (-40, 0, 0)}), CARRY_ARM)),
                         (49, with_arm(STAND, CARRY_ARM))], props="Prop_Tray")

# reset to rest & assign idle for export
arm.animation_data.action = bpy.data.actions["Idle"]
for pb in arm.pose.bones:
    pb.rotation_quaternion = (1, 0, 0, 0)
    pb.location = (0, 0, 0)
bpy.context.scene.frame_set(1)

print("[actions]", [a.name for a in ACTIONS])
os.makedirs(os.path.join(ROOT, "blender", "characters"), exist_ok=True)
bpy.ops.wm.save_as_mainfile(filepath=os.path.join(ROOT, "blender", "characters", "pbm_characters.blend"))
export_glb(os.path.join(EXPORT_DIR, "characters.glb"), collections=["PBM_Characters"], animations=True, draco=True)

# ----------------------------------------------------------------------------- preview render
if "--render" in sys.argv:
    import random
    sc = bpy.context.scene
    cam_data = bpy.data.cameras.new("CAM_Char")
    cam = bpy.data.objects.new("CAM_Char", cam_data)
    sc.collection.objects.link(cam)
    cam.location = (0.9, -2.4, 0.85)
    cam.rotation_euler = (R(86), 0, R(21))
    sc.camera = cam
    ld = bpy.data.lights.new("Key", "SUN")
    ld.energy = 3
    lo = bpy.data.objects.new("Key", ld)
    lo.rotation_euler = (R(50), 0, R(30))
    sc.collection.objects.link(lo)
    sc.render.engine = "BLENDER_EEVEE"
    sc.render.resolution_x = 640
    sc.render.resolution_y = 640
    w = bpy.data.worlds.new("W")
    w.use_nodes = True
    w.node_tree.nodes["Background"].inputs[0].default_value = hex2lin("#19243A")
    sc.world = w
    fill = bpy.data.objects.new("Fill", bpy.data.lights.new("Fill", "SUN"))
    fill.data.energy = 1.2
    fill.rotation_euler = (R(70), 0, R(-50))
    sc.collection.objects.link(fill)
    cam.location = (0.35, -2.2, 0.72)
    cam.rotation_euler = (R(88), 0, R(9))
    def tint(key, hexc):
        bsdf = MS[key].node_tree.nodes.get("Principled BSDF")
        if bsdf:
            bsdf.inputs["Base Color"].default_value = hex2lin(hexc)
    common = {"Torso_Tee_Up", "Torso_Tee_Low", "Arm_Up_L", "Arm_Up_R", "Arm_Low_Skin_L", "Arm_Low_Skin_R", "Mouth_Happy",
              "Brow_Neutral1", "Brow_Neutral-1"}
    looks = [("long", common | {"Hair_Short", "Acc_ApronUp", "Acc_ApronLow", "Acc_ApronPocket"}, "#2b2b2b", "#3a2a22", "#c98c5a"),
             ("girl", common | {"Hair_Long"}, "#f2a7b8", "#5a3a2a", "#3c5a8a"),
             ("nam", common | {"Hair_Spiky"}, "#5fc9a8", "#e8c35a", "#2a3140"),
             ("an", common | {"Hair_Bun"}, "#ffd36b", "#2a1c16", "#6a4a8a")]
    arm.animation_data.action = bpy.data.actions["Idle"]
    sc.frame_set(10)
    for look, keep, shirt, hair, acc in looks:
        tint("shirt", shirt); tint("hair", hair); tint("acc", acc)
        for o in C.objects:
            if o.type == "MESH":
                n = o.name
                variant = n.startswith(("Hair_", "Hat_", "Acc_", "Prop_", "Torso_", "Arm_", "Mouth_", "Brow_"))
                o.hide_render = variant and n not in keep
        sc.render.filepath = os.path.join(ROOT, "docs", "screenshots", f"blender_character_{look}.png")
        bpy.ops.render.render(write_still=True)
    # rain gear + waiter previews (posed)
    gear = [("umbrella", "WalkUmbrella", 7, common | {"Hair_Long", "Prop_Umbrella", "Prop_UmbrellaFrame"}, "#f2a7b8", "#5a3a2a", "#e8c35a"),
            ("poncho", "Walk", 7, common | {"Hair_Short", "Acc_Raincoat", "Acc_RainHood"}, "#3c5a8a", "#2a1c16", "#6a4a8a"),
            ("waiter", "HoldTray", 20, common | {"Hair_Short", "Acc_ApronUp", "Acc_ApronLow", "Acc_ApronPocket", "Prop_Tray", "Prop_TrayCups"},
             "#f2f2f2", "#2a1c16", "#2b2b2b")]
    rain_rgba = hex2lin("#5ab0ff")
    MS["rain"].node_tree.nodes["Principled BSDF"].inputs["Base Color"].default_value = rain_rgba
    cam.location = (0.55, -3.0, 0.95)
    cam.rotation_euler = (R(84), 0, R(10))
    for look, action, frame, keep, shirt, hair, acc in gear:
        arm.animation_data.action = bpy.data.actions[action]
        sc.frame_set(frame)
        tint("shirt", shirt); tint("hair", hair); tint("acc", acc)
        for o in C.objects:
            if o.type == "MESH":
                n = o.name
                variant = n.startswith(("Hair_", "Hat_", "Acc_", "Prop_", "Torso_", "Arm_", "Mouth_", "Brow_"))
                o.hide_render = variant and n not in keep
        sc.render.filepath = os.path.join(ROOT, "docs", "screenshots", f"blender_character_{look}.png")
        bpy.ops.render.render(write_still=True)
    # v0.8 dance pack: two key poses of every dance (stitched into a contact sheet by scripts/dance-sheet)
    tint("shirt", "#5fc9a8"); tint("hair", "#e8c35a"); tint("acc", "#2a3140")
    for o in C.objects:
        if o.type == "MESH":
            n = o.name
            variant = n.startswith(("Hair_", "Hat_", "Acc_", "Prop_", "Torso_", "Arm_", "Mouth_", "Brow_"))
            o.hide_render = variant and n not in (common | {"Hair_Spiky"})
    sc.render.resolution_x = 320
    sc.render.resolution_y = 400
    cam.location = (0.0, -3.1, 0.78)
    cam.rotation_euler = (R(86), 0, 0)
    dance_dir = os.path.join(ROOT, "docs", "screenshots", "dances")
    os.makedirs(dance_dir, exist_ok=True)
    for name in ["Dance", "DanceB", "DanceSway", "DanceTwist", "DancePoint", "DanceRobot", "DanceClap", "DanceRun", "Cheer", "Wave"]:
        arm.animation_data.action = bpy.data.actions[name]
        for fr in (1, 7, 13):
            sc.frame_set(fr)
            sc.render.filepath = os.path.join(dance_dir, f"{name}_{fr:02d}.png")
            bpy.ops.render.render(write_still=True)
