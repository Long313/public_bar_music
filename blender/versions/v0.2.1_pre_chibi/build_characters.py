"""
PUBLIC BAR MUSIC - Character builder.
One shared stylised rig ("PBM_Rig") with rigid low-poly body parts parented to bones,
every hair/outfit/accessory variant included as a named node (toggled + recoloured at runtime),
and all animation clips authored as Blender Actions.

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
    "eye": mat("CH_Eye", "#111111", 0.3),
    "white": mat("CH_White", "#ffffff", 0.3),
    "mouth": mat("CH_Mouth", "#5a2020", 0.6),
    "blush": mat("CH_Blush", "#f08a8a", 0.9),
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
BONES = {
    "root": ((0, 0, 0), (0, 0, 0.12), None),
    "hips": ((0, 0, 0.62), (0, 0, 0.72), "root"),
    "spine": ((0, 0, 0.72), (0, 0, 0.92), "hips"),
    "chest": ((0, 0, 0.92), (0, 0, 1.1), "spine"),
    "neck": ((0, 0, 1.1), (0, 0, 1.17), "chest"),
    "head": ((0, 0, 1.17), (0, 0, 1.55), "neck"),
}
for s, sx in (("L", 1), ("R", -1)):
    BONES.update({
        f"upper_arm.{s}": ((0.19 * sx, 0, 1.06), (0.22 * sx, 0, 0.85), "chest"),
        f"forearm.{s}": ((0.22 * sx, 0, 0.85), (0.235 * sx, 0, 0.66), f"upper_arm.{s}"),
        f"hand.{s}": ((0.235 * sx, 0, 0.66), (0.235 * sx, 0, 0.58), f"forearm.{s}"),
        f"thigh.{s}": ((0.09 * sx, 0, 0.6), (0.09 * sx, 0, 0.34), "hips"),
        f"shin.{s}": ((0.09 * sx, 0, 0.34), (0.09 * sx, 0, 0.08), f"thigh.{s}"),
        f"foot.{s}": ((0.09 * sx, 0, 0.08), (0.09 * sx, -0.12, 0.03), f"shin.{s}"),
    })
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


# head & face (v0.2: rounded skull + chin, features placed on the curved surface) -----------
HC = (0.0, 0.0, 1.345)           # head centre
HR = (0.168, 0.155, 0.172)       # head radii
CC = (0.0, -0.035, 1.268)        # chin centre
CR = (0.118, 0.112, 0.092)


def _ell_y(x, z, c, r):
    k = 1 - ((x - c[0]) / r[0]) ** 2 - ((z - c[2]) / r[2]) ** 2
    return c[1] - r[1] * math.sqrt(k) if k > 0 else 1.0


def face_y(x, z):
    """Front surface (most negative y) of the head at (x, z)."""
    return min(_ell_y(x, z, HC, HR), _ell_y(x, z, CC, CR))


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
    ob = bpy.data.objects.new(name, me)
    C.objects.link(ob)
    return attach(ob, bone)


join_parts("Head", [ell("hd_Skull", HC, HR, MS["skin"]), ell("hd_Chin", CC, CR, MS["skin"], uv=(14, 8)),
                    sphere("hd_Nose", 0.022, (0, face_y(0, 1.318) + 0.008, 1.318), MS["skin"], C, uv=(8, 6), smooth=True,
                           scale=(1, 0.9, 1.1))], "head")
for sx in (1, -1):
    P(sphere, f"Ear{sx}", 0.04, (0.163 * sx, 0.012, 1.335), MS["skin"], C, uv=(8, 6), smooth=True, scale=(0.45, 0.9, 1.2), bone="head")
    ex, ez = 0.062 * sx, 1.348
    ey = face_y(ex, ez)
    P(sphere, f"Eye{sx}", 0.028, (ex, ey + 0.004, ez), MS["eye"], C, uv=(10, 6), smooth=True, scale=(0.8, 0.35, 1.15), bone="head")
    P(sphere, f"EyeHi{sx}", 0.008, (ex + 0.008 * sx, ey - 0.006, ez + 0.012), MS["white"], C, sub=1, bone="head")
    bx_, bz_ = 0.088 * sx, 1.3
    P(cyl, f"Blush{sx}", 0.022, 0.004, (bx_, face_y(bx_, bz_) + 0.002, bz_), MS["blush"], C, verts=10,
      rot=(R(90), 0, R(24 * sx)), bone="head")
# eyebrows (expressions)
for sx in (1, -1):
    bx_, bz_ = 0.064 * sx, 1.402
    by_ = face_y(bx_, bz_) - 0.003
    P(box, f"Brow_Neutral{sx}", (0.058, 0.012, 0.014), (bx_, by_, bz_), MS["hair"], C, bevel=0.005, bone="head")
    P(box, f"Brow_Angry{sx}", (0.058, 0.012, 0.016), (bx_ - 0.002 * sx, by_, bz_ - 0.01), MS["hair"], C, bevel=0.005,
      rot=(0, R(-22 * sx), 0), bone="head")
    P(box, f"Brow_Sad{sx}", (0.058, 0.012, 0.014), (bx_ + 0.004 * sx, by_, bz_), MS["hair"], C, bevel=0.005,
      rot=(0, R(18 * sx), 0), bone="head")
# mouths (expressions)
MY = face_y(0, 1.262) - 0.002
P(box, "Mouth_Neutral", (0.05, 0.01, 0.01), (0, MY, 1.262), MS["mouth"], C, bevel=0.004, bone="head")
P(torus, "Mouth_Happy", 0.03, 0.007, (0, MY, 1.276), MS["mouth"], C, seg=10, rseg=4, rot=(R(90), R(200), 0), arc=0.42, bone="head")
P(torus, "Mouth_Sad", 0.028, 0.007, (0, MY, 1.246), MS["mouth"], C, seg=10, rseg=4, rot=(R(90), R(20), 0), arc=0.42, bone="head")
P(sphere, "Mouth_Open", 0.028, (0, MY + 0.004, 1.262), MS["mouth"], C, sub=1, scale=(1.0, 0.3, 0.8), bone="head")


# hair variants: a shell hugging the skull, cut by a tilted plane (fringe line in front, nape at the back) -------
def hair_shell(prefix, front_z=1.425, tilt=0.55, grow=1.0, keep_below=None, keep_back_of=None):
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


# short (Long, Huy): side-swept fringe
p = [hair_shell("hs"), lock("hs_Fringe", (0.03, -0.15, 1.445), (0.24, 0.05, 0.06), rot=(R(-12), R(-8), R(-6)))]
join_parts("Hair_Short", p, "head")
# spiky (Nam)
p = [hair_shell("hk", front_z=1.44)]
for i in range(10):
    a = i / 10 * math.pi * 2
    p.append(cyl(f"hk_Spike{i}", 0.048, 0.15, (math.cos(a) * 0.1, math.sin(a) * 0.09 - 0.01, 1.53), MS["hair"], C, verts=5, r2=0.0,
                 rot=(R(math.sin(a) * -32), R(math.cos(a) * 32), 0)))
p.append(cyl("hk_SpikeC", 0.06, 0.17, (0, -0.02, 1.57), MS["hair"], C, verts=5, r2=0.0, rot=(R(-12), 0, 0)))
join_parts("Hair_Spiky", p, "head")
# long (Linh, Thao): shell + curtain of hair at the back + face-framing locks
p = [hair_shell("hl", front_z=1.43, tilt=0.95),
     lock("hl_Back", (0, 0.11, 1.17), (0.33, 0.1, 0.42)),
     lock("hl_LockL", (0.15, -0.05, 1.25), (0.06, 0.08, 0.3), rot=(0, R(-6), 0)),
     lock("hl_LockR", (-0.15, -0.05, 1.25), (0.06, 0.08, 0.3), rot=(0, R(6), 0)),
     lock("hl_Fringe", (0, -0.15, 1.45), (0.27, 0.05, 0.07), rot=(R(-12), 0, 0))]
join_parts("Hair_Long", p, "head")
# bun (An)
p = [hair_shell("hb", tilt=0.75), sphere("hb_Bun", 0.085, (0, 0.11, 1.57), MS["hair"], C, uv=(12, 8), smooth=True),
     lock("hb_Fringe", (-0.03, -0.15, 1.445), (0.22, 0.045, 0.06), rot=(R(-12), R(8), 0))]
join_parts("Hair_Bun", p, "head")
# messy (Minh)
p = [hair_shell("hm", grow=1.04)]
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
p = [hair_shell("ho", front_z=1.33, tilt=0.4, keep_below=1.43, keep_back_of=-0.06)]
join_parts("Hair_Old", p, "head")
P(box, "Acc_Mustache", (0.1, 0.02, 0.022), (0, face_y(0, 1.288) - 0.006, 1.288), MS["hair"], C, bevel=0.009, bone="head")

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
p = []
for sx in (1, -1):
    gy = face_y(0.062 * sx, 1.35) - 0.018
    p.append(torus(f"gl_Ring{sx}", 0.04, 0.006, (0.064 * sx, gy, 1.35), MS["black"], C, seg=12, rseg=4, rot=(R(90), 0, 0)))
p.append(box("gl_Bridge", (0.05, 0.01, 0.01), (0, face_y(0, 1.36) - 0.02, 1.36), MS["black"], C, bevel=0))
for sx in (1, -1):
    p.append(box(f"gl_Arm{sx}", (0.01, 0.17, 0.01), (0.105 * sx, -0.06, 1.355), MS["black"], C, bevel=0))
join_parts("Acc_Glasses", p, "head")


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
    P(box, f"ShoeSole_{s}", (0.105, 0.205, 0.02), (0.09 * sx, -0.045, 0.01), MS["white"], C, bevel=0.008, bone=f"foot.{s}")

# body accessories ------------------------------------------------------------------
P(box, "Acc_ApronUp", (0.28, 0.02, 0.2), (0, -0.122, 0.97), MS["acc"], C, bevel=0.01, bone="chest")
P(box, "Acc_ApronLow", (0.32, 0.02, 0.36), (0, -0.12, 0.6), MS["acc"], C, bevel=0.01, bone="hips")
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
SIT = {"loc": (0, 0, -0.28), "thigh.L": (-88, 0, -4), "thigh.R": (-88, 0, 4), "shin.L": (92, 0, 0), "shin.R": (92, 0, 0),
       "spine": (6, 0, 0), "upper_arm.L": (-25, 6, 0), "upper_arm.R": (-25, -6, 0), "forearm.L": (-35, 0, 0),
       "forearm.R": (-35, 0, 0), "foot.L": (-4, 0, 0), "foot.R": (-4, 0, 0)}
RIDE = merge(SIT, {"thigh.L": (12, 0, -10), "thigh.R": (12, 0, 10), "upper_arm.L": (-30, 0, 0), "upper_arm.R": (-30, 0, 0),
                   "forearm.L": (-20, 0, 0), "forearm.R": (-20, 0, 0), "spine": (6, 0, 0)})
DJ_ARMS = {"upper_arm.L": (-45, 10, 0), "upper_arm.R": (-45, -10, 0), "forearm.L": (-55, 0, -25), "forearm.R": (-55, 0, 25),
           "spine": (7, 0, 0), "neck": (2, 0, 0)}

ACTIONS = []


def make_action(name, keys, loop=True, props=None):
    """keys: list of (frame, pose_dict). Every bone is keyed on every key so clips blend cleanly."""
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
make_action("Idle", [(1, STAND), (25, merge(STAND, {"chest": (2, 0, 0), "loc": (0, 0, -0.008), "head": (-2, 3, 0),
                                                   "upper_arm.L": (0, 2, 0), "upper_arm.R": (0, -2, 0)})), (49, STAND)])
# Walk (24f, 0.9 m/s)
def walk_pose(t):
    a = math.sin(t * 2 * math.pi)
    b = math.cos(t * 2 * math.pi)
    swingL = max(0, -b) * 40 if True else 0
    return {
        "thigh.L": (-26 * a, 0, 0), "thigh.R": (26 * a, 0, 0),
        "shin.L": (max(0, math.sin(t * 2 * math.pi + math.pi * 0.5)) * 45 + 5, 0, 0),
        "shin.R": (max(0, math.sin(t * 2 * math.pi - math.pi * 0.5)) * 45 + 5, 0, 0),
        "foot.L": (8 * a, 0, 0), "foot.R": (-8 * a, 0, 0),
        "upper_arm.L": (20 * a, 4, 0), "upper_arm.R": (-20 * a, -4, 0),
        "forearm.L": (-15, 0, 0), "forearm.R": (-15, 0, 0),
        "spine": (4, 0, 3 * a), "chest": (0, 0, -6 * a), "head": (-2, 0, 3 * a),
        "loc": (0, 0, 0.025 * abs(b) - 0.01),
    }
make_action("Walk", [(1 + i * 3, walk_pose(i / 8)) for i in range(9)])
# Leave: walk + looking back over the shoulder and waving
def leave_pose(t):
    p = walk_pose(t)
    p.update({"head": (0, 0, 35), "chest": (0, 0, 10), "upper_arm.R": (-30, -10, -150), "forearm.R": (0, 0, 20 * math.sin(t * 4 * math.pi))})
    return p
make_action("Leave", [(1 + i * 3, leave_pose(i / 8)) for i in range(9)])
# SitDown / StandUp (24f, one-shot)
HALF = merge({"loc": (0, -0.05, -0.16), "thigh.L": (-55, 0, -2), "thigh.R": (-55, 0, 2), "shin.L": (60, 0, 0), "shin.R": (60, 0, 0),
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
L2 = merge(SIT, {"head": (-14, 0, 0), "chest": (-2, 0, 0), "loc": (0, 0, 0.015)})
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
D1 = {"loc": (0.03, 0, -0.05), "thigh.L": (-15, 0, 0), "shin.L": (30, 0, 0), "thigh.R": (-15, 0, 0), "shin.R": (30, 0, 0),
      "upper_arm.L": (-40, 0, 60), "upper_arm.R": (-60, 0, -40), "forearm.L": (-60, 0, 0), "forearm.R": (-50, 0, 0),
      "head": (10, 0, 8), "chest": (0, 6, 8)}
D2 = {"loc": (-0.03, 0, 0.0), "upper_arm.L": (-60, 0, 40), "upper_arm.R": (-40, 0, -60), "forearm.L": (-50, 0, 0),
      "forearm.R": (-60, 0, 0), "head": (-5, 0, -8), "chest": (0, -6, -8)}
make_action("Dance", [(1, D1), (7, D2), (13, merge(D1, {"loc": (-0.06, 0, 0)})), (19, D2), (25, D1)])
# DJMix (stand, 24f)
make_action("DJMix", [(1, merge(DJ_ARMS, {"head": (2, 0, 0)})),
                      (7, merge(DJ_ARMS, {"head": (9, 0, 0), "forearm.R": (-60, 0, 45), "loc": (0, 0, -0.02)})),
                      (13, merge(DJ_ARMS, {"head": (2, 0, 0)})),
                      (19, merge(DJ_ARMS, {"head": (9, 0, 0), "forearm.R": (-60, 0, 5), "loc": (0, 0, -0.02)})),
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
                     (26, merge(WV, {"forearm.R": (0, 0, 30)})), (32, WV), (40, STAND)])
AN = {"upper_arm.L": (10, 0, 35), "forearm.L": (-90, 0, -60), "upper_arm.R": (10, 0, -35), "forearm.R": (-90, 0, 60),
      "spine": (5, 0, 0), "head": (8, 0, 0)}
make_action("Angry", [(1, AN), (8, merge(AN, {"head": (8, 0, 15)})), (16, merge(AN, {"head": (8, 0, -15)})),
                      (22, merge(AN, {"upper_arm.R": (-80, 0, -10), "forearm.R": (-30, 0, 0), "head": (0, 0, 0)})),
                      (28, merge(AN, {"upper_arm.R": (-60, 0, -10), "forearm.R": (-30, 0, 0)})), (37, AN)])
SL = merge(SIT, {"head": (35, 0, 6), "spine": (18, 0, 0), "upper_arm.L": (-15, 0, 0), "upper_arm.R": (-15, 0, 0)})
make_action("Sleepy", [(1, SIT), (40, SL), (60, merge(SL, {"head": (42, 0, 8)})), (66, merge(SIT, {"head": (-6, 0, 0)})), (97, SIT)])
make_action("Ride", [(1, RIDE), (13, merge(RIDE, {"head": (0, 0, 4), "loc": (0, 0, -0.282)})), (25, RIDE)])
GT = merge(SIT, {"upper_arm.L": (-50, 0, -40), "forearm.L": (-80, 0, -50), "upper_arm.R": (-20, 0, 20), "forearm.R": (-60, 0, 40),
                 "head": (14, 0, 10)})
make_action("PlayGuitar", [(1, GT), (7, merge(GT, {"forearm.R": (-45, 0, 40)})), (13, GT), (19, merge(GT, {"forearm.R": (-45, 0, 40), "head": (18, 0, 6)})),
                           (25, GT)], props="Prop_Guitar")
# SitAngry (complaining while seated)
make_action("SitAngry", [(1, merge(SIT, {"upper_arm.R": (-40, 0, 0), "forearm.R": (-60, 0, 0)})),
                         (10, merge(SIT, {"upper_arm.R": (-70, 0, 0), "forearm.R": (-20, 0, 0), "head": (5, 0, 12)})),
                         (20, merge(SIT, {"upper_arm.R": (-40, 0, 0), "forearm.R": (-60, 0, 0), "head": (5, 0, -12)})),
                         (31, merge(SIT, {"upper_arm.R": (-40, 0, 0), "forearm.R": (-60, 0, 0)}))])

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
    cam.location = (1.3, -3.2, 1.2)
    cam.rotation_euler = (R(85), 0, R(22))
    sc.camera = cam
    ld = bpy.data.lights.new("Key", "SUN")
    ld.energy = 3
    lo = bpy.data.objects.new("Key", ld)
    lo.rotation_euler = (R(50), 0, R(30))
    sc.collection.objects.link(lo)
    # hide most variants for a clean preview
    keep = {"Hair_Short", "Torso_Tee_Up", "Torso_Tee_Low", "Arm_Up_L", "Arm_Up_R", "Arm_Low_Skin_L", "Arm_Low_Skin_R",
            "Acc_ApronUp", "Acc_ApronLow", "Acc_HeadphonesNeck", "Mouth_Happy", "Brow_Neutral1", "Brow_Neutral-1"}
    for o in C.objects:
        if o.type == "MESH":
            n = o.name
            variant = n.startswith(("Hair_", "Hat_", "Acc_", "Prop_", "Torso_", "Arm_", "Mouth_", "Brow_"))
            o.hide_render = variant and n not in keep
    arm.animation_data.action = bpy.data.actions[sys.argv[-1] if sys.argv[-1] in bpy.data.actions else "Idle"]
    sc.frame_set(10)
    sc.render.engine = "BLENDER_EEVEE"
    sc.render.resolution_x = 640
    sc.render.resolution_y = 640
    sc.render.filepath = os.path.join(ROOT, "docs", "screenshots", "blender_character.png")
    w = bpy.data.worlds.new("W")
    w.use_nodes = True
    w.node_tree.nodes["Background"].inputs[0].default_value = hex2lin("#19243A")
    sc.world = w
    bpy.ops.render.render(write_still=True)
