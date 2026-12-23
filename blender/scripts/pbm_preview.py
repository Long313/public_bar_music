"""
Preview renders for the art-direction loop (render -> look -> critique -> fix -> re-render).
Lights approximate the web runtime (warm interior, neon green spill, orange sodium lamp, cold moon fill).
Bloom is applied as a numpy post-process (version-independent, no compositor API).
Outputs: docs/artpass/<round>_<view>.png
"""
import bpy
import math
import os
import numpy as np
from mathutils import Vector
from pbm_helpers import ROOT, hex2lin

R = math.radians
OUT = os.path.join(ROOT, "docs", "artpass")


def _light(name, kind, loc, color, energy, size=0.1, rot=(0, 0, 0), spot=None):
    ld = bpy.data.lights.new(name, kind)
    ld.energy = energy
    ld.color = hex2lin(color)[:3]
    if kind in ("POINT", "SPOT"):
        ld.shadow_soft_size = size
    if kind == "AREA":
        ld.size = size[0]
        ld.shape = "RECTANGLE"
        ld.size_y = size[1]
    if kind == "SUN":
        ld.angle = R(8)
    if spot:
        ld.spot_size = spot
        ld.spot_blend = 0.6
    ob = bpy.data.objects.new(name, ld)
    ob.location = loc
    ob.rotation_euler = rot
    bpy.context.scene.collection.objects.link(ob)
    return ob


def setup_lights():
    _light("P_Interior1", "POINT", (-0.6, 2.6, 3.0), "#ffb45a", 380, 0.3)
    _light("P_Interior2", "POINT", (1.6, 2.6, 3.0), "#ffb45a", 300, 0.3)
    _light("P_Interior3", "POINT", (3.0, 3.4, 2.6), "#ffb45a", 220, 0.3)
    _light("P_RepairTube", "POINT", (-6.2, 0.9, 2.6), "#d8f6ff", 160, 0.4)
    _light("P_GroceryBulb", "POINT", (6.0, 1.0, 2.4), "#ffbf5a", 160, 0.3)
    _light("P_Sconce", "POINT", (0.35, -0.2, 6.9), "#ffbf5a", 60, 0.1)
    _light("P_BackRoom", "POINT", (0.5, 6.6, 2.4), "#ffb860", 60, 0.1)
    _light("A_NeonSign", "AREA", (0.6, -1.7, 3.35), "#a8ff60", 260, size=(5.5, 0.4), rot=(R(25), 0, 0))
    _light("S_StreetLamp", "SPOT", (7.6, -5.5, 6.2), "#ff9a3c", 2600, 0.2, rot=(0, 0, 0), spot=R(95))
    _light("P_Strings", "POINT", (0, -2.2, 2.6), "#ffc857", 80, 0.6)
    _light("P_Purple", "POINT", (-7, -7, 4.5), "#6a52ff", 500, 1.0)
    _light("P_BlueR", "POINT", (9, -8, 3), "#3a6bff", 300, 1.0)
    _light("P_Altar", "POINT", (-3.05, 0.3, 0.6), "#ff3020", 12, 0.05)
    _light("P_Cart", "POINT", (-10.9, -1.9, 1.4), "#ffe0a0", 60, 0.2)
    _light("P_Upstairs", "POINT", (-1.9, 1.2, 6.6), "#ffb860", 80, 0.3)
    _light("Sun_Moon", "SUN", (0, 0, 20), "#8fa4ff", 0.35, rot=(R(55), 0, R(-30)))


def cam_ortho(name, target, height, aspect=16 / 9, pitch=10, dist=42):
    cd = bpy.data.cameras.new(name)
    cd.type = "ORTHO"
    cd.ortho_scale = height * aspect
    cd.clip_end = 200
    ob = bpy.data.objects.new(name, cd)
    tx, ty, tz = target
    p = R(pitch)
    ob.location = (tx, ty - dist * math.cos(p), tz + dist * math.sin(p))
    ob.rotation_euler = (R(90) - p, 0, 0)
    bpy.context.scene.collection.objects.link(ob)
    return ob


def cam_persp(name, loc, look, lens=30):
    cd = bpy.data.cameras.new(name)
    cd.lens = lens
    cd.clip_end = 200
    ob = bpy.data.objects.new(name, cd)
    ob.location = loc
    d = Vector(look) - Vector(loc)
    ob.rotation_euler = d.to_track_quat("-Z", "Y").to_euler()
    bpy.context.scene.collection.objects.link(ob)
    return ob


def bloom(path, strength=0.9, thresh=0.72):
    img = bpy.data.images.load(path, check_existing=False)
    w, h = img.size
    px = np.array(img.pixels[:], dtype=np.float32).reshape(h, w, 4)[..., :3]
    lum = px.max(-1)
    bright = px * np.clip((lum - thresh) / (1 - thresh), 0, 1)[..., None]
    acc = np.zeros_like(px)
    cur = bright
    for lvl in range(5):
        # downsample x2, blur, upsample back
        hh, ww = cur.shape[0] // 2, cur.shape[1] // 2
        cur = cur[: hh * 2, : ww * 2].reshape(hh, 2, ww, 2, 3).mean((1, 3))
        for _ in range(2):
            cur = (cur + np.roll(cur, 1, 0) + np.roll(cur, -1, 0) + np.roll(cur, 1, 1) + np.roll(cur, -1, 1)) / 5
        up = np.repeat(np.repeat(cur, 2 ** (lvl + 1), 0), 2 ** (lvl + 1), 1)[:h, :w]
        pad = np.zeros_like(px)
        pad[: up.shape[0], : up.shape[1]] = up
        acc += pad * (0.6 ** lvl)
    out = 1 - (1 - px) * (1 - np.clip(acc * strength, 0, 1))  # screen blend
    rgba = np.concatenate([out, np.ones((h, w, 1), np.float32)], -1)
    img.pixels.foreach_set(rgba.ravel())
    img.filepath_raw = path
    img.file_format = "PNG"
    img.save()


def prepare_scene(wet=True):
    """Match the runtime defaults: upgrades hidden, rain-wet asphalt, light-spill decals at runtime strength."""
    for ob in bpy.data.objects:
        if ob.name.startswith("UPGRADE_"):
            for ch in ob.children_recursive:
                ch.hide_render = True
    for m in bpy.data.materials:
        nt = m.node_tree
        if not nt:
            continue
        b = nt.nodes.get("Principled BSDF")
        if m.name.startswith("GLOW_") and b:
            b.inputs["Emission Strength"].default_value = 0.55
        if wet and m.name in ("Asphalt", "Sidewalk") and b:
            link = next((l for l in nt.links if l.to_socket == b.inputs["Roughness"]), None)
            if link:
                mul = nt.nodes.new("ShaderNodeMath")
                mul.operation = "MULTIPLY"
                mul.inputs[1].default_value = 0.32 if m.name == "Asphalt" else 0.55
                src = link.from_socket
                nt.links.remove(link)
                nt.links.new(src, mul.inputs[0])
                nt.links.new(mul.outputs[0], b.inputs["Roughness"])


def render_previews(round_name="r1", views=None):
    os.makedirs(OUT, exist_ok=True)
    sc = bpy.context.scene
    sc.render.engine = "BLENDER_EEVEE"
    ee = sc.eevee
    for attr, val in (("use_raytracing", True), ("taa_render_samples", 24), ("use_shadows", True),
                      ("shadow_ray_count", 2), ("use_fast_gi", True)):
        try:
            setattr(ee, attr, val)
        except Exception:
            pass
    try:
        ee.ray_tracing_options.resolution_scale = "2"
    except Exception:
        pass
    for vt in ("AgX", "Filmic", "Standard"):
        try:
            sc.view_settings.view_transform = vt
            break
        except Exception:
            continue
    try:
        sc.view_settings.look = "AgX - Punchy" if sc.view_settings.view_transform == "AgX" else "None"
    except Exception:
        pass
    sc.view_settings.exposure = 0.6
    prepare_scene()
    setup_lights()
    all_views = {
        # matches the in-game overview framing (three target (0, 2.4, 0.5) -> blender (0, -0.5, 2.4), 11.5 m tall)
        "poster": (cam_ortho("CAM_Poster", (0, -0.5, 3.0), 12.6), (1600, 900)),
        "facade": (cam_ortho("CAM_Facade", (0, -0.5, 2.6), 6.2), (1280, 720)),
        "upper": (cam_ortho("CAM_Upper", (0, -0.5, 6.4), 4.6), (1280, 720)),
        "interior": (cam_persp("CAM_Interior", (0.4, -3.2, 1.7), (0.2, 4.0, 1.5), lens=26), (1280, 720)),
        "street": (cam_persp("CAM_Street", (-4.2, -6.2, 1.6), (-8.5, -1.5, 1.3), lens=28), (1280, 720)),
        "sidewalk": (cam_persp("CAM_Walk", (3.6, -4.8, 1.9), (-0.5, -1.6, 0.6), lens=28), (1280, 720)),
    }
    for name, (cam, (w, h)) in all_views.items():
        if views and name not in views:
            continue
        sc.camera = cam
        sc.render.resolution_x = w
        sc.render.resolution_y = h
        sc.render.resolution_percentage = 100
        path = os.path.join(OUT, f"{round_name}_{name}.png")
        sc.render.filepath = path
        bpy.ops.render.render(write_still=True)
        bloom(path)
        print("[preview]", path)
