"""
PUBLIC BAR MUSIC - Environment builder (v0.2 art pass).
Run:  Blender -b -P blender/scripts/build_environment.py [-- --render [round]]
Outputs: blender/scenes/pbm_environment.blend, public/models/environment.glb

v0.2: procedural PBR textures (world-space box UVs), upper floor + balcony, interior depth (back room),
Vietnamese sidewalk props, wear / usage marks, contact shadows, light-spill decals, sway / spin / beat
metadata for the runtime (glTF extras), and lighter geometry (tiles / shutters are textures now).
"""
import bpy, sys, os, math, random
sys.path.insert(0, os.path.dirname(__file__))
from pbm_helpers import *  # noqa

random.seed(7)
R = math.radians
X90 = (R(90), 0, 0)

reset_scene()
COLLS = ["PBM_Environment", "PBM_Building", "PBM_Interior", "PBM_Furniture", "PBM_DJEquipment",
         "PBM_Speakers", "PBM_Fans", "PBM_Plants", "PBM_Neon", "PBM_Characters", "PBM_Vehicles",
         "PBM_Street", "PBM_Weather", "PBM_Lighting", "PBM_Animation", "PBM_Cameras", "PBM_Upgrades"]
for n in COLLS:
    coll(n)


# ------------------------------------------------------------------ decal materials
def decal_mat(name, color, key="blob", emit=None, strength=0.0, opacity=1.0):
    """Alpha-blended quad material (contact shadows, light spill). Texture alpha drives the shape."""
    if name in bpy.data.materials:
        return bpy.data.materials[name]
    m = mat(name, color, 1.0, emit=emit, strength=strength, alpha=0.99)
    t = tex_set(key)
    nt = m.node_tree
    b = nt.nodes["Principled BSDF"]
    it = nt.nodes.new("ShaderNodeTexImage")
    it.image = t["col"]
    mul = nt.nodes.new("ShaderNodeMath")
    mul.operation = "MULTIPLY"
    mul.inputs[1].default_value = opacity
    nt.links.new(it.outputs[1], mul.inputs[0])
    nt.links.new(mul.outputs[0], b.inputs["Alpha"])
    return m


# ------------------------------------------------------------------ materials
M = {
    # ---- textured (world-space UV) ----
    "asphalt": tmat("Asphalt", "#ffffff", "asphalt", 0.9, uv=1 / 6),
    "sidewalk": tmat("Sidewalk", "#ffffff", "sidewalk", 0.8, uv=0.5),
    "curb": tmat("Curb", "#a39f97", "concrete", 0.9, uv=1.0),
    "cement": tmat("CementWall", "#b9b3a6", "plaster", 0.95, uv=0.25, uv_v=0.1, mode="wall"),
    "cement_dark": tmat("CementStain", "#77726a", "concrete", 0.95, uv=1.0),
    "pillar_tile": tmat("PillarTile", "#e9e2d2", "tilewall", 0.3, uv=1.0),
    "int_wall": tmat("InteriorGreen", "#2a4a3a", "plaster", 0.9, uv=0.25, uv_v=0.1, mode="wall"),
    "int_floor": tmat("InteriorFloor", "#ffffff", "gachbong", 0.5, uv=1 / 1.6),
    "bar_tile": tmat("BarTile", "#ffffff", "gachbong", 0.4, uv=1 / 0.8),
    "upper_wall": tmat("UpperWall", "#a9c2ae", "plaster", 0.95, uv=0.25, uv_v=0.1, mode="wall"),
    "wood": tmat("Wood", PALETTE["wood"], "wood", 0.65, uv=1.0),
    "wood_dark": tmat("WoodDark", "#4a2b1d", "wood", 0.6, uv=1.0),
    "wood_light": tmat("WoodLight", "#a06a45", "wood", 0.6, uv=1.0),
    "shutter_wood": tmat("ShutterWood", "#2f6b4f", "wood", 0.7, uv=2.0),
    "iron": tmat("IronGreen", "#2a5c46", "metal", 0.5, 0.35, uv=1.2),
    "metal": tmat("Steel", "#c4c8cc", "metal", 0.35, 0.8, uv=1.2),
    "inox": tmat("Inox", "#d6dadf", "inox", 0.3, 1.0, uv=1 / 0.8),
    "tank": tmat("TankInox", "#d4d8dc", "inox", 0.3, 1.0, uv=0.6),
    "plastic_red": tmat("PlasticRed", "#c9302c", "plastic", 0.45, uv=2.0),
    "plastic_blue": tmat("PlasticBlue", "#2867b2", "plastic", 0.45, uv=2.0),
    "plastic_green": tmat("PlasticGreen", "#3b9a57", "plastic", 0.45, uv=2.0),
    "plastic_yellow": tmat("PlasticYellow", "#e7b93b", "plastic", 0.45, uv=2.0),
    "plastic_white": tmat("PlasticWhite", "#e9e6de", "plastic", 0.45, uv=2.0),
    "awning_g": tmat("AwningGreen", "#1f5a3b", "fabric", 0.85, uv=1.0),
    "awning_c": tmat("AwningCream", "#e9dcc0", "fabric", 0.85, uv=1.0),
    "shutter": tmat("ShutterMetal", "#8a949e", "shutter", 0.5, 0.5, uv=0.5, uv_v=1.0),
    "shutter_b": tmat("ShutterBlue", "#4a6f90", "shutter", 0.5, 0.4, uv=0.5, uv_v=1.0),
    "house1": tmat("HouseYellow", "#d2ae62", "plaster", 0.95, uv=0.25, uv_v=0.1, mode="wall"),
    "house2": tmat("HousePink", "#bd8080", "plaster", 0.95, uv=0.25, uv_v=0.1, mode="wall"),
    "house3": tmat("HouseBlue", "#7290a8", "plaster", 0.95, uv=0.25, uv_v=0.1, mode="wall"),
    "house4": tmat("HouseMint", "#86ab93", "plaster", 0.95, uv=0.25, uv_v=0.1, mode="wall"),
    "concrete": tmat("ConcretePole", "#a5a29a", "concrete", 0.95, uv=1.0),
    "terracotta": tmat("Terracotta", "#a85a3c", "concrete", 0.9, uv=2.0),
    "fan_body": tmat("FanCream", "#e6dccb", "grime", 0.5, uv=2.0),
    "black": tmat("BlackMatte", "#1c1c1c", "grime", 0.6, uv=2.0),
    "red": tmat("SpeakerRed", PALETTE["speaker_red"], "grime", 0.5, uv=2.0),
    "styro": tmat("Styrofoam", "#f1efe8", "grime", 0.9, uv=2.0),
    "breeze": tmat("CUTOUT_Breeze", "#e4ddcd", "breeze", 0.95, uv=1 / 0.8, cutout=True),
    # ---- flat ----
    "lane": mat("LanePaint", "#d8d2c0", 0.8),
    "grout": mat("Grout", "#3a3936", 0.95),
    "moss": mat("Moss", "#2f3d22", 0.95),
    "glass": mat("GLASS_Door", "#9fc7c0", 0.05, 0.0, alpha=0.18),
    "ceiling": mat("Ceiling", "#1a1d1f", 0.95),
    "cream": mat("Cream", PALETTE["cream"], 0.8),
    "black_gloss": mat("BlackGloss", "#0c0c0e", 0.2),
    "chrome": mat("Chrome", "#e5e8ec", 0.12, 1.0),
    "rubber": mat("Rubber", "#1c1c1c", 0.9),
    "red_dark": mat("SpeakerRedDark", "#8e1f1f", 0.6),
    "cone": mat("SpeakerCone", "#1e1e22", 0.7),
    "leaf": mat("Leaf", "#24582c", 0.75),
    "leaf2": mat("LeafLight", "#4b8f3a", 0.7),
    "leaf_dry": mat("LeafDry", "#8a6a2f", 0.9),
    "flower": mat("Bougainvillea", "#c2267a", 0.7),
    "flower2": mat("BougainvilleaLight", "#e0559c", 0.7),
    "soil": mat("Soil", "#2b1d14", 1.0),
    "fan_blade": mat("FanBlade", "#7fb6d9", 0.3, alpha=0.75),
    "chalk": mat("Chalkboard", "#1f2a24", 0.95),
    "chalk_txt": mat("Chalk", "#efe9dc", 0.9),
    "poster1": mat("PosterOrange", "#e0773a", 0.8),
    "poster2": mat("PosterTeal", "#2a8b86", 0.8),
    "poster3": mat("PosterPurple", "#4c2f7a", 0.8),
    "paper": mat("Paper", "#e8dfc9", 0.9),
    "window_dark": mat("WindowDark", "#0d1520", 0.2),
    "window_lit": mat("WINDOW_Lit", "#ffcf88", 0.5, emit="#ffb860", strength=1.6),
    "window_home": mat("WINDOW_Home", "#ffcf88", 0.5, emit="#ffb860", strength=1.6),
    "window_tv": mat("WINDOW_TV", "#2c3a66", 0.5, emit="#5f7cff", strength=0.9),
    "wake1": mat("WINDOW_Wake1", "#141a24", 0.3, emit="#ffc070", strength=1.6),
    "wake2": mat("WINDOW_Wake2", "#141a24", 0.3, emit="#ffc070", strength=1.6),
    "wake3": mat("WINDOW_Wake3", "#141a24", 0.3, emit="#ffd9a0", strength=1.6),
    "curtain": mat("CurtainOrange", "#c4672f", 0.9),
    "manhole": mat("Manhole", "#2e2c29", 0.5, 0.7),
    "puddle": mat("PUDDLE_Water", "#0e1726", 0.03, 0.3),
    "trunk": mat("Trunk", "#4b3a2a", 0.95),
    "whitewash": mat("Whitewash", "#e8e6df", 0.95),
    "tyre": mat("Tyre", "#141414", 0.85),
    "seat_vinyl": mat("SeatVinyl", "#191a1d", 0.5),
    "seed": mat("SeedShell", "#3b3630", 0.9),
    "seed2": mat("SeedShellLight", "#c9bfa8", 0.9),
    "tissue": mat("Tissue", "#f4f1ea", 0.95),
    "gaffer": mat("GafferTape", "#2b2b2b", 0.7),
    "gold": mat("AltarGold", "#c99a3c", 0.35, 0.7),
    "altar_red": mat("AltarRed", "#8e1b1b", 0.5),
    "fruit": mat("Fruit", "#e68a2e", 0.6),
    "incense": mat("Incense", "#b0322b", 0.9),
    "blue_plate": mat("HouseNoBlue", "#1f4fa3", 0.4),
    "spray": mat("SprayPaint", "#191919", 0.9),
    "spray_red": mat("SprayRed", "#9e1f1f", 0.9),
    "cat": mat("CatOrange", "#d98a3d", 0.9),
    "cat_w": mat("CatWhite", "#efe8da", 0.9),
    # emissive / runtime-driven (prefix tells the web runtime what to do)
    "neon_g": mat("NEON_Green", PALETTE["neon_green"], 0.4, emit=PALETTE["neon_green"], strength=6.0),
    "neon_p": mat("NEON_Purple", PALETTE["neon_purple"], 0.4, emit=PALETTE["neon_purple"], strength=6.0),
    "neon_y": mat("NEON_Yellow", PALETTE["warm_yellow"], 0.4, emit=PALETTE["warm_yellow"], strength=5.0),
    "neon_r": mat("NEON_Red", "#ff4a4a", 0.4, emit="#ff3b3b", strength=5.0),
    "bulb": mat("BULB_Warm", "#ffd58a", 0.3, emit="#ffbf5a", strength=8.0),
    "bulb_altar": mat("BULB_Altar", "#ff5a3a", 0.3, emit="#ff3020", strength=5.0),
    "bulb_back": mat("BULB_Back", "#ffd9a0", 0.3, emit="#ffb860", strength=6.0),
    "lamp": mat("LAMP_Street", "#ffb36b", 0.3, emit="#ff9a3c", strength=10.0),
    "lamp_cart": mat("LAMP_Cart", "#fff0c8", 0.3, emit="#ffe0a0", strength=4.0),
    "fridge_shop": mat("FRIDGE_Shop", "#9fc4d6", 0.3, emit="#bfe8ff", strength=0.5),
    "lamp_tube": mat("LAMP_Tube", "#e8fbff", 0.3, emit="#d8f6ff", strength=6.0),
    "bulb_shop": mat("BULB_Shop", "#ffd58a", 0.3, emit="#ffbf5a", strength=8.0),
    "pendant": mat("BULB_Pendant", "#ffe0a0", 0.3, emit="#ffcc70", strength=9.0),
    "led": mat("LED_Mixer", "#a8ff60", 0.3, emit="#a8ff60", strength=4.0),
    "led_r": mat("LED_Red", "#ff4040", 0.3, emit="#ff3030", strength=4.0),
    "screen": mat("SCREEN_Laptop", "#5b3fd1", 0.3, emit="#7a5cff", strength=2.2),
    "fridge_light": mat("FRIDGE_Light", "#d7f4ff", 0.3, emit="#bfe8ff", strength=2.0),
    "disco": mat("DISCO_Mirror", "#dfe6ee", 0.05, 1.0),
    "label_r": mat("VinylLabelRed", "#c83a3a", 0.6),
    "label_y": mat("VinylLabelYellow", "#e7b93b", 0.6),
    "vinyl": mat("Vinyl", "#0b0b0c", 0.25),
    "coffee": mat("Coffee", "#2a160c", 0.2),
    "milk_coffee": mat("MilkCoffee", "#a26a3d", 0.3),
    "tea": mat("IcedTea", "#a8631f", 0.1, alpha=0.75),
    "glass_cup": mat("GLASS_Cup", "#d8eef0", 0.05, alpha=0.35),
    "cup_plastic": mat("PlasticCup", "#f2f2ee", 0.3, alpha=0.6),
    "straw_g": mat("StrawGreen", "#4ec27a", 0.4),
    "straw_r": mat("StrawPink", "#ef6f8a", 0.4),
    "bottle_g": mat("BottleGreen", "#2f6b3b", 0.15, alpha=0.8),
    "bottle_a": mat("BottleAmber", "#a35b1c", 0.15, alpha=0.8),
    "bottle_c": mat("BottleClear", "#cfe3e6", 0.1, alpha=0.5),
    "foam": mat("AcousticFoam", "#2b2140", 0.95),
    "tarp": mat("TarpGreen", "#2b6b4a", 0.7, alpha=0.92),
    "sticker1": mat("StickerYellow", "#ffd23f", 0.6),
    "sticker2": mat("StickerPink", "#ff6fa8", 0.6),
    "sticker3": mat("StickerWhite", "#f4f4f4", 0.6),
    "flag1": mat("FlagRed", "#d93434", 0.8),
    "flag2": mat("FlagYellow", "#ffc857", 0.8),
    "flag3": mat("FlagGreen", "#a8ff60", 0.8),
    # decals
    "blob": decal_mat("BLOB_Contact", "#000000", opacity=0.75),
    "glow_g": decal_mat("GLOW_Green", "#a8ff60", emit="#a8ff60", strength=1.2),
    "glow_w": decal_mat("GLOW_Warm", "#ffbe6b", emit="#ffbe6b", strength=1.2),
    "glow_o": decal_mat("GLOW_Orange", "#ff9a3c", emit="#ff9a3c", strength=1.2),
    "glow_r": decal_mat("GLOW_Red", "#ff3020", emit="#ff3020", strength=1.2),
    "glow_p": decal_mat("GLOW_Purple", "#915bff", emit="#915bff", strength=1.2),
    "glow_c": decal_mat("GLOW_Cart", "#ffe0a0", emit="#ffe0a0", strength=1.2),
    "glow_cool": decal_mat("GLOW_Cool", "#cfefff", emit="#cfefff", strength=1.2),
}

ENV, BLD, INT, FUR, DJ, SPK, FAN, PLT, NEO, STR, WEA, LGT, CAM, UPG = (
    "PBM_Environment", "PBM_Building", "PBM_Interior", "PBM_Furniture", "PBM_DJEquipment",
    "PBM_Speakers", "PBM_Fans", "PBM_Plants", "PBM_Neon", "PBM_Street", "PBM_Weather",
    "PBM_Lighting", "PBM_Cameras", "PBM_Upgrades")


# ------------------------------------------------------------------ small helpers
def blob(name, x, y, z, sx, sy=None, c=STR, rot=0.0):
    """Soft contact shadow on the ground (ambient occlusion fake, no runtime cost besides 1 merged draw)."""
    return plane(name, (sx, sy or sx), (x, y, z + 0.004), M["blob"], c, rot=(0, 0, rot))


def glow(name, key, x, y, z, sx, sy, c=NEO, rot=(0, 0, 0)):
    """Additive light-spill quad (runtime ties its opacity to the matching light)."""
    return plane(name, (sx, sy), (x, y, z), M[key], c, rot=rot)


def meta(ob, **kw):
    """glTF extras read by the runtime: sway=[axis, amp, speed], spin=[axis, speed], beat=amount."""
    for k, v in kw.items():
        if isinstance(v, (list, tuple)) and v and isinstance(v[0], str):
            ob[k + "_axis"] = v[0]
            ob[k + "_amp" if k != "spin" else k + "_speed"] = float(v[1])
            if len(v) > 2:
                ob[k + "_speed"] = float(v[2])
        else:
            ob[k] = v
    ob["dyn"] = 1
    return ob


SIDEWALK_Z = 0.16


# ================================================================== STREET
def build_street():
    box("Road", (60, 7.4, 0.2), (0, -7.8, -0.1), M["asphalt"], STR, bevel=0)
    for i in range(-9, 10):
        box(f"Lane{i}", (1.6, 0.12, 0.01), (i * 3.0, -7.7, 0.006), M["lane"], STR, bevel=0)
    # tar crack-seal lines
    for i in range(7):
        x0 = random.uniform(-14, 14)
        pts = [(x0, random.uniform(-10.8, -5), 0.004)]
        for k in range(6):
            pts.append((pts[-1][0] + random.uniform(-0.6, 0.6), pts[-1][1] + random.uniform(0.1, 0.5), 0.004))
        tube_path(f"TarSeal{i}", pts, 0.018, M["rubber"], STR, sides=4)
    box("Curb", (60, 0.22, 0.2), (0, -4.11, 0.06), M["curb"], STR, bevel=0.02)
    box("CurbFar", (60, 0.22, 0.2), (0, -11.5, 0.06), M["curb"], STR, bevel=0.02)
    # red / white painted curb stretch (no-parking) near the lamp
    for i in range(8):
        box(f"CurbPaint{i}", (0.5, 0.225, 0.205), (9.0 + i * 0.5, -4.11, 0.06), M["flag1"] if i % 2 else M["whitewash"], STR, bevel=0.015)
    box("SidewalkFar", (60, 3.0, 0.15), (0, -13.1, 0.075), M["sidewalk"], STR, bevel=0)
    # sidewalk: one textured slab instead of 384 tile boxes
    box("Sidewalk", (60, 4.0, 0.16), (0, -2.0, 0.08), M["sidewalk"], STR, bevel=0)
    # broken / cement-patched tiles and a tree-root bump
    for i, (x, y, sx, sy) in enumerate([(-1.9, -3.55, 0.5, 0.5), (4.6, -1.3, 0.9, 0.45), (-5.6, -2.7, 0.5, 1.0), (9.2, -1.9, 0.5, 0.5)]):
        box(f"PatchTile{i}", (sx, sy, 0.012), (x, y, SIDEWALK_Z + 0.002), M["cement_dark"], STR, bevel=0.004,
            rot=(0, 0, R(random.uniform(-2, 2))))
    # manhole + drain
    cyl("Manhole", 0.36, 0.02, (2.6, -6.3, 0.008), M["manhole"], STR, verts=20)
    torus("ManholeRing", 0.36, 0.025, (2.6, -6.3, 0.012), M["curb"], STR, seg=20, rseg=4)
    for i in range(5):
        box(f"ManholeGroove{i}", (0.55, 0.025, 0.01), (2.6, -6.3 - 0.2 + i * 0.1, 0.02), M["rubber"], STR, bevel=0)
    box("DrainGrate", (0.6, 0.25, 0.02), (-1.5, -4.33, 0.008), M["manhole"], STR, bevel=0)
    for i in range(6):
        box(f"DrainSlot{i}", (0.03, 0.2, 0.02), (-1.75 + i * 0.1, -4.33, 0.012), M["rubber"], STR, bevel=0)
    # fallen leaves (low poly)
    for i in range(60):
        on_walk = random.random() < 0.55
        sphere(f"FallenLeaf{i}", 0.05, (random.uniform(-13, 13), random.uniform(-3.9, -0.3) if on_walk else random.uniform(-10.8, -4.4),
                                         SIDEWALK_Z + 0.006 if on_walk else 0.012),
               random.choice([M["leaf_dry"], M["leaf2"], M["leaf_dry"]]), STR, sub=0, scale=(1.4, 0.7, 0.08),
               rot=(0, 0, R(random.uniform(0, 180))))
    # sunflower-seed shells and tissue balls under the tables (Saigon sidewalk cafe signature)
    for t, (tx, ty) in enumerate([(-2.2, -2.2), (0.1, -2.55), (2.3, -2.2)]):
        for k in range(26):
            a = random.uniform(0, 2 * math.pi)
            r = random.uniform(0.1, 0.75)
            box(f"Seed{t}_{k}", (0.018, 0.009, 0.004), (tx + math.cos(a) * r, ty + math.sin(a) * r, SIDEWALK_Z + 0.003),
                M["seed"] if k % 3 else M["seed2"], STR, bevel=0, rot=(0, 0, a * 3))
        for k in range(2):
            sphere(f"TissueBall{t}_{k}", 0.025, (tx + random.uniform(-0.6, 0.6), ty + random.uniform(-0.5, 0.5), SIDEWALK_Z + 0.02),
                   M["tissue"], STR, sub=1, scale=(1, 0.8, 0.7))
    # bottle caps & a crushed can
    for k in range(9):
        cyl(f"BottleCap{k}", 0.014, 0.006, (random.uniform(-4, 4), random.uniform(-3.8, -0.6), SIDEWALK_Z + 0.003),
            random.choice([M["label_y"], M["metal"], M["flag1"]]), STR, verts=8)


# ================================================================== BUILDING (the bar)
def build_building():
    # front wall pieces (front face at y=0); pillars clad in small ceramic tiles up to 2.7 m
    for s in (-1, 1):
        box(f"PillarTile{s}", (0.72, 0.32, 2.7), (s * 3.65, 0.14, 1.65), M["pillar_tile"], BLD, bevel=0.015)
        box(f"Pillar{s}", (0.7, 0.3, 2.1), (s * 3.65, 0.15, 3.85), M["cement"], BLD, bevel=0.02)
        box(f"PillarSkirt{s}", (0.74, 0.34, 0.18), (s * 3.65, 0.13, 0.39), M["cement_dark"], BLD, bevel=0.01)
        box(f"PillarBand{s}", (0.74, 0.34, 0.05), (s * 3.65, 0.13, 3.02), M["cement_dark"], BLD, bevel=0.01)
        # rain downpipe
        cyl(f"DownPipe{s}", 0.045, 4.7, (s * 4.08, -0.1, 2.55), M["plastic_white"], BLD, verts=8)
        for k in range(4):
            box(f"PipeClamp{s}_{k}", (0.12, 0.05, 0.03), (s * 4.08, -0.08, 0.8 + k * 1.2), M["metal"], BLD, bevel=0)
        cyl(f"PipeShoe{s}", 0.05, 0.14, (s * 4.08, -0.16, 0.25), M["plastic_white"], BLD, verts=8, rot=(R(50), 0, 0))
    box("Lintel", (6.6, 0.3, 1.8), (0, 0.15, 4.0), M["cement"], BLD, bevel=0.02)
    box("LintelCornice", (8.5, 0.42, 0.08), (0, 0.06, 3.07), M["cement_dark"], BLD, bevel=0.015)
    # rolled-up shutter housing just under the lintel
    box("ShutterHousing", (6.6, 0.26, 0.26), (0, -0.08, 3.18), M["shutter"], BLD, bevel=0.03)
    for s in (-1, 1):
        box(f"ShutterGuide{s}", (0.06, 0.08, 2.75), (s * 3.28, -0.04, 1.68), M["metal"], BLD, bevel=0)
    # aging: moss at the base and a crack
    for side in (-1, 1):
        box(f"MossBase{side}", (0.74, 0.006, 0.12), (side * 3.65, -0.025, 0.36), M["moss"], BLD, bevel=0)
        pts = [(side * 3.5, -0.012, 4.75)]
        for k in range(5):
            pts.append((pts[-1][0] + random.uniform(-0.06, 0.06), -0.012, pts[-1][2] - random.uniform(0.12, 0.25)))
        tube_path(f"Crack{side}", pts, 0.006, M["rubber"], BLD, sides=4)
    # step + floor
    box("Step", (6.9, 0.45, 0.16), (0, -0.22, 0.23), M["cement_dark"], BLD, bevel=0.02)
    box("StepEdge", (6.9, 0.04, 0.02), (0, -0.44, 0.31), M["metal"], BLD, bevel=0)
    box("InteriorFloor", (7.7, 4.9, 0.3), (0, 2.6, 0.15), M["int_floor"], BLD, bevel=0)
    # side walls, back wall (with a doorway to the back room at x 0.15..1.05), ceiling
    box("WallL", (0.25, 5.2, 4.6), (-4.1, 2.6, 2.3), M["int_wall"], BLD, bevel=0)
    box("WallR", (0.25, 5.2, 4.6), (4.1, 2.6, 2.3), M["int_wall"], BLD, bevel=0)
    box("WallBackL", (4.375, 0.25, 4.6), (-2.0375, 5.1, 2.3), M["int_wall"], BLD, bevel=0)
    box("WallBackR", (3.175, 0.25, 4.6), (2.6375, 5.1, 2.3), M["int_wall"], BLD, bevel=0)
    box("WallBackTop", (0.9, 0.25, 2.1), (0.6, 5.1, 3.55), M["int_wall"], BLD, bevel=0)
    box("Ceiling", (8.2, 5.2, 0.2), (0, 2.6, 4.55), M["ceiling"], BLD, bevel=0)
    for i in range(4):
        box(f"CeilBeam{i}", (8.0, 0.12, 0.16), (0, 0.9 + i * 1.2, 4.38), M["wood_dark"], BLD, bevel=0.01)
    # exposed electrical conduit along the back wall
    tube_path("Conduit", [(-3.9, 4.95, 3.9), (3.9, 4.95, 3.9)], 0.015, M["plastic_white"], BLD, sides=6)
    tube_path("ConduitDrop", [(-1.0, 4.95, 3.9), (-1.0, 4.95, 1.25)], 0.012, M["plastic_white"], BLD, sides=6)
    box("SwitchPlate", (0.12, 0.02, 0.18), (-1.0, 4.96, 1.2), M["plastic_white"], BLD, bevel=0.005)
    # wainscot on back wall (split around the doorway)
    for nm, x0, x1 in (("WainL", -3.95, 0.15), ("WainR", 1.05, 3.95)):
        w = x1 - x0
        box(nm, (w, 0.05, 1.2), ((x0 + x1) / 2, 4.95, 0.9), M["wood"], BLD, bevel=0.01)
        box(nm + "Rail", (w, 0.08, 0.06), ((x0 + x1) / 2, 4.92, 1.52), M["wood_dark"], BLD, bevel=0.01)
    # doorway frame + bead curtain (sways)
    for s, x in ((-1, 0.15), (1, 1.05)):
        box(f"BackDoorJamb{s}", (0.06, 0.3, 2.25), (x, 5.0, 1.42), M["wood_dark"], BLD, bevel=0.01)
    box("BackDoorHead", (1.02, 0.3, 0.07), (0.6, 5.0, 2.52), M["wood_dark"], BLD, bevel=0.01)
    beads = []
    for k in range(14):
        x = 0.21 + k * 0.058
        beads.append(cyl(f"BeadStrand{k}", 0.008, 1.9, (x - 0.6, 0, -0.95), [M["label_r"], M["wood_light"], M["label_y"]][k % 3], BLD, verts=4))
    meta(lgroup("Sway_BeadCurtain", (0.6, 4.98, 2.48), BLD, beads), sway=["x", 0.05, 1.1])
    build_back_room()

    # ---------------- iron frame + sliding glass doors
    box("FrameTop", (6.7, 0.12, 0.12), (0, -0.02, 3.0), M["iron"], BLD, bevel=0.01)
    box("FrameBottom", (6.7, 0.14, 0.06), (0, -0.02, 0.33), M["iron"], BLD, bevel=0.01)
    box("TrackTop", (6.6, 0.18, 0.03), (0, 0.0, 2.93), M["metal"], BLD, bevel=0)

    def door_panel(name, x0, x1, y, fixed):
        w = x1 - x0
        cx = (x0 + x1) / 2
        parts = []
        parts.append(box(name + "_FL", (0.07, 0.06, 2.62), (x0 + 0.035, y, 1.66), M["iron"], BLD, bevel=0.008))
        parts.append(box(name + "_FR", (0.07, 0.06, 2.62), (x1 - 0.035, y, 1.66), M["iron"], BLD, bevel=0.008))
        parts.append(box(name + "_FT", (w, 0.06, 0.07), (cx, y, 2.93), M["iron"], BLD, bevel=0.008))
        parts.append(box(name + "_FB", (w, 0.06, 0.16), (cx, y, 0.44), M["iron"], BLD, bevel=0.008))
        parts.append(box(name + "_FM", (w, 0.05, 0.05), (cx, y, 1.25), M["iron"], BLD, bevel=0.006))
        parts.append(box(name + "_Glass", (w - 0.1, 0.012, 2.46), (cx, y, 1.7), M["glass"], BLD, bevel=0))
        if not fixed:
            parts.append(box(name + "_Handle", (0.03, 0.05, 0.4), (x1 - 0.12 if x0 < 0 else x0 + 0.12, y - 0.05, 1.4),
                             M["chrome"], BLD, bevel=0.005))
            # fingerprints / tape marks near the handle
            parts.append(box(name + "_Tape", (0.12, 0.004, 0.04), (x1 - 0.25 if x0 < 0 else x0 + 0.25, y - 0.012, 1.05),
                             M["paper"], BLD, bevel=0))
            return group(name, (cx, y, 0), BLD, parts)
        return parts

    door_panel("DoorFixedL", -3.3, -1.65, 0.05, True)
    door_panel("DoorFixedR", 1.65, 3.3, 0.05, True)
    door_panel("Door_Slide_L", -1.65, 0.02, -0.03, False)
    door_panel("Door_Slide_R", -0.02, 1.65, -0.03, False)
    # stickers + hand-written notice on glass (Vietnamese)
    for i, (x, z, m) in enumerate([(-2.9, 1.0, M["sticker1"]), (-2.75, 1.12, M["sticker2"]),
                                    (2.9, 1.05, M["sticker3"]), (3.05, 0.95, M["sticker1"]), (-2.4, 0.85, M["sticker3"])]):
        cyl(f"Sticker{i}", 0.06, 0.004, (x, 0.0, z), m, BLD, verts=10, rot=X90)
    box("OpenHours", (0.42, 0.004, 0.26), (2.45, 0.0, 1.55), M["paper"], BLD, bevel=0)
    text("OpenHoursTxt", "MỞ CỬA\n19:30 – 01:00", 0.045, (2.45, -0.006, 1.55), M["rubber"], BLD, extrude=0, font="bold")
    box("WifiNote", (0.26, 0.004, 0.18), (-2.3, 0.0, 1.62), M["paper"], BLD, bevel=0, rot=(0, R(-4), 0))
    text("WifiNoteTxt", "WIFI\nfreq0", 0.04, (-2.3, -0.006, 1.62), M["rubber"], BLD, extrude=0, font="bold", rot=(R(90), R(-4), 0))

    # ---------------- awning (striped canvas, slight sag) with drip edge
    n = 14
    w = 8.6 / n
    for i in range(n):
        x = -4.3 + w * (i + 0.5)
        m = M["awning_g"] if i % 2 == 0 else M["awning_c"]
        box(f"Awning{i}", (w + 0.002, 1.45, 0.025), (x, -0.68, 3.12), m, BLD, bevel=0, rot=(R(-12), 0, 0))
        box(f"Valance{i}", (w + 0.002, 0.02, 0.22), (x, -1.4, 2.88), m, BLD, bevel=0)
        sphere(f"Scallop{i}", w * 0.5, (x, -1.4, 2.77), m, BLD, sub=1, scale=(1, 0.04, 0.45))
    for side in (-1, 1):
        tube_path(f"AwningArm{side}", [(side * 4.15, 0.0, 2.6), (side * 4.15, -1.35, 2.96)], 0.02, M["iron"], BLD)
    tube_path("AwningRod", [(-4.3, -1.38, 2.99), (4.3, -1.38, 2.99)], 0.025, M["iron"], BLD)

    # ---------------- old air conditioner + pipe
    box("AC_Body", (0.86, 0.3, 0.56), (-3.2, -0.18, 4.05), M["fan_body"], BLD, bevel=0.03)
    meta(lgroup("Spin_ACFan", (-3.36, -0.34, 4.05), BLD, [cyl("AC_FanBlade", 0.19, 0.02, (0, 0, 0), M["black"], BLD, verts=3, rot=X90)]),
         spin=["z", 9.0])
    cyl("AC_FanHole", 0.2, 0.01, (-3.36, -0.33, 4.05), M["rubber"], BLD, verts=16, rot=X90)
    for i in range(6):
        box(f"AC_Grill{i}", (0.42, 0.01, 0.012), (-3.36, -0.355, 3.88 + i * 0.07), M["metal"], BLD, bevel=0)
    tube_path("AC_Pipe", [(-2.85, -0.12, 3.8), (-2.85, -0.12, 3.55), (-3.4, -0.08, 3.4), (-3.4, -0.08, 0.4)], 0.018,
              M["cream"], BLD)
    box("AC_RustStreak", (0.05, 0.004, 0.5), (-3.55, -0.002, 3.4), M["cement_dark"], BLD, bevel=0)

    # ---------------- posters on pillars (Vietnamese gig flyers)
    def poster(name, x, z, mbg, title, accent):
        box(name, (0.52, 0.01, 0.74), (x, -0.025, z), mbg, BLD, bevel=0)
        cyl(name + "_Disc", 0.16, 0.006, (x, -0.033, z + 0.08), M["rubber"], BLD, verts=20, rot=X90)
        cyl(name + "_Lbl", 0.05, 0.008, (x, -0.037, z + 0.08), accent, BLD, verts=12, rot=X90)
        text(name + "_T", title, 0.065, (x, -0.035, z - 0.22), M["cream"], BLD, extrude=0, font="black")
        box(name + "_Tape", (0.1, 0.005, 0.03), (x - 0.2, -0.032, z + 0.36), M["paper"], BLD, bevel=0, rot=(0, R(30), 0))
        box(name + "_TornCorner", (0.12, 0.012, 0.1), (x + 0.21, -0.03, z - 0.33), M["pillar_tile"], BLD, bevel=0, rot=(0, R(40), 0))
    poster("PosterL", -3.65, 1.75, M["poster1"], "LO-FI\nTHỨ BA", M["label_y"])
    poster("PosterR", 3.65, 1.85, M["poster3"], "TẦN SỐ 0\n00:30", M["neon_p"])
    box("PosterSmall", (0.34, 0.01, 0.46), (3.62, -0.03, 0.95), M["poster2"], BLD, bevel=0, rot=(0, R(4), 0))
    text("PosterSmallT", "ĐỔI\nĐĨA", 0.06, (3.62, -0.037, 0.95), M["cream"], BLD, extrude=0, font="black")
    # blue house-number plate (every Vietnamese house has one)
    box("HouseNoPlate", (0.34, 0.015, 0.2), (3.65, -0.03, 2.55), M["blue_plate"], BLD, bevel=0.01)
    text("HouseNoTxt", "SỐ 0", 0.085, (3.65, -0.04, 2.55), M["cream"], BLD, extrude=0, font="black")
    # electricity meter box cluster on the left pillar
    box("MeterBox", (0.34, 0.12, 0.44), (-3.65, -0.08, 2.5), M["plastic_white"], BLD, bevel=0.02)
    box("MeterWindow", (0.2, 0.01, 0.12), (-3.65, -0.145, 2.58), M["glass_cup"], BLD, bevel=0)
    for k in range(3):
        tube_path(f"MeterCable{k}", [(-3.6 + k * 0.04, -0.08, 2.72), (-3.55 + k * 0.05, -0.1, 3.0)], 0.008, M["rubber"], BLD, sides=4)

    # ---------------- vertical light box on the left pillar
    box("LightBox", (0.42, 0.08, 1.1), (-3.65, -0.07, 3.75), M["black"], BLD, bevel=0.02)
    text("LightBoxTxt", "C\nÀ\n \nP\nH\nÊ", 0.13, (-3.65, -0.12, 3.75), M["neon_y"], NEO, extrude=0.01, font="black")


def build_back_room():
    """Dim back room seen through the doorway: stairs up, tear-off calendar, warm bulb. Adds depth layers."""
    box("BackRoomFloor", (2.4, 2.4, 0.3), (0.6, 6.4, 0.15), M["int_floor"], INT, bevel=0)
    box("BackRoomWall", (2.6, 0.2, 3.0), (0.6, 7.65, 1.8), M["upper_wall"], INT, bevel=0)
    box("BackRoomSideL", (0.2, 2.4, 3.0), (-0.65, 6.4, 1.8), M["upper_wall"], INT, bevel=0)
    box("BackRoomSideR", (0.2, 2.4, 3.0), (1.85, 6.4, 1.8), M["upper_wall"], INT, bevel=0)
    box("BackRoomCeil", (2.6, 2.6, 0.1), (0.6, 6.4, 3.3), M["ceiling"], INT, bevel=0)
    # staircase rising to the right
    for k in range(9):
        box(f"Stair{k}", (0.8, 0.26, 0.2), (1.35, 5.45 + k * 0.24, 0.4 + k * 0.2), M["wood_dark"], INT, bevel=0.01)
    tube_path("StairRail", [(0.95, 5.45, 1.3), (0.95, 7.4, 3.0)], 0.015, M["iron"], INT)
    for k in range(5):
        cyl(f"StairBaluster{k}", 0.01, 0.85, (0.95, 5.45 + k * 0.48, 0.85 + k * 0.4), M["iron"], INT, verts=4)
    # tear-off calendar + small mirror + coat hook with a helmet
    box("Calendar", (0.3, 0.02, 0.42), (0.25, 7.54, 1.75), M["flag1"], INT, bevel=0.005)
    box("CalendarPad", (0.24, 0.02, 0.22), (0.25, 7.53, 1.66), M["paper"], INT, bevel=0)
    text("CalendarDay", "22", 0.12, (0.25, 7.515, 1.67), M["flag1"], INT, extrude=0, font="black")
    box("Mirror", (0.28, 0.02, 0.38), (-0.2, 7.54, 1.6), M["chrome"], INT, bevel=0.01)
    sphere("HookHelmet", 0.13, (-0.4, 7.45, 1.35), M["plastic_yellow"], INT, sub=1, scale=(1, 1, 0.75))
    # boxes / sacks of coffee beans
    for k in range(3):
        box(f"CoffeeSack{k}", (0.42, 0.32, 0.32), (-0.25 + k * 0.05, 6.4 + k * 0.4, 0.46 + (k == 1) * 0.0), M["awning_c"], INT, bevel=0.06)
    # warm bare bulb
    tube_path("BackBulbCord", [(0.5, 6.6, 3.25), (0.5, 6.6, 2.65)], 0.005, M["rubber"], INT)
    sphere("BackBulb", 0.05, (0.5, 6.6, 2.6), M["bulb_back"], INT, sub=1)
    glow("BackRoomWash", "glow_w", 0.6, 7.53, 1.9, 2.4, 2.4, c=INT, rot=X90)
    empty("LM_BackRoom", (0.5, 6.6, 2.5), LGT)


# ================================================================== UPPER FLOOR (owner's flat above the bar)
def build_upper_floor():
    # balcony slab
    box("BalconySlab", (8.5, 1.5, 0.18), (0, -0.2, 4.99), M["cement"], BLD, bevel=0.02)
    box("BalconyNose", (8.55, 0.06, 0.08), (0, -0.95, 4.93), M["cement_dark"], BLD, bevel=0.01)
    # breeze-block railing (cut-out texture) + concrete coping + posts
    plane("BreezeRail", (8.2, 0.9), (0, -0.9, 5.53), M["breeze"], BLD, rot=X90)
    plane("BreezeRailBack", (8.2, 0.9), (0, -0.88, 5.53), M["breeze"], BLD, rot=(R(-90), 0, R(180)))
    box("RailCoping", (8.5, 0.16, 0.07), (0, -0.89, 6.01), M["cement_dark"], BLD, bevel=0.01)
    for x in (-4.18, 0.0, 4.18):
        box(f"RailPost{x}", (0.16, 0.16, 0.95), (x, -0.89, 5.52), M["cement"], BLD, bevel=0.01)
    # upper wall (set back), window with green wooden shutters, balcony door with iron grille
    box("UpperWall", (8.4, 0.25, 3.0), (0, 0.42, 6.55), M["upper_wall"], BLD, bevel=0.02)
    box("UpperWallSideL", (0.25, 1.2, 3.0), (-4.15, -0.05, 6.55), M["upper_wall"], BLD, bevel=0.01)
    box("UpperWallSideR", (0.25, 1.2, 3.0), (4.15, -0.05, 6.55), M["upper_wall"], BLD, bevel=0.01)
    # window (left): warm lit interior with a curtain, two louvred shutters (one ajar, sways)
    wx, wz = -1.9, 6.65
    box("UpWinFrame", (1.62, 0.1, 1.66), (wx, 0.33, wz), M["wood_dark"], BLD, bevel=0.01)
    box("UpWinRecess", (1.5, 0.04, 1.55), (wx, 0.255, wz), M["window_home"], BLD, bevel=0)
    box("UpWinCurtainL", (0.45, 0.03, 1.45), (wx - 0.45, 0.225, wz), M["curtain"], BLD, bevel=0.01)
    for k in range(6):
        box(f"UpWinBar{k}", (0.02, 0.03, 1.5), (wx - 0.6 + k * 0.24, 0.2, wz), M["iron"], BLD, bevel=0)
    glow("GlowUpWinBalc", "glow_w", wx, -0.45, 5.085, 2.2, 1.0, c=BLD)

    def shutter(name, hinge_x, side, ang):
        parts = [box(name + "_Frame", (0.76, 0.04, 1.6), (side * 0.38, 0, 0), M["shutter_wood"], BLD, bevel=0.01)]
        for k in range(12):
            parts.append(box(f"{name}_Slat{k}", (0.66, 0.05, 0.07), (side * 0.38, -0.02, -0.66 + k * 0.12), M["shutter_wood"], BLD,
                             bevel=0.005, rot=(R(30), 0, 0)))
        return lgroup(name, (hinge_x, 0.18, wz), BLD, parts, rot=(0, 0, R(ang)))
    shutter("UpShutterL", wx - 0.78, -1, -160)
    meta(shutter("Sway_UpShutterR", wx + 0.78, 1, 125), sway=["y", 0.06, 0.5])
    # balcony door (right) with patterned iron grille and blue TV light
    dx, dz = 2.0, 6.15
    box("UpDoorFrame", (1.3, 0.1, 2.2), (dx, 0.33, dz), M["wood_dark"], BLD, bevel=0.01)
    box("UpDoorRecess", (1.2, 0.04, 2.1), (dx, 0.255, dz), M["window_tv"], BLD, bevel=0)
    for k in range(5):
        box(f"UpDoorGrilleV{k}", (0.025, 0.03, 2.05), (dx - 0.5 + k * 0.25, 0.2, dz), M["iron"], BLD, bevel=0)
    for k in range(4):
        torus(f"UpDoorGrilleO{k}", 0.1, 0.012, (dx - 0.375 + (k % 2) * 0.75, 0.2, dz + 0.5 - (k // 2) * 0.9), M["iron"], BLD, seg=12, rseg=4, rot=X90)
    # wall sconce between window and door + its warm wash on the plaster
    box("UpSconceBase", (0.1, 0.06, 0.16), (0.35, 0.27, 7.0), M["black"], BLD, bevel=0.01)
    sphere("UpSconceBulb", 0.06, (0.35, 0.2, 6.95), M["bulb"], BLD, sub=1)
    glow("GlowUpSconce", "glow_w", 0.35, 0.28, 6.8, 2.4, 2.0, c=BLD, rot=X90)
    # outdoor AC unit with dripping pipe and a spinning fan
    box("UpAC_Body", (0.8, 0.3, 0.55), (3.35, 0.15, 7.45), M["fan_body"], BLD, bevel=0.03)
    meta(lgroup("Spin_UpACFan", (3.2, -0.01, 7.45), BLD, [cyl("UpAC_Blade", 0.18, 0.02, (0, 0, 0), M["black"], BLD, verts=3, rot=X90)]),
         spin=["z", 7.0])
    cyl("UpAC_Hole", 0.19, 0.01, (3.2, -0.005, 7.45), M["rubber"], BLD, verts=16, rot=X90)
    tube_path("UpAC_Drain", [(3.6, 0.05, 7.2), (3.6, -0.1, 7.0), (3.9, -0.4, 6.2)], 0.01, M["plastic_white"], BLD, sides=4)
    # laundry line across the balcony (each garment sways from its peg)
    line = catenary((-3.9, -0.55, 7.25), (0.6, -0.55, 7.25), 0.12, 16)
    tube_path("UpLaundryLine", line, 0.004, M["rubber"], BLD, sides=4)
    cloth_cols = [M["sticker2"], M["plastic_blue"], M["cream"], M["sticker1"], M["poster2"]]
    for k in range(5):
        p = line[2 + k * 3]
        h = random.uniform(0.45, 0.7)
        c = box(f"UpCloth{k}", (random.uniform(0.3, 0.45), 0.01, h), (0, 0, -h / 2), cloth_cols[k], BLD, bevel=0)
        meta(lgroup(f"Sway_Cloth{k}", p, BLD, [c]), sway=["x", 0.12, 1.3 + k * 0.17])
    # bougainvillea cascading over the railing (Saigon balcony icon) - sways
    for g, (gx, n) in enumerate(((-3.5, 18), (3.3, 12))):
        parts = []
        for k in range(n):
            a = random.uniform(0, 2 * math.pi)
            pos = (random.uniform(-0.55, 0.55), random.uniform(-0.15, 0.2), random.uniform(-0.9, 0.35) * (1 if k % 3 else 0.4))
            parts.append(sphere(f"Bougain{g}_{k}", random.uniform(0.09, 0.16), pos, M["flower"] if k % 3 else M["flower2"], PLT, sub=1,
                                scale=(1, 0.7, 0.8)))
            if k % 2 == 0:
                parts.append(sphere(f"BougainLeaf{g}_{k}", 0.1, (pos[0] + 0.07, pos[1] - 0.05, pos[2] + 0.05), M["leaf"], PLT, sub=0,
                                    scale=(1, 0.6, 0.5)))
        meta(lgroup(f"Sway_Bougain{g}", (gx, -0.98, 5.95), PLT, parts), sway=["z", 0.04, 0.7])
        cyl(f"BougainPot{g}", 0.2, 0.3, (gx, -0.6, 5.24), M["terracotta"], PLT, verts=10, r2=0.24)
    # styrofoam boxes growing spring onions on the balcony (very Vietnamese)
    for k in range(3):
        x = -0.9 + k * 0.62
        box(f"StyroBox{k}", (0.55, 0.38, 0.28), (x, -0.55, 5.22), M["styro"], PLT, bevel=0.02)
        for j in range(9):
            cyl(f"Onion{k}_{j}", 0.012, random.uniform(0.2, 0.35), (x + random.uniform(-0.22, 0.22), -0.55 + random.uniform(-0.13, 0.13), 5.5),
                M["leaf2"], PLT, verts=4, r2=0.004)
    # roof: corrugated metal eave, water tank, TV antenna
    box("RoofEave", (8.7, 1.0, 0.06), (0, 0.0, 8.1), M["shutter"], BLD, bevel=0, rot=(R(-8), 0, 0))
    box("RoofFascia", (8.7, 0.04, 0.2), (0, -0.5, 8.0), M["metal"], BLD, bevel=0)
    cyl("RoofTank", 0.45, 1.5, (-2.4, 1.5, 8.75), M["tank"], BLD, verts=16, rot=(0, R(90), 0))
    for s in (-1, 1):
        box(f"RoofTankLeg{s}", (0.08, 0.6, 0.35), (-2.4 + s * 0.55, 1.5, 8.25), M["iron"], BLD, bevel=0)
    cyl("AntennaPole", 0.015, 1.6, (2.6, 1.0, 8.9), M["metal"], BLD, verts=6)
    for k in range(5):
        box(f"AntennaRod{k}", (0.9 - k * 0.12, 0.015, 0.015), (2.6, 1.0, 9.2 + k * 0.12), M["metal"], BLD, bevel=0)
    # upper-floor name in small neon-free paint
    text("UpperPaint", "TẦN SỐ 0 · TẦNG 2", 0.12, (0, 0.285, 7.75), M["cream"], BLD, extrude=0, font="black")


# ================================================================== SIGNAGE / NEON
def build_signs():
    box("SignBoard", (5.3, 0.1, 0.95), (0.5, -0.06, 3.9), M["black"], NEO, bevel=0.03)
    box("SignFrame", (5.4, 0.06, 1.02), (0.5, -0.02, 3.9), M["iron"], NEO, bevel=0.02)
    text("NeonMain", "PUBLIC MUSIC FM", 0.38, (0.95, -0.13, 4.0), M["neon_g"], NEO, extrude=0.025, spacing=1.05)
    text("NeonSub", "SIDEWALK SESSIONS  -  FREQ. 0", 0.13, (0.95, -0.13, 3.62), M["neon_p"], NEO, extrude=0.012)
    # neon transformer boxes + cable runs (real neon needs them)
    box("NeonTrafo", (0.26, 0.12, 0.16), (2.95, -0.02, 4.55), M["metal"], NEO, bevel=0.01)
    tube_path("NeonCable", [(2.95, -0.05, 4.47), (2.9, -0.1, 4.38), (2.7, -0.12, 4.36)], 0.008, M["rubber"], NEO, sides=4)
    # vinyl logo
    cyl("LogoVinyl", 0.36, 0.03, (-1.55, -0.14, 3.9), M["vinyl"], NEO, verts=28, rot=X90)
    for k in range(3):
        torus(f"LogoGroove{k}", 0.16 + k * 0.06, 0.004, (-1.55, -0.16, 3.9), M["black_gloss"], NEO, seg=24, rseg=3, rot=X90)
    cyl("LogoLabel", 0.11, 0.035, (-1.55, -0.15, 3.9), M["label_r"], NEO, verts=16, rot=X90)
    torus("LogoNeonRing", 0.4, 0.016, (-1.55, -0.16, 3.9), M["neon_y"], NEO, seg=32, rseg=6, rot=X90)
    # neon tube under the sign
    tube_path("NeonTubeBar", [(-2.9, -0.12, 3.3), (3.0, -0.12, 3.3)], 0.016, M["neon_g"], NEO)
    for x in (-2.9, -1.0, 1.0, 3.0):
        box(f"NeonClip{x}", (0.03, 0.06, 0.05), (x, -0.08, 3.3), M["metal"], NEO, bevel=0)
    # light spill: neon washes the wall / lintel and the sidewalk in front of the shop
    glow("GlowSignWall", "glow_g", 0.7, -0.012, 3.95, 7.6, 2.4, rot=X90)
    glow("GlowSignWalk", "glow_g", 0.5, -2.2, SIDEWALK_Z + 0.012, 8.0, 4.2)
    glow("GlowLogoWall", "glow_p", -1.55, -0.013, 3.9, 1.6, 1.6, rot=X90)
    glow("GlowCafeBox", "glow_w", -3.65, -0.014, 3.75, 1.0, 1.9, rot=X90)
    glow("GlowDoorWalk", "glow_w", 0.0, -1.3, SIDEWALK_Z + 0.014, 7.0, 3.0)


# ================================================================== INTERIOR
def bottle(name, x, y, z, m, h=0.28, r=0.04, c=INT):
    return [cyl(name, r, h * 0.65, (x, y, z + h * 0.325), m, c, verts=8),
            cyl(name + "_Neck", r * 0.35, h * 0.35, (x, y, z + h * 0.65 + h * 0.17), m, c, verts=6)]


def build_interior():
    # back wall neon "0"
    torus("NeonZero", 0.32, 0.025, (-0.6, 4.93, 2.7), M["neon_p"], NEO, seg=28, rseg=6, rot=(R(90), 0, 0))
    torus("NeonZeroIn", 0.2, 0.012, (-0.6, 4.93, 2.7), M["neon_g"], NEO, seg=24, rseg=5, rot=(R(90), 0, 0))
    text("NeonFreq", "FREQ.", 0.22, (-1.6, 4.93, 2.7), M["neon_p"], NEO, extrude=0.01, rot=(R(90), 0, 0))
    glow("GlowBackNeon", "glow_p", -1.0, 4.96, 2.7, 3.0, 1.8, rot=X90)
    # framed record covers
    for i, (x, m) in enumerate([(-3.2, M["poster1"]), (-2.6, M["poster2"]), (-2.0, M["poster3"]), (1.6, M["label_y"])]):
        z = 2.1 + (i % 2) * 0.12
        box(f"Frame{i}", (0.42, 0.03, 0.42), (x, 4.95, z), M["wood_dark"], INT, bevel=0.01, rot=(0, R(random.uniform(-3, 3)), 0))
        box(f"Cover{i}", (0.36, 0.01, 0.36), (x, 4.93, z), m, INT, bevel=0)
        cyl(f"CoverDisc{i}", 0.1, 0.004, (x, 4.92, z), M["rubber"], INT, verts=14, rot=X90)
    # TV (v0.8) hung from the ceiling just inside the shopfront, left of the DJ, facing the street. It sits low enough to
    # be seen under the awning by the street camera and above everyone's head. The lounge shows the YouTube request on
    # it, otherwise the station screen. TV_Screen is a dark glass panel the runtime covers with its own picture.
    tvx, tvy, tvz, tvw, tvh = -1.75, 0.45, 1.97, 1.12, 0.63
    box("TV_Frame", (tvw + 0.05, 0.045, tvh + 0.05), (tvx, tvy + 0.022, tvz), M["black"], INT, bevel=0.01)
    box("TV_Back", (tvw * 0.6, 0.05, tvh * 0.6), (tvx, tvy + 0.065, tvz), M["black"], INT, bevel=0.01)
    box("TV_Chin", (0.14, 0.01, 0.02), (tvx, tvy - 0.002, tvz - tvh / 2 - 0.012), M["chrome"], INT, bevel=0.003)
    box("TV_PowerLED", (0.01, 0.006, 0.008), (tvx + tvw / 2 - 0.04, tvy - 0.002, tvz - tvh / 2 - 0.014), M["led_r"], INT, bevel=0)
    for k in (-1, 1):
        tube_path(f"TV_Rod{k}", [(tvx + k * 0.3, tvy + 0.07, tvz + tvh * 0.3), (tvx + k * 0.3, tvy + 0.07, 4.45)], 0.012, M["iron"], INT, sides=6)
    tv_screen = box("TV_Screen", (tvw, 0.004, tvh), (tvx, tvy - 0.002, tvz), mat("SCREEN_TV", "#05070a", 0.15), INT, bevel=0)
    tv_screen["dyn"] = 1
    # wall clock (hands animated by game time)
    cyl("ClockFace", 0.22, 0.03, (0.4, 4.94, 3.35), M["cream"], INT, verts=24, rot=X90)
    torus("ClockRim", 0.22, 0.02, (0.4, 4.92, 3.35), M["wood_dark"], INT, seg=24, rseg=6, rot=X90)
    for i in range(12):
        a = i / 12 * 2 * math.pi
        box(f"ClockTick{i}", (0.012, 0.005, 0.035), (0.4 + math.sin(a) * 0.18, 4.92, 3.35 + math.cos(a) * 0.18),
            M["rubber"], INT, bevel=0, rot=(0, a, 0))
    hand_h = box("Clock_HourHand", (0.018, 0.006, 0.11), (0, 0, 0.045), M["rubber"], INT, bevel=0)
    hand_m = box("Clock_MinuteHand", (0.012, 0.006, 0.16), (0, 0, 0.07), M["rubber"], INT, bevel=0)
    lgroup("Clock_Hour", (0.4, 4.905, 3.35), INT, [hand_h])
    lgroup("Clock_Minute", (0.4, 4.9, 3.35), INT, [hand_m])

    # pendant lights
    for i, x in enumerate((-2.8, 1.5, 3.0)):
        tube_path(f"PendantCord{i}", [(x, 2.3, 4.45), (x, 2.3, 3.5)], 0.006, M["rubber"], INT)
        cyl(f"PendantShade{i}", 0.05, 0.16, (x, 2.3, 3.42), M["black"], INT, verts=12, r2=0.17)
        sphere(f"PendantBulb{i}", 0.06, (x, 2.3, 3.3), M["pendant"], INT, sub=1)
    empty("LM_Pendant", (0.0, 2.3, 3.2), LGT)
    # wall fan on the back wall (oscillates + spins at runtime)
    wf_blades = [cyl("WallFan_Hub", 0.035, 0.04, (0, 0, 0), M["fan_body"], FAN, verts=10, rot=X90)]
    for k in range(3):
        a = k / 3 * 2 * math.pi
        wf_blades.append(sphere(f"WallFan_Blade{k}", 0.085, (math.cos(a) * 0.1, 0, math.sin(a) * 0.1), M["fan_blade"], FAN, sub=1,
                                scale=(1.05, 0.12, 0.55), rot=(R(15), -a, 0)))
    blades = meta(lgroup("Spin_WallFanBlades", (0, -0.12, 0), FAN, wf_blades), spin=["z", 16.0])
    head_parts = [cyl("WallFan_Motor", 0.055, 0.12, (0, 0.03, 0), M["fan_body"], FAN, verts=12, rot=X90),
                  torus("WallFan_Cage", 0.2, 0.006, (0, -0.12, 0), M["chrome"], FAN, seg=20, rseg=4, rot=X90),
                  torus("WallFan_Cage2", 0.12, 0.005, (0, -0.16, 0), M["chrome"], FAN, seg=16, rseg=4, rot=X90)]
    head = meta(lgroup("Sway_WallFanHead", (3.35, 4.7, 3.45), FAN, head_parts), sway=["y", 0.6, 0.45])
    blades.parent = head
    box("WallFan_Mount", (0.12, 0.2, 0.12), (3.35, 4.88, 3.45), M["fan_body"], FAN, bevel=0.02)

    # -------- bar counter (right): front clad in encaustic tiles, worn wood top
    box("BarBody", (2.3, 0.6, 1.0), (2.6, 2.95, 0.8), M["wood"], FUR, bevel=0.02)
    box("BarTileFront", (2.24, 0.02, 0.86), (2.6, 2.64, 0.8), M["bar_tile"], FUR, bevel=0)
    box("BarTop", (2.45, 0.75, 0.06), (2.6, 2.95, 1.33), M["wood_dark"], FUR, bevel=0.015)
    box("BarKick", (2.3, 0.05, 0.1), (2.6, 2.62, 0.35), M["black"], FUR, bevel=0)
    tube_path("BarFootRail", [(1.45, 2.5, 0.5), (3.75, 2.5, 0.5)], 0.02, M["chrome"], FUR)
    box("BarRag", (0.22, 0.16, 0.015), (3.55, 2.75, 1.37), M["awning_c"], FUR, bevel=0.005, rot=(0, 0, R(14)))
    box("TipJar", (0.1, 0.1, 0.14), (1.6, 2.72, 1.43), M["glass_cup"], FUR, bevel=0.01)
    for k in range(3):
        box(f"TipNote{k}", (0.07, 0.03, 0.002), (1.6, 2.72, 1.38 + k * 0.03), M["poster2"] if k % 2 else M["sticker2"], FUR, bevel=0, rot=(R(70), 0, R(k * 40)))
    # back shelves with bottles (shake with the bass)
    shelf_parts = []
    for s, z in enumerate((1.7, 2.15, 2.6)):
        shelf_parts.append(box(f"Shelf{s}", (2.5, 0.28, 0.04), (0, 0, z - 2.15), M["wood_dark"], INT, bevel=0.01))
        for b in range(9):
            mats = [M["bottle_g"], M["bottle_a"], M["bottle_c"]]
            shelf_parts += bottle(f"Bottle{s}_{b}", -1.1 + b * 0.26 + random.uniform(-0.03, 0.03), -0.02, z - 2.15 + 0.02,
                                  mats[(b + s) % 3], h=random.uniform(0.22, 0.32))
    meta(lgroup("Beat_Shelf", (2.55, 4.82, 2.15), INT, shelf_parts), beat=0.006)
    box("ShelfLED", (2.5, 0.02, 0.02), (2.55, 4.7, 2.95), M["neon_y"], INT, bevel=0)
    glow("GlowShelf", "glow_w", 2.55, 4.94, 2.3, 2.8, 1.6, c=INT, rot=X90)
    # coffee machine
    box("Espresso_Body", (0.5, 0.42, 0.42), (3.25, 3.05, 1.57), M["red"], FUR, bevel=0.04)
    box("Espresso_Top", (0.46, 0.38, 0.04), (3.25, 3.05, 1.8), M["chrome"], FUR, bevel=0.01)
    for k in range(2):
        cyl(f"Espresso_Group{k}", 0.04, 0.06, (3.15 + k * 0.2, 2.82, 1.46), M["chrome"], FUR, verts=10)
        box(f"Espresso_Handle{k}", (0.03, 0.12, 0.02), (3.15 + k * 0.2, 2.74, 1.43), M["black"], FUR, bevel=0.005)
    cyl("Espresso_Gauge", 0.04, 0.01, (3.25, 2.835, 1.68), M["cream"], FUR, verts=12, rot=X90)
    box("Espresso_DripTray", (0.44, 0.16, 0.02), (3.25, 2.8, 1.37), M["inox"], FUR, bevel=0.005)
    empty("FX_Steam_Espresso", (3.25, 2.85, 1.85), LGT)
    # phin filters on cups
    for k in range(3):
        x = 1.75 + k * 0.17
        cyl(f"PhinCup{k}", 0.035, 0.08, (x, 2.85, 1.4), M["glass_cup"], FUR, verts=10)
        cyl(f"Phin{k}", 0.04, 0.05, (x, 2.85, 1.47), M["metal"], FUR, verts=10)
        cyl(f"PhinLid{k}", 0.042, 0.012, (x, 2.85, 1.5), M["metal"], FUR, verts=10)
    empty("FX_Steam_Phin", (1.92, 2.85, 1.55), LGT)
    for k in range(4):
        cyl(f"Glass{k}", 0.033, 0.1, (2.35 + k * 0.08, 3.1, 1.41), M["glass_cup"], FUR, verts=10)
    for k in range(3):
        x = 2.4 + k * 0.1
        cyl(f"PCup{k}", 0.035, 0.12, (x, 2.8, 1.42), M["cup_plastic"], FUR, verts=10, r2=0.042)
        tube_path(f"Straw{k}", [(x, 2.8, 1.38), (x + 0.02, 2.79, 1.56)], 0.005, [M["straw_g"], M["straw_r"], M["straw_g"]][k], FUR)
    cyl("Shaker", 0.035, 0.18, (2.85, 2.82, 1.45), M["chrome"], FUR, verts=12, r2=0.045)
    cyl("Pitcher", 0.05, 0.16, (2.95, 3.12, 1.44), M["inox"], FUR, verts=12)
    cyl("SyrupA", 0.03, 0.2, (1.55, 3.15, 1.46), M["bottle_a"], FUR, verts=8)
    cyl("SyrupB", 0.03, 0.2, (1.62, 3.15, 1.46), M["neon_r"], FUR, verts=8)
    # ice cooler
    box("IceCooler", (0.55, 0.38, 0.38), (1.15, 2.95, 0.5), M["plastic_red"], FUR, bevel=0.03)
    box("IceCoolerLid", (0.57, 0.4, 0.07), (1.15, 2.95, 0.72), M["plastic_white"], FUR, bevel=0.02)
    box("IceCoolerHandle", (0.3, 0.04, 0.03), (1.15, 2.95, 0.77), M["plastic_white"], FUR, bevel=0.01)
    # mini fridge
    box("Fridge", (0.6, 0.55, 1.15), (3.6, 4.5, 0.875), M["black"], FUR, bevel=0.03)
    box("FridgeGlass", (0.5, 0.02, 0.95), (3.6, 4.21, 0.9), M["fridge_light"], FUR, bevel=0)
    for s in range(3):
        for b in range(4):
            cyl(f"FridgeCan{s}_{b}", 0.03, 0.11, (3.42 + b * 0.12, 4.25, 0.55 + s * 0.3),
                [M["plastic_red"], M["neon_g"], M["plastic_yellow"], M["plastic_blue"]][b], FUR, verts=8)
    for k in range(3):
        box(f"FridgeMagnet{k}", (0.06, 0.01, 0.05), (3.42 + k * 0.15, 4.215, 1.42), [M["sticker1"], M["sticker2"], M["poster2"]][k], FUR, bevel=0)
    # bar stools
    for k, x in enumerate((1.9, 3.2)):
        cyl(f"BarStoolSeat{k}", 0.17, 0.05, (x, 2.25, 0.98), M["wood_dark"], FUR, verts=14)
        for a in range(4):
            ang = a * math.pi / 2 + math.pi / 4
            tube_path(f"BarStoolLeg{k}_{a}", [(x + math.cos(ang) * 0.1, 2.25 + math.sin(ang) * 0.1, 0.96),
                                              (x + math.cos(ang) * 0.18, 2.25 + math.sin(ang) * 0.18, 0.3)], 0.012, M["inox"], FUR)
        torus(f"BarStoolRing{k}", 0.15, 0.008, (x, 2.25, 0.55), M["inox"], FUR, seg=12, rseg=4)
        blob(f"BarStoolBlob{k}", x, 2.25, 0.3, 0.55, c=FUR)
    blob("BarBlob", 2.6, 2.6, 0.3, 2.6, 0.6, c=FUR)

    # -------- record shelf (left)
    box("RecordShelf", (1.4, 0.4, 1.6), (-3.2, 4.7, 1.1), M["wood"], FUR, bevel=0.02)
    for r in range(3):
        box(f"RecordShelfCut{r}", (1.3, 0.04, 0.44), (-3.2, 4.49, 0.55 + r * 0.5), M["wood_dark"], FUR, bevel=0)
        for k in range(14):
            m = random.choice([M["poster1"], M["poster2"], M["poster3"], M["rubber"], M["cream"], M["label_y"], M["red_dark"]])
            box(f"Rec{r}_{k}", (0.025, 0.32, 0.38), (-3.8 + k * 0.085, 4.45, 0.55 + r * 0.5), m, FUR, bevel=0,
                rot=(0, R(random.uniform(-6, 6)), 0))
    # cassette radio + small plant on top of the record shelf
    box("Radio", (0.5, 0.18, 0.26), (-3.35, 4.7, 2.03), M["fan_body"], FUR, bevel=0.03)
    for s in (-1, 1):
        cyl(f"RadioSpk{s}", 0.07, 0.01, (-3.35 + s * 0.15, 4.6, 2.02), M["black"], FUR, verts=12, rot=X90)
    cyl("ShelfPot", 0.07, 0.12, (-2.7, 4.7, 1.96), M["terracotta"], PLT, verts=8)
    for k in range(5):
        sphere(f"ShelfPothos{k}", 0.07, (-2.7 + random.uniform(-0.08, 0.08), 4.62, 2.0 - k * 0.12), M["leaf2"], PLT, sub=0,
               scale=(1, 0.5, 0.8))
    # vinyl crate
    box("Crate", (0.42, 0.42, 0.32), (-2.3, 2.1, 0.46), M["plastic_yellow"], FUR, bevel=0.02)
    for k in range(8):
        box(f"CrateRec{k}", (0.32, 0.02, 0.33), (-2.3, 1.95 + k * 0.04, 0.6), random.choice(
            [M["poster1"], M["poster2"], M["poster3"], M["rubber"]]), FUR, bevel=0, rot=(R(-8), 0, 0))
    blob("CrateBlob", -2.3, 2.1, 0.3, 0.7, c=FUR)
    # plant inside
    cyl("IndoorPot", 0.14, 0.3, (-3.6, 3.6, 0.45), M["terracotta"], PLT, verts=10, r2=0.17)
    for k in range(6):
        sphere(f"IndoorLeaf{k}", 0.16, (-3.6 + math.cos(k) * 0.12, 3.6 + math.sin(k) * 0.12, 0.85 + k * 0.05), M["leaf"], PLT,
               sub=1, scale=(0.5, 1.2, 0.15), rot=(R(30), 0, k * 1.1))
    # Ong Dia / Than Tai floor altar by the door (red light, incense, fruit)
    ax, ay = -3.05, 0.55
    box("Altar_Body", (0.5, 0.36, 0.42), (ax, ay, 0.51), M["altar_red"], INT, bevel=0.02)
    box("Altar_Roof", (0.58, 0.42, 0.05), (ax, ay, 0.75), M["gold"], INT, bevel=0.01)
    box("Altar_Back", (0.44, 0.02, 0.36), (ax, ay + 0.15, 0.51), M["gold"], INT, bevel=0)
    sphere("Altar_Figure", 0.07, (ax - 0.08, ay + 0.04, 0.42), M["gold"], INT, sub=1, scale=(1, 0.9, 1.1))
    sphere("Altar_Figure2", 0.06, (ax + 0.09, ay + 0.04, 0.41), M["gold"], INT, sub=1)
    for k in range(3):
        sphere(f"Altar_Fruit{k}", 0.035, (ax - 0.12 + k * 0.07, ay - 0.12, 0.34), M["fruit"], INT, sub=1)
    cyl("Altar_Incense", 0.03, 0.05, (ax + 0.14, ay - 0.1, 0.33), M["gold"], INT, verts=8)
    for k in range(3):
        cyl(f"Altar_Stick{k}", 0.003, 0.22, (ax + 0.13 + k * 0.01, ay - 0.1, 0.45), M["incense"], INT, verts=3)
    for k in range(2):
        sphere(f"Altar_Lamp{k}", 0.025, (ax - 0.17 + k * 0.34, ay - 0.13, 0.66), M["bulb_altar"], INT, sub=1)
    glow("GlowAltar", "glow_r", ax, ay - 0.2, 0.31, 1.2, 0.9, c=INT)
    glow("GlowAltarWall", "glow_r", ax, ay + 0.17, 0.6, 0.9, 0.7, c=INT, rot=X90)


# ================================================================== DJ BOOTH
def build_dj():
    bx, by = -0.6, 1.7
    box("DJ_Booth", (2.0, 0.6, 1.0), (bx, by, 0.8), M["black"], DJ, bevel=0.03)
    box("DJ_Riser", (2.0, 0.85, 0.22), (bx, 2.42, 0.41), M["wood_dark"], DJ, bevel=0.02)
    box("DJ_RiserEdge", (2.0, 0.03, 0.03), (bx, 2.0, 0.51), M["neon_g"], NEO, bevel=0)
    box("DJ_BoothTop", (2.1, 0.7, 0.05), (bx, by, 1.32), M["wood_dark"], DJ, bevel=0.015)
    box("DJ_BoothFront", (1.9, 0.02, 0.8), (bx, by - 0.31, 0.8), M["wood"], DJ, bevel=0)
    text("DJ_BoothLogo", "PUBLIC MUSIC", 0.11, (bx, by - 0.33, 1.08), M["cream"], DJ, extrude=0.004)
    tube_path("DJ_BoothNeon", [(bx - 0.92, by - 0.33, 0.48), (bx + 0.92, by - 0.33, 0.48)], 0.012, M["neon_g"], NEO)
    # stickers + gaffer tape on the booth (years of gigs)
    for i, (x, z, m, a) in enumerate([(-0.75, 0.75, M["sticker1"], 8), (-0.55, 0.62, M["sticker2"], -12), (0.7, 0.8, M["sticker3"], 4),
                                       (0.55, 0.6, M["poster2"], 20), (-0.2, 0.58, M["label_r"], -6)]):
        box(f"BoothSticker{i}", (0.12, 0.004, 0.08), (bx + x, by - 0.325, z), m, DJ, bevel=0, rot=(0, R(a), 0))
    box("BoothTapeX1", (0.2, 0.004, 0.035), (bx + 0.25, by - 0.326, 0.7), M["gaffer"], DJ, bevel=0, rot=(0, R(30), 0))
    box("BoothTapeX2", (0.2, 0.004, 0.035), (bx + 0.25, by - 0.327, 0.7), M["gaffer"], DJ, bevel=0, rot=(0, R(-30), 0))
    blob("BoothBlob", bx, by, 0.3, 2.4, 0.9, c=DJ)
    for side, name in ((-1, "L"), (1, "R")):
        tx = bx + side * 0.6
        box(f"TT_{name}_Plinth", (0.5, 0.4, 0.08), (tx, by, 1.39), M["metal"], DJ, bevel=0.015)
        rec = cyl(f"TT_{name}_Disc", 0.165, 0.012, (0, 0, 0), M["vinyl"], DJ, verts=24)
        lbl = cyl(f"TT_{name}_Label", 0.05, 0.014, (0, 0, 0.001), M["label_r" if side < 0 else "label_y"], DJ, verts=12)
        mark = box(f"TT_{name}_Mark", (0.02, 0.06, 0.004), (0, 0.09, 0.008), M["cream"], DJ, bevel=0)
        lgroup(f"Vinyl_{name}", (tx - 0.04, by, 1.44), DJ, [rec, lbl, mark])
        tube_path(f"TT_{name}_Arm", [(tx + 0.17, by + 0.14, 1.47), (tx + 0.15, by - 0.02, 1.47), (tx + 0.06, by - 0.1, 1.46)],
                  0.006, M["chrome"], DJ)
        cyl(f"TT_{name}_ArmBase", 0.025, 0.03, (tx + 0.17, by + 0.14, 1.45), M["black"], DJ, verts=10)
        box(f"TT_{name}_Pitch", (0.03, 0.12, 0.01), (tx + 0.2, by - 0.08, 1.435), M["black"], DJ, bevel=0)
    # mixer
    box("Mixer_Body", (0.32, 0.38, 0.08), (bx, by, 1.39), M["black_gloss"], DJ, bevel=0.012)
    for row in range(4):
        for col in range(3):
            cyl(f"MixerKnob{row}_{col}", 0.016, 0.02, (bx - 0.09 + col * 0.09, by + 0.13 - row * 0.055, 1.44), M["cream"], DJ, verts=8)
    for col in range(2):
        box(f"MixerFader{col}", (0.02, 0.03, 0.02), (bx - 0.05 + col * 0.1, by - 0.13, 1.44), M["neon_g"], DJ, bevel=0)
    box("MixerXfade", (0.04, 0.02, 0.02), (bx, by - 0.165, 1.44), M["cream"], DJ, bevel=0)
    for k in range(8):
        box(f"MixerLED{k}", (0.012, 0.008, 0.006), (bx + 0.13, by + 0.12 - k * 0.02, 1.435),
            M["led"] if k > 1 else M["led_r"], DJ, bevel=0)
    # laptop on stand
    lx = bx - 0.92
    box("LaptopStand", (0.04, 0.2, 0.1), (lx, by + 0.1, 1.4), M["metal"], DJ, bevel=0.005, rot=(R(-20), 0, R(25)))
    box("LaptopBase", (0.34, 0.24, 0.015), (lx, by + 0.1, 1.46), M["metal"], DJ, bevel=0.004, rot=(R(-10), 0, R(25)))
    box("LaptopLid", (0.34, 0.012, 0.23), (lx + 0.05, by + 0.22, 1.58), M["metal"], DJ, bevel=0.004, rot=(R(-12), 0, R(25)))
    box("Laptop_Screen", (0.31, 0.004, 0.2), (lx + 0.05, by + 0.212, 1.58), M["screen"], DJ, bevel=0, rot=(R(-12), 0, R(25)))
    box("LaptopSticker", (0.06, 0.004, 0.06), (lx + 0.05, by + 0.232, 1.6), M["sticker1"], DJ, bevel=0, rot=(R(-12), 0, R(25)))
    # pad controller
    box("Controller", (0.3, 0.22, 0.03), (bx + 0.92, by + 0.05, 1.36), M["black_gloss"], DJ, bevel=0.008, rot=(0, 0, R(-8)))
    for i in range(4):
        for j in range(2):
            box(f"Pad{i}_{j}", (0.05, 0.05, 0.01), (bx + 0.83 + i * 0.06, by + 0.01 + j * 0.07, 1.38),
                M["neon_p"] if (i + j) % 2 else M["led"], DJ, bevel=0.003)
    # headphones lying on booth + a half-finished iced coffee
    torus("BoothHeadphoneBand", 0.08, 0.01, (bx - 0.6, by + 0.2, 1.47), M["rubber"], DJ, seg=16, rseg=4, arc=0.55)
    for k in (-1, 1):
        cyl(f"BoothHeadphoneCup{k}", 0.045, 0.03, (bx - 0.6 + k * 0.08, by + 0.2, 1.46), M["rubber"], DJ, verts=12)
    cyl("BoothCoffee", 0.034, 0.11, (bx + 0.32, by + 0.25, 1.4), M["cup_plastic"], DJ, verts=10, r2=0.04)
    cyl("BoothCoffeeIn", 0.03, 0.06, (bx + 0.32, by + 0.25, 1.38), M["milk_coffee"], DJ, verts=10)
    # cables from the booth: taped to the floor
    for k in range(3):
        tube_path(f"BoothCable{k}", [(bx + 0.9, by + 0.25, 1.3), (bx + 1.05, by + 0.3, 0.9), (bx + 1.1 + k * 0.05, by + 0.2, 0.31),
                                     (bx + 1.6 + k * 0.05, by - 0.3, 0.31), (bx + 2.6, -0.1, 0.31)], 0.007, M["rubber"], DJ, sides=4)
    for k in range(3):
        box(f"FloorTape{k}", (0.22, 0.08, 0.003), (bx + 1.4 + k * 0.4, by - 0.2 - k * 0.35, 0.302), M["gaffer"], DJ, bevel=0,
            rot=(0, 0, R(45)))
    # microphone on stand
    mx, my = bx + 1.25, by - 0.2
    cyl("MicBase", 0.14, 0.03, (mx, my, 0.32), M["black"], DJ, verts=14)
    cyl("MicPole", 0.012, 1.15, (mx, my, 0.9), M["chrome"], DJ, verts=8)
    tube_path("MicBoom", [(mx, my, 1.45), (mx - 0.25, my - 0.12, 1.55)], 0.009, M["chrome"], DJ)
    cyl("MicBody", 0.02, 0.12, (mx - 0.3, my - 0.14, 1.57), M["black"], DJ, verts=10, rot=(R(70), 0, R(60)))
    sphere("MicHead", 0.032, (mx - 0.35, my - 0.17, 1.6), M["metal"], DJ, sub=1)
    # disco ball
    tube_path("DiscoRod", [(bx, 2.0, 4.4), (bx, 2.0, 4.12)], 0.008, M["chrome"], DJ)
    db = sphere("DiscoBallMesh", 0.22, (0, 0, 0), M["disco"], DJ, sub=2)
    lgroup("DiscoBall", (bx, 2.0, 3.9), DJ, [db])
    empty("Spot_DJ", (bx, 2.3, 0.3), LGT)
    empty("Spot_Bar", (2.6, 3.6, 0.3), LGT)
    empty("Spot_Door", (0.0, -0.75, 0.15), LGT)
    empty("Spot_Neighbor", (-5.6, -1.1, 0.15), LGT, rot=(0, 0, R(-60)))
    empty("Spot_Takeaway", (1.2, -4.75, 0.0), LGT, rot=(0, 0, R(90)))


# ================================================================== SPEAKERS
def speaker(name, x, y, pro=False, parent_coll=SPK):
    h = 1.25 if pro else 0.95
    w = 0.62 if pro else 0.54
    parts = []
    parts.append(box(name + "_Stand", (w * 0.8, 0.4, 0.14), (x, y, 0.22), M["black"], parent_coll, bevel=0.02))
    parts.append(box(name + "_Cab", (w, 0.5, h), (x, y, 0.29 + h / 2), M["red" if not pro else "black_gloss"], parent_coll, bevel=0.04, seg=2))
    parts.append(box(name + "_Baffle", (w - 0.08, 0.02, h - 0.08), (x, y - 0.25, 0.29 + h / 2), M["red_dark" if not pro else "red"], parent_coll, bevel=0.01))
    for cx in (-1, 1):
        for cz in (-1, 1):
            parts.append(box(f"{name}_Corner{cx}{cz}", (0.07, 0.52, 0.07),
                             (x + cx * (w / 2 - 0.02), y, 0.29 + h / 2 + cz * (h / 2 - 0.02)), M["metal"], parent_coll, bevel=0.01))
    parts.append(box(name + "_Port", (w * 0.6, 0.03, 0.05), (x, y - 0.26, 0.38), M["black"], parent_coll, bevel=0.01))
    woofers = [0.29 + 0.36] if not pro else [0.29 + 0.33, 0.29 + 0.8]
    for i, wz in enumerate(woofers):
        parts.append(torus(f"{name}_WooferRim{i}", 0.2, 0.025, (x, y - 0.27, wz), M["black"], parent_coll, seg=20, rseg=5, rot=X90))
        cone = cyl(f"{name}_WooferCone{i}", 0.19, 0.06, (0, 0, 0), M["cone"], parent_coll, verts=18, r2=0.06, rot=(R(-90), 0, 0))
        cap = sphere(f"{name}_WooferCap{i}", 0.055, (0, -0.03, 0), M["black_gloss"], parent_coll, sub=1, scale=(1, 0.5, 1))
        parts.append(lgroup(f"Woofer_{name}_{i}", (x, y - 0.25, wz), parent_coll, [cone, cap]))
    tz = 0.29 + h - 0.16
    parts.append(torus(f"{name}_TweeterRim", 0.065, 0.012, (x, y - 0.27, tz), M["metal"], parent_coll, seg=16, rseg=4, rot=X90))
    tw = cyl(f"{name}_TweeterDome", 0.055, 0.03, (0, 0, 0), M["cone"], parent_coll, verts=14, r2=0.02, rot=(R(-90), 0, 0))
    parts.append(lgroup(f"Tweeter_{name}", (x, y - 0.26, tz), parent_coll, [tw]))
    parts.append(box(name + "_Handle", (0.03, 0.18, 0.06), (x + (w / 2 + 0.015) * (1 if x > 0 else -1), y, 0.29 + h * 0.75),
                     M["black"], parent_coll, bevel=0.01))
    parts.append(box(name + "_Badge", (0.1, 0.01, 0.03), (x, y - 0.265, 0.29 + h - 0.06), M["chrome"], parent_coll, bevel=0))
    # stickers + tape on the cabinet side
    parts.append(box(name + "_Sticker", (0.004, 0.12, 0.09), (x + (w / 2 + 0.002) * (1 if x > 0 else -1), y - 0.05, 0.6), M["sticker1"], parent_coll, bevel=0))
    parts.append(box(name + "_Tape", (0.004, 0.25, 0.04), (x + (w / 2 + 0.003) * (1 if x > 0 else -1), y + 0.05, 0.8), M["gaffer"], parent_coll, bevel=0))
    parts.append(blob(name + "_Blob", x, y, SIDEWALK_Z, w + 0.35, 0.8, c=parent_coll))
    return group(name, (x, y, 0), parent_coll, parts)


def build_speakers():
    speaker("Speaker_L", -3.3, -0.7)
    speaker("Speaker_R", 3.3, -0.7)
    speaker("UPG_SpeakerPro_L", -3.3, -0.7, pro=True, parent_coll=UPG)
    speaker("UPG_SpeakerPro_R", 3.3, -0.7, pro=True, parent_coll=UPG)
    for s in (-1, 1):
        tube_path(f"SpeakerCable{s}", [(s * 3.3, -0.5, 0.3), (s * 3.2, -0.45, 0.17), (s * 2.6, -0.3, 0.17), (s * 2.0, 0.0, 0.32)], 0.01, M["rubber"], SPK)
        box(f"SpeakerCableTape{s}", (0.2, 0.07, 0.003), (s * 2.6, -0.3, SIDEWALK_Z + 0.012), M["gaffer"], SPK, bevel=0)


# ================================================================== FANS
def fan(name, x, y, yaw, cname=FAN):
    parts = []
    parts.append(cyl(name + "_Base", 0.2, 0.05, (x, y, 0.175), M["fan_body"], cname, verts=16))
    parts.append(cyl(name + "_Pole", 0.018, 0.95, (x, y, 0.67), M["chrome"], cname, verts=8))
    parts.append(cyl(name + "_PoleTop", 0.024, 0.15, (x, y, 1.14), M["fan_body"], cname, verts=8))
    parts.append(blob(name + "_Blob", x, y, SIDEWALK_Z, 0.7, c=cname))
    root = group(name, (x, y, 0), cname, parts, rot=(0, 0, 0))
    head_parts = []
    head_parts.append(cyl(name + "_Motor", 0.06, 0.16, (0, 0.1, 0), M["fan_body"], cname, verts=12, rot=X90))
    head_parts.append(sphere(name + "_MotorBack", 0.065, (0, 0.18, 0), M["fan_body"], cname, sub=1, scale=(1, 0.8, 1)))
    for k, ry in enumerate((-0.04, -0.12)):
        head_parts.append(torus(f"{name}_CageRing{k}", 0.24, 0.006, (0, ry, 0), M["chrome"], cname, seg=24, rseg=4, rot=X90))
    for k in range(12):
        a = k / 12 * 2 * math.pi
        head_parts.append(tube_path(f"{name}_Spoke{k}", [(0, -0.15, 0), (math.cos(a) * 0.12, -0.15, math.sin(a) * 0.12),
                                                         (math.cos(a) * 0.24, -0.12, math.sin(a) * 0.24),
                                                         (math.cos(a) * 0.24, 0.0, math.sin(a) * 0.24)], 0.003, M["chrome"], cname, sides=4))
    head_parts.append(cyl(name + "_Badge", 0.04, 0.01, (0, -0.155, 0), M["neon_g"], cname, verts=12, rot=X90))
    blades = [cyl(name + "_Hub", 0.04, 0.04, (0, 0, 0), M["fan_body"], cname, verts=10, rot=X90)]
    for k in range(3):
        a = k / 3 * 2 * math.pi
        blades.append(sphere(f"{name}_Blade{k}", 0.1, (math.cos(a) * 0.12, 0, math.sin(a) * 0.12), M["fan_blade"], cname,
                             sub=1, scale=(1.05, 0.12, 0.55), rot=(R(15), -a, 0)))
    bl = lgroup(name + "_Blades", (0, -0.07, 0), cname, blades)
    head_parts.append(bl)
    head = group(name + "_Head", (0, 0, 1.25), cname, [])
    head.parent = root
    for p in head_parts:
        p.parent = head
    bl.parent = head
    root.rotation_euler = (0, 0, yaw)
    return root


def build_fans():
    fan("Fan_L", -4.55, -2.2, R(-70))
    fan("Fan_R", 4.55, -2.2, R(70))


# ================================================================== SIDEWALK FURNITURE
def plastic_stool(name, x, y, m, cname=FUR, z0=0.0, yaw=45):
    cyl(name + "_Top", 0.155, 0.03, (x, y, 0.42 + z0), m, cname, verts=14)
    cyl(name + "_Body", 0.13, 0.22, (x, y, 0.3 + z0), m, cname, verts=4, r2=0.15, rot=(0, 0, R(yaw)))
    torus(name + "_Ring", 0.16, 0.012, (x, y, 0.2 + z0), m, cname, seg=4, rseg=4, rot=(0, 0, R(yaw)))
    for a in range(4):
        ang = a * math.pi / 2 + R(yaw)
        box(f"{name}_Leg{a}", (0.05, 0.05, 0.08), (x + math.cos(ang) * 0.15, y + math.sin(ang) * 0.15, 0.19 + z0), m, cname, bevel=0.01)


def inox_stool(name, x, y, cname):
    cyl(name + "_Top", 0.16, 0.03, (x, y, 0.47), M["inox"], cname, verts=16)
    for a in range(4):
        ang = a * math.pi / 2 + math.pi / 4
        tube_path(f"{name}_Leg{a}", [(x + math.cos(ang) * 0.1, y + math.sin(ang) * 0.1, 0.46),
                                     (x + math.cos(ang) * 0.17, y + math.sin(ang) * 0.17, 0.15)], 0.01, M["inox"], cname)
    torus(name + "_Ring", 0.14, 0.006, (x, y, 0.28), M["inox"], cname, seg=12, rseg=4)
    blob(name + "_Blob", x, y, SIDEWALK_Z, 0.5, c=cname)


def table(name, x, y, cname=FUR, m=None):
    cyl(name + "_Top", 0.34, 0.03, (x, y, 0.56), m or M["inox"], cname, verts=20)
    torus(name + "_Rim", 0.34, 0.012, (x, y, 0.56), m or M["inox"], cname, seg=20, rseg=4)
    cyl(name + "_Pole", 0.025, 0.4, (x, y, 0.35), M["inox"], cname, verts=8)
    for a in range(4):
        ang = a * math.pi / 2
        box(f"{name}_Foot{a}", (0.22, 0.03, 0.02), (x + math.cos(ang) * 0.11, y + math.sin(ang) * 0.11, 0.16), M["inox"], cname,
            bevel=0, rot=(0, 0, ang))
    # table clutter: napkin box, toothpick jar, iced-tea pitcher (tra da)
    box(name + "_Napkins", (0.09, 0.05, 0.08), (x + 0.15, y + 0.1, 0.615), M["plastic_blue"], cname, bevel=0.01)
    box(name + "_Tissue", (0.07, 0.03, 0.05), (x + 0.15, y + 0.1, 0.67), M["paper"], cname, bevel=0)
    cyl(name + "_TeaPot", 0.06, 0.12, (x - 0.15, y + 0.12, 0.635), M["plastic_yellow"], cname, verts=10, r2=0.055)
    cyl(name + "_TeaPotLid", 0.035, 0.03, (x - 0.15, y + 0.12, 0.71), M["plastic_yellow"], cname, verts=8)
    cyl(name + "_Toothpick", 0.018, 0.05, (x + 0.02, y + 0.18, 0.6), M["glass_cup"], cname, verts=6)
    blob(name + "_Blob", x, y, SIDEWALK_Z, 1.0, c=cname)
    empty(name + "_Spot", (x, y, 0.575), LGT)


def build_furniture():
    tables = [("Table_1", -2.2, -2.2), ("Table_2", 0.1, -2.55), ("Table_3", 2.3, -2.2)]
    for n, x, y in tables:
        table(n, x, y)
    seat_defs = [(-2.75, -1.75, 0), (-1.65, -1.75, 0), (-2.2, -2.85, 0),
                 (-0.45, -2.1, 1), (0.65, -2.1, 1),
                 (1.75, -1.75, 2), (2.85, -1.75, 2), (2.3, -2.85, 2)]
    stool_cols = [M["plastic_red"], M["plastic_blue"], M["plastic_red"], M["plastic_green"], M["plastic_blue"],
                  M["plastic_red"], M["plastic_yellow"], M["plastic_blue"]]
    for i, (x, y, t) in enumerate(seat_defs):
        plastic_stool(f"Stool_{i + 1}", x, y, stool_cols[i], yaw=45 + random.uniform(-12, 12))
        blob(f"Stool_{i + 1}_Blob", x, y, SIDEWALK_Z, 0.5)
        tx, ty = tables[t][1], tables[t][2]
        yaw = math.atan2(tx - x, -(ty - y))
        empty(f"Seat_{i + 1:02d}", (x, y, 0.44), LGT, rot=(0, 0, yaw))
    table("UPG_Table4", 5.7, -2.3, cname=UPG)
    for i, (x, y) in enumerate([(5.15, -1.9), (6.25, -1.9)]):
        inox_stool(f"UPG_Inox_{i}", x, y, UPG)
        yaw = math.atan2(5.7 - x, -(-2.3 - y))
        empty(f"Seat_{9 + i:02d}", (x, y, 0.49), LGT, rot=(0, 0, yaw))
    inox_stool("InoxWall_1", -5.2, -0.5, FUR)
    inox_stool("InoxWall_2", 5.3, -0.45, FUR)
    # stack of spare plastic stools against the wall
    for k in range(6):
        plastic_stool(f"StoolStack{k}", -4.55, -0.85, [M["plastic_red"], M["plastic_blue"]][k % 2], z0=k * 0.06)
    blob("StoolStackBlob", -4.55, -0.85, SIDEWALK_Z, 0.55)
    # big iced-tea jug on a stool by the door (tra da mien phi)
    plastic_stool("TeaJugStool", 3.75, -0.6, M["plastic_blue"])
    cyl("TeaJug", 0.14, 0.32, (3.75, -0.6, 0.6), M["plastic_yellow"], FUR, verts=12)
    cyl("TeaJugLid", 0.12, 0.04, (3.75, -0.6, 0.78), M["plastic_red"], FUR, verts=12)
    cyl("TeaJugTap", 0.015, 0.05, (3.75, -0.75, 0.5), M["plastic_white"], FUR, verts=6, rot=X90)
    blob("TeaJugBlob", 3.75, -0.6, SIDEWALK_Z, 0.55)
    # A-frame chalk menu (Vietnamese, hand-lettered)
    for k, s in enumerate((-1, 1)):
        box(f"MenuBoard{k}", (0.6, 0.03, 0.85), (-3.9, -3.78 + s * 0.12, 0.6), M["wood"], FUR, bevel=0.01, rot=(R(s * 12), 0, 0))
    box("MenuChalk", (0.52, 0.01, 0.75), (-3.9, -3.92, 0.61), M["chalk"], FUR, bevel=0, rot=(R(-12), 0, 0))
    text("MenuText", "MENU\nđen đá 25k\nsữa đá 30k\nbạc xỉu 35k\ncold brew 45k\ntrà đào 40k\nTẦN SỐ 0 65k", 0.05,
         (-3.9, -3.935, 0.62), M["chalk_txt"], FUR, extrude=0, rot=(R(78), 0, 0), font="bold")
    blob("MenuBlob", -3.9, -3.78, SIDEWALK_Z, 0.8, 0.5)
    # trash bin + beer crate
    cyl("TrashBin", 0.17, 0.5, (-4.95, -3.6, 0.4), M["plastic_green"], FUR, verts=12, r2=0.2)
    cyl("TrashLid", 0.21, 0.04, (-4.95, -3.6, 0.67), M["plastic_green"], FUR, verts=12)
    blob("TrashBlob", -4.95, -3.6, SIDEWALK_Z, 0.6)
    box("BeerCrate", (0.45, 0.32, 0.28), (4.1, -0.35, 0.29), M["plastic_red"], FUR, bevel=0.02)
    for i in range(6):
        bottle(f"CrateBottle{i}", 3.95 + (i % 3) * 0.14, -0.42 + (i // 3) * 0.13, 0.32, M["bottle_g"], h=0.28, r=0.03, c=FUR)
    blob("CrateBeerBlob", 4.1, -0.35, SIDEWALK_Z, 0.65, 0.5)


# ================================================================== PLANTS
def tropical_plant(name, x, y, scale=1.0, cname=PLT):
    cyl(name + "_Pot", 0.24 * scale, 0.5 * scale, (x, y, 0.15 + 0.25 * scale), M["terracotta"], cname, verts=12, r2=0.3 * scale)
    torus(name + "_PotRim", 0.3 * scale, 0.025 * scale, (x, y, 0.15 + 0.5 * scale), M["terracotta"], cname, seg=12, rseg=4)
    cyl(name + "_Soil", 0.28 * scale, 0.02, (x, y, 0.15 + 0.48 * scale), M["soil"], cname, verts=12)
    blob(name + "_Blob", x, y, SIDEWALK_Z, 0.9 * scale + 0.2, c=cname)
    leaves = []
    for k in range(9):
        a = k / 9 * 2 * math.pi + random.uniform(-0.2, 0.2)
        h = random.uniform(0.6, 1.3) * scale
        tip = (math.cos(a) * 0.45 * scale, math.sin(a) * 0.45 * scale, h)
        leaves.append(tube_path(f"{name}_Stem{k}", [(0, 0, 0), (tip[0] * 0.5, tip[1] * 0.5, h * 0.7), tip], 0.012 * scale,
                                M["leaf"], cname, sides=4))
        leaves.append(sphere(f"{name}_Leaf{k}", 0.22 * scale, tip, M["leaf"] if k % 2 else M["leaf2"], cname, sub=1,
                             scale=(1.3, 0.55, 0.08), rot=(R(random.uniform(-35, 35)), R(random.uniform(-30, 30)), a)))
    g = group(f"PlantLeaves_{name}", (x, y, 0.15 + 0.48 * scale), cname, [])
    for l in leaves:
        l.parent = g


def street_tree(name, x, y):
    cyl(name + "_Trunk", 0.18, 4.2, (x, y, 2.2), M["trunk"], PLT, verts=8, r2=0.12)
    cyl(name + "_Whitewash", 0.185, 1.1, (x, y, 0.75), M["whitewash"], PLT, verts=8, r2=0.17)  # lime-painted base
    box(name + "_Guard", (0.9, 0.9, 0.12), (x, y, 0.2), M["curb"], PLT, bevel=0.02)
    cyl(name + "_Soil", 0.38, 0.02, (x, y, 0.27), M["soil"], PLT, verts=12)
    tube_path(name + "_Branch1", [(x, y, 3.2), (x + 0.9, y + 0.3, 4.3)], 0.06, M["trunk"], PLT)
    tube_path(name + "_Branch2", [(x, y, 3.6), (x - 0.8, y - 0.2, 4.6)], 0.05, M["trunk"], PLT)
    blob(name + "_Blob", x, y, SIDEWALK_Z, 1.6)
    blobs = []
    for k in range(22):
        a = random.uniform(0, 2 * math.pi)
        rr = random.uniform(0.2, 1.4)
        zz = random.uniform(-0.5, 0.8)
        top = zz > 0.2
        blobs.append(sphere(f"{name}_Canopy{k}", random.uniform(0.45, 0.75),
                            (math.cos(a) * rr * 1.2, math.sin(a) * rr * 0.6, zz),
                            M["leaf2"] if top else M["leaf"], PLT, sub=2, smooth=True, scale=(1, 1, 0.8)))
    g = group(f"TreeCanopy_{name}", (x, y, 4.8), PLT, [])
    for b in blobs:
        b.parent = g


def street_shrine(x, y):
    """Tiny roadside shrine at the tree base (mieu nho) with incense and a red bulb."""
    box("Shrine_Base", (0.3, 0.25, 0.3), (x, y, 0.31), M["cement"], ENV, bevel=0.02)
    box("Shrine_House", (0.28, 0.22, 0.24), (x, y, 0.58), M["altar_red"], ENV, bevel=0.01)
    box("Shrine_Roof", (0.36, 0.3, 0.04), (x, y, 0.72), M["gold"], ENV, bevel=0.01, rot=(R(6), 0, 0))
    sphere("Shrine_Lamp", 0.025, (x, y - 0.12, 0.62), M["bulb_altar"], ENV, sub=1)
    for k in range(3):
        cyl(f"Shrine_Stick{k}", 0.003, 0.18, (x - 0.05 + k * 0.05, y - 0.14, 0.53), M["incense"], ENV, verts=3)
    glow("GlowShrine", "glow_r", x, y - 0.25, SIDEWALK_Z + 0.013, 0.9, 0.7, c=ENV)


def build_plants():
    tropical_plant("PotL", -4.6, -0.45)
    tropical_plant("PotR", 4.6, -0.45, 0.9)
    tropical_plant("PotSmallL", -4.0, -0.3, 0.55)
    street_tree("TreeL", -9.5, -3.5)
    street_tree("TreeR", 11.5, -3.5)
    street_shrine(-9.5, -2.85)
    tropical_plant("UPG_PlantA", -1.2, -0.65, 0.6, cname=UPG)
    tropical_plant("UPG_PlantB", 1.3, -0.65, 0.6, cname=UPG)
    tropical_plant("UPG_PlantC", 3.95, -3.82, 0.7, cname=UPG)
    for k in range(5):
        x = -3.6 + k * 1.8
        cyl(f"UPG_HangPot{k}", 0.09, 0.14, (x, -1.38, 2.7), M["terracotta"], UPG, verts=8, r2=0.11)
        tube_path(f"UPG_HangCord{k}", [(x, -1.38, 2.97), (x, -1.38, 2.77)], 0.004, M["rubber"], UPG)
        for j in range(4):
            sphere(f"UPG_Vine{k}_{j}", 0.06, (x + random.uniform(-0.08, 0.08), -1.38, 2.6 - j * 0.09), M["leaf2"], UPG, sub=1,
                   scale=(1, 0.5, 1.4))


# ================================================================== VIETNAMESE STREET PROPS
def scooter(name, x, y, yaw, body_m, helmet_m=None, z=SIDEWALK_Z):
    """Generic parked step-through scooter (no branding). Modelled facing -Y then rotated."""
    parts = []
    for k, wy in enumerate((-0.62, 0.55)):
        parts.append(cyl(f"{name}_Tyre{k}", 0.24, 0.09, (0, wy, 0.24), M["tyre"], ENV, verts=14, rot=(0, R(90), 0)))
        parts.append(cyl(f"{name}_Rim{k}", 0.13, 0.1, (0, wy, 0.24), M["metal"], ENV, verts=10, rot=(0, R(90), 0)))
    parts.append(box(f"{name}_Floor", (0.3, 0.6, 0.08), (0, -0.05, 0.32), M["rubber"], ENV, bevel=0.02))
    parts.append(box(f"{name}_Rear", (0.34, 0.75, 0.38), (0, 0.42, 0.55), body_m, ENV, bevel=0.1, seg=2))
    parts.append(box(f"{name}_Seat", (0.3, 0.65, 0.09), (0, 0.38, 0.79), M["seat_vinyl"], ENV, bevel=0.04))
    parts.append(box(f"{name}_Front", (0.32, 0.22, 0.75), (0, -0.48, 0.65), body_m, ENV, bevel=0.08, seg=2, rot=(R(-12), 0, 0)))
    parts.append(box(f"{name}_Fender", (0.2, 0.4, 0.08), (0, -0.62, 0.5), body_m, ENV, bevel=0.03))
    parts.append(cyl(f"{name}_Stem", 0.025, 0.45, (0, -0.55, 0.98), M["metal"], ENV, verts=6, rot=(R(-12), 0, 0)))
    parts.append(box(f"{name}_Bar", (0.62, 0.05, 0.05), (0, -0.6, 1.17), M["black"], ENV, bevel=0.015))
    parts.append(box(f"{name}_Head", (0.24, 0.14, 0.14), (0, -0.66, 1.13), body_m, ENV, bevel=0.05))
    for s in (-1, 1):
        parts.append(cyl(f"{name}_MirrorStem{s}", 0.008, 0.2, (s * 0.24, -0.6, 1.27), M["metal"], ENV, verts=4))
        parts.append(cyl(f"{name}_Mirror{s}", 0.05, 0.015, (s * 0.26, -0.6, 1.38), M["chrome"], ENV, verts=10, rot=X90))
    parts.append(sphere(f"{name}_Lamp", 0.05, (0, -0.74, 1.12), M["cream"], ENV, sub=1, scale=(1, 0.5, 0.7)))
    parts.append(box(f"{name}_Plate", (0.18, 0.01, 0.1), (0, 0.8, 0.45), M["plastic_white"], ENV, bevel=0))
    parts.append(box(f"{name}_Stand", (0.03, 0.03, 0.25), (0.12, 0.1, 0.12), M["metal"], ENV, bevel=0, rot=(0, R(25), 0)))
    if helmet_m:
        parts.append(sphere(f"{name}_Helmet", 0.14, (0.27, -0.6, 1.25), helmet_m, ENV, sub=1, scale=(1, 1.05, 0.8)))
    parts.append(blob(f"{name}_Blob", 0, 0, 0.0, 0.85, 1.9, c=ENV))
    g = group(name, (x, y, z), ENV, [])
    for p in parts:
        p.parent = g
    g.rotation_euler = (0, 0, yaw)
    g["dyn"] = 0
    return g


def banh_mi_cart(x, y):
    """Street-food cart with a glass display case and a glowing tube lamp (BANH MI)."""
    box("Cart_Body", (1.3, 0.6, 0.7), (x, y, 0.62), M["inox"], ENV, bevel=0.02)
    box("Cart_Case", (1.2, 0.5, 0.5), (x, y, 1.22), M["glass_cup"], ENV, bevel=0.01)
    box("Cart_CaseTop", (1.26, 0.56, 0.04), (x, y, 1.49), M["inox"], ENV, bevel=0.01)
    for k in range(8):
        sphere(f"Cart_Bread{k}", 0.08, (x - 0.45 + k * 0.13, y + 0.05, 1.04), M["wood_light"], ENV, sub=1, scale=(1.8, 0.6, 0.6))
    box("Cart_Lamp", (1.0, 0.04, 0.03), (x, y - 0.1, 1.46), M["lamp_cart"], ENV, bevel=0)
    box("Cart_Sign", (1.2, 0.02, 0.24), (x, y - 0.305, 0.75), M["plastic_white"], ENV, bevel=0.005)
    text("Cart_SignTxt", "BÁNH MÌ", 0.15, (x, y - 0.32, 0.75), M["flag1"], ENV, extrude=0, font="black")
    for s in (-1, 1):
        cyl(f"Cart_Wheel{s}", 0.17, 0.05, (x + s * 0.5, y + 0.25, 0.33), M["tyre"], ENV, verts=12, rot=(R(90), 0, 0))
    box("Cart_Board", (0.5, 0.35, 0.03), (x + 0.4, y, 1.52), M["wood_light"], ENV, bevel=0.005)
    cyl("Cart_Gas", 0.12, 0.42, (x - 0.5, y + 0.1, 0.4), M["flag1"], ENV, verts=10)
    glow("GlowCart", "glow_c", x, y - 0.6, SIDEWALK_Z + 0.013, 2.0, 1.4, c=ENV)
    glow("GlowCartCase", "glow_c", x, y - 0.27, 1.22, 1.4, 0.7, c=ENV, rot=X90)
    blob("CartBlob", x, y, SIDEWALK_Z, 1.8, 1.0, c=ENV)
    plastic_stool("CartStool", x + 1.0, y - 0.2, M["plastic_red"], cname=ENV)
    # the vendor's sleeping cat on a stool, tail swaying
    plastic_stool("CatStool", x - 1.05, y - 0.15, M["plastic_blue"], cname=ENV)
    sphere("Cat_Body", 0.13, (x - 1.05, y - 0.15, 0.55), M["cat"], ENV, sub=2, scale=(1.3, 0.9, 0.6))
    sphere("Cat_Head", 0.075, (x - 0.9, y - 0.22, 0.6), M["cat"], ENV, sub=2)
    for s in (-1, 1):
        cyl(f"Cat_Ear{s}", 0.025, 0.05, (x - 0.89, y - 0.22 + s * 0.04, 0.67), M["cat"], ENV, verts=4, r2=0.0)
    sphere("Cat_Chest", 0.05, (x - 0.95, y - 0.27, 0.53), M["cat_w"], ENV, sub=1)
    tail = [sphere(f"Cat_Tail{k}", 0.025, (-k * 0.05, -0.02 * k, -0.01 * k), M["cat"], ENV, sub=1) for k in range(5)]
    meta(lgroup("Sway_CatTail", (x - 1.2, y - 0.1, 0.52), ENV, tail), sway=["y", 0.5, 1.4])


def build_street_props():
    # electric pole with Saigon-style tangled wires + ward loudspeaker (loa phuong)
    px, py = -6.4, -3.75
    cyl("Pole", 0.17, 8.5, (px, py, 4.3), M["concrete"], ENV, verts=8, r2=0.11)
    box("PoleArm", (1.6, 0.12, 0.12), (px, py, 7.6), M["concrete"], ENV, bevel=0.01)
    for k in (-0.6, 0, 0.6):
        cyl(f"Insulator{k}", 0.04, 0.12, (px + k, py, 7.72), M["cream"], ENV, verts=8)
    box("Transformer", (0.5, 0.45, 0.8), (px, py + 0.32, 6.4), M["shutter"], ENV, bevel=0.04)
    cyl("TransformerTop", 0.08, 0.1, (px, py + 0.32, 6.86), M["black"], ENV, verts=8)
    for s in (-1, 1):
        cyl(f"LoaPhuong{s}", 0.05, 0.45, (px + s * 0.25, py - 0.1, 5.2), M["metal"], ENV, verts=10, r2=0.2,
            rot=(R(80), 0, R(s * 35)))
    box("LoaBracket", (0.6, 0.05, 0.05), (px, py - 0.05, 5.2), M["metal"], ENV, bevel=0)
    for k in range(6):
        box(f"PoleAd{k}", (0.28, 0.01, 0.2), (px + random.uniform(-0.05, 0.05), py - 0.17, 1.0 + k * 0.28),
            random.choice([M["paper"], M["sticker1"], M["poster2"], M["sticker3"]]), ENV, bevel=0, rot=(0, R(random.uniform(-8, 8)), 0))
    text("PoleAdTxt", "CHO THUÊ\nPHÒNG", 0.045, (px, py - 0.18, 1.56), M["flag1"], ENV, extrude=0, font="black")
    blob("PoleBlob", px, py, SIDEWALK_Z, 0.8)
    cable = M["rubber"]
    wires = [
        ((px, py, 7.4), (-4.0, 0.0, 4.6), 0.5), ((px, py, 7.2), (-4.0, 0.0, 4.5), 0.7),
        ((px, py, 7.7), (12.0, -3.7, 7.5), 0.9), ((px, py, 7.0), (12.0, -3.8, 6.9), 1.2),
        ((px, py, 7.7), (-20.0, -3.8, 7.6), 0.8), ((px, py, 7.1), (-20.0, -3.7, 7.0), 1.1),
        ((px, py, 6.8), (-6.4, -12.0, 7.5), 0.6), ((px, py, 6.6), (4.0, 0.0, 4.6), 1.4),
        ((px, py, 7.6), (-12.0, 0.0, 6.0), 0.5), ((px, py, 7.3), (-4.2, 0.4, 6.9), 0.4),
        ((px, py, 7.5), (4.2, 0.4, 7.6), 1.3), ((px, py, 6.9), (12.0, -3.6, 7.2), 1.6),
    ]
    for i, (a, b, s) in enumerate(wires):
        tube_path(f"Wire{i}", catenary(a, b, s, 18), 0.011, cable, ENV, sides=4)
    for k in range(7):
        torus(f"WireCoil{k}", 0.25 + k * 0.03, 0.012, (px + 0.05, py - 0.05, 5.8 - k * 0.05), cable, ENV, seg=14, rseg=4,
              rot=(R(random.uniform(-20, 20)), R(random.uniform(-20, 20)), 0))
    # street lamp
    lx, ly = 7.6, -3.8
    cyl("LampPole", 0.08, 6.0, (lx, ly, 3.1), M["shutter"], ENV, verts=10, r2=0.06)
    tube_path("LampArm", [(lx, ly, 6.0), (lx, ly - 0.6, 6.4), (lx, ly - 1.6, 6.45)], 0.04, M["shutter"], ENV)
    box("LampHead", (0.3, 0.6, 0.12), (lx, ly - 1.7, 6.42), M["shutter"], ENV, bevel=0.03)
    box("LampBulb", (0.22, 0.45, 0.03), (lx, ly - 1.7, 6.35), M["lamp"], ENV, bevel=0.01)
    empty("LM_StreetLamp", (lx, ly - 1.7, 6.2), LGT)
    glow("GlowLampRoad", "glow_o", lx, ly - 1.7, 0.012, 4.2, 4.2, c=ENV)
    glow("GlowLampWalk", "glow_o", lx, -2.4, SIDEWALK_Z + 0.012, 3.2, 3.0, c=ENV)
    blob("LampBlob", lx, ly, SIDEWALK_Z, 0.6)
    # filament string lights from awning to pole and lamp
    strands = [((-4.3, -1.38, 2.95), (px + 0.1, py, 3.2), 0.35),
               ((4.3, -1.38, 2.95), (lx, ly, 3.0), 0.4),
               ((-4.3, -1.38, 2.95), (4.3, -1.38, 2.95), 0.25)]
    for i, (a, b, s) in enumerate(strands):
        pts = catenary(a, b, s, 24)
        tube_path(f"StringWire{i}", pts, 0.005, cable, NEO, sides=4)
        for j, p in enumerate(pts[1:-1]):
            if j % 2 == 0:
                sphere(f"StringBulb{i}_{j}", 0.035, (p[0], p[1], p[2] - 0.05), M["bulb"], NEO, sub=1)
                cyl(f"StringSock{i}_{j}", 0.012, 0.03, (p[0], p[1], p[2] - 0.015), M["rubber"], NEO, verts=6)
    # parked scooters (in front of the repair shop and the grocery), helmets on mirrors
    scooter("ParkedBike1", -7.4, -2.5, R(8), M["plastic_red"], M["plastic_yellow"])
    scooter("ParkedBike2", -8.25, -2.35, R(-6), M["plastic_blue"])
    scooter("ParkedBike3", 9.6, -2.45, R(-10), M["cream"], M["plastic_white"])
    scooter("ParkedBike4", 13.2, -2.3, R(5), M["rubber"])
    # repair shop: tyre stack, compressor, spray-painted ad
    for k in range(4):
        torus(f"TyreStack{k}", 0.22, 0.07, (-5.15, -0.45, 0.25 + k * 0.13), M["tyre"], ENV, seg=14, rseg=6)
    blob("TyreBlob", -5.15, -0.45, SIDEWALK_Z, 0.7)
    cyl("Compressor", 0.18, 0.55, (-7.6, -0.45, 0.4), M["flag1"], ENV, verts=12, rot=(0, R(90), 0))
    box("CompressorMotor", (0.25, 0.2, 0.2), (-7.6, -0.45, 0.72), M["black"], ENV, bevel=0.02)
    tube_path("CompressorHose", [(-7.4, -0.5, 0.5), (-7.0, -0.9, 0.18), (-6.6, -0.7, 0.2), (-6.4, -0.4, 0.45)], 0.015, M["rubber"], ENV)
    blob("CompressorBlob", -7.6, -0.45, SIDEWALK_Z, 0.9, 0.5)
    text("SprayAd1", "KHOAN CẮT BÊ TÔNG\n09xx.xxx.xxx", 0.11, (-6.2, -0.055, 1.9), M["spray"], ENV, extrude=0, font="black",
         rot=(R(90), R(-3), 0))
    text("SprayAd2", "HÚT HẦM CẦU", 0.1, (6.9, -0.055, 1.35), M["spray_red"], ENV, extrude=0, font="black", rot=(R(90), R(2), 0))
    banh_mi_cart(-10.9, -1.5)
    # grocery front: water jugs, gas cylinder, bird cage hanging from the shutter box
    for k in range(4):
        cyl(f"WaterJug{k}", 0.13, 0.42, (5.0 + (k % 2) * 0.28, -0.35 - (k // 2) * 0.28, 0.37), M["plastic_blue"], ENV, verts=10)
    blob("WaterJugBlob", 5.15, -0.5, SIDEWALK_Z, 0.9)
    cage = [cyl("Cage_Base", 0.15, 0.03, (0, 0, -0.35), M["wood_light"], ENV, verts=12),
            sphere("Cage_Dome", 0.15, (0, 0, -0.18), M["wood_light"], ENV, sub=1, scale=(1, 1, 1.2)),
            sphere("Cage_Bird", 0.04, (0, -0.02, -0.27), M["label_y"], ENV, sub=1, scale=(1.2, 1, 1)),
            cyl("Cage_Hook", 0.005, 0.12, (0, 0, -0.04), M["metal"], ENV, verts=4)]
    meta(lgroup("Sway_BirdCage", (5.8, -0.4, 3.0), ENV, cage), sway=["z", 0.08, 0.8])


# ================================================================== NEIGHBOUR HOUSES
def tube_house(name, x0, x1, height, wall_m, shutter_m, sign=None, lit=0, balcony=True, tank=True, wake=None, shop=None):
    w = x1 - x0
    cx = (x0 + x1) / 2
    box(name + "_ShutterBox", (w - 0.5, 0.3, 0.3), (cx, -0.12, 3.05), shutter_m, ENV, bevel=0.03)
    if shop:
        # hollow ground floor: upper mass + side walls + back wall + floor -> real depth behind a half-open shutter
        box(name + "_Wall", (w, 4.0, height - 2.95), (cx, 2.0, 2.95 + (height - 2.95) / 2), wall_m, ENV, bevel=0.02)
        for s in (-1, 1):
            box(f"{name}_SideWall{s}", (0.3, 4.0, 2.95), (cx + s * (w / 2 - 0.15), 2.0, 1.475), wall_m, ENV, bevel=0.01)
        box(name + "_BackWall", (w, 0.2, 2.95), (cx, 2.6, 1.475), wall_m, ENV, bevel=0)
        box(name + "_ShopFloor", (w - 0.6, 2.7, 0.24), (cx, 1.3, 0.12), M["int_floor"] if shop == "grocery" else M["cement_dark"], ENV, bevel=0)
        box(name + "_ShopCeil", (w - 0.6, 2.7, 0.05), (cx, 1.3, 2.93), M["ceiling"], ENV, bevel=0)
        sh_h = 1.05 if shop == "repair" else 0.7
        box(name + "_Shutter", (w - 0.6, 0.05, sh_h), (cx, -0.02, 2.9 - sh_h / 2), shutter_m, ENV, bevel=0)
        box(name + "_ShutterHandle", (0.25, 0.05, 0.04), (cx, -0.06, 2.9 - sh_h + 0.05), M["black"], ENV, bevel=0.01)
        if shop == "repair":
            build_repair_shop(name, cx, w)
        else:
            build_grocery(name, cx, w)
    else:
        box(name + "_Wall", (w, 4.0, height), (cx, 2.0, height / 2), wall_m, ENV, bevel=0.02)
        # rolling shutter (ground floor) - one textured panel instead of 26 slat boxes
        box(name + "_Shutter", (w - 0.6, 0.05, 2.62), (cx, -0.02, 1.6), shutter_m, ENV, bevel=0)
        box(name + "_ShutterHandle", (0.25, 0.05, 0.04), (cx, -0.06, 0.4), M["black"], ENV, bevel=0.01)
        box(name + "_ShutterLock", (0.08, 0.05, 0.1), (cx + 0.3, -0.06, 0.38), M["metal"], ENV, bevel=0.01)
    for s in (-1, 1):
        box(f"{name}_Rail{s}", (0.06, 0.08, 2.7), (cx + s * (w / 2 - 0.27), -0.03, 1.65), M["metal"], ENV, bevel=0)
    box(name + "_Step", (w, 0.3, 0.12), (cx, -0.15, 0.21), M["curb"], ENV, bevel=0.01)
    if height > 5:
        wz = 4.6
        box(name + "_Slab", (w + 0.1, 0.9, 0.14), (cx, -0.3, 3.55), M["cement"], ENV, bevel=0.02)
        win_m = M["window_lit"] if lit == 1 else (M["window_tv"] if lit == 2 else (M[wake] if wake else M["window_dark"]))
        box(name + "_Window", (w * 0.55, 0.05, 1.4), (cx, -0.01, wz), win_m, ENV, bevel=0)
        box(name + "_WinFrame", (w * 0.6, 0.08, 1.5), (cx, 0.02, wz), M["wood_dark"], ENV, bevel=0.01)
        for k in range(7):
            box(f"{name}_Grille{k}", (0.025, 0.03, 1.4), (cx - w * 0.27 + k * w * 0.09, -0.06, wz), M["iron"], ENV, bevel=0)
        if balcony:
            box(name + "_BalcRail", (w, 0.04, 0.05), (cx, -0.72, 4.5), M["iron"], ENV, bevel=0)
            box(name + "_BalcLow", (w, 0.04, 0.05), (cx, -0.72, 3.68), M["iron"], ENV, bevel=0)
            for k in range(int(w / 0.15)):
                box(f"{name}_Baluster{k}", (0.02, 0.02, 0.85), (x0 + 0.08 + k * 0.15, -0.72, 4.07), M["iron"], ENV, bevel=0)
            for k in range(3):
                cyl(f"{name}_BalcPot{k}", 0.12, 0.22, (x0 + 0.6 + k * 1.2, -0.5, 3.73), M["terracotta"], ENV, verts=8, r2=0.14)
                sphere(f"{name}_BalcBush{k}", 0.22, (x0 + 0.6 + k * 1.2, -0.5, 4.0), M["leaf2"], ENV, sub=1)
            tube_path(name + "_Laundry", catenary((x0 + 0.3, -0.6, 5.3), (x1 - 0.3, -0.6, 5.3), 0.15), 0.004, M["rubber"], ENV, sides=4)
            for k in range(4):
                c = box(f"{name}_Cloth{k}", (0.35, 0.01, 0.5), (0, 0, -0.25),
                        random.choice([M["sticker2"], M["plastic_blue"], M["cream"], M["sticker1"]]), ENV, bevel=0)
                meta(lgroup(f"Sway_{name}_Cloth{k}", (x0 + 0.8 + k * (w - 1.6) / 3, -0.6, 5.22), ENV, [c]),
                     sway=["x", 0.1, 1.1 + k * 0.23])
        box(name + "_AC", (0.7, 0.28, 0.45), (x1 - 0.6, -0.15, 5.7), M["fan_body"], ENV, bevel=0.03)
        cyl(name + "_ACFan", 0.15, 0.02, (x1 - 0.72, -0.3, 5.7), M["black"], ENV, verts=12, rot=X90)
        if height > 6.8:  # third floor window (wakes up with the noise)
            wm = M[wake] if wake else M["window_dark"]
            box(name + "_Window3", (w * 0.35, 0.05, 1.0), (cx - w * 0.15, -0.01, 6.3), wm, ENV, bevel=0)
            box(name + "_WinFrame3", (w * 0.4, 0.08, 1.1), (cx - w * 0.15, 0.02, 6.3), M["wood_dark"], ENV, bevel=0.01)
    box(name + "_Cap", (w + 0.1, 4.1, 0.15), (cx, 2.0, height + 0.07), M["cement_dark"], ENV, bevel=0.02)
    if tank:
        cyl(name + "_Tank", 0.4, 1.3, (cx, 1.5, height + 0.6), M["tank"], ENV, verts=14, rot=(0, R(90), 0))
        for s in (-1, 1):
            box(f"{name}_TankLeg{s}", (0.08, 0.5, 0.25), (cx + s * 0.45, 1.5, height + 0.2), M["iron"], ENV, bevel=0)
    if sign:
        box(name + "_Sign", (w * 0.8, 0.08, 0.5), (cx, -0.3, 3.35), M["cream"], ENV, bevel=0.02)
        text(name + "_SignTxt", sign, 0.2, (cx, -0.35, 3.35), M["red_dark"], ENV, extrude=0.005, font="black")
    box(name + "_HouseNo", (0.25, 0.02, 0.16), (x0 + 0.3, -0.02, 2.8), M["blue_plate"], ENV, bevel=0)


def build_repair_shop(name, cx, w):
    """Motorbike repair (sua xe): cool fluorescent tube, pegboard of tools, tyres on the wall, a bike on its stand."""
    box(name + "_Pegboard", (w * 0.55, 0.04, 1.1), (cx - 0.3, 2.47, 1.55), M["wood_light"], ENV, bevel=0.01)
    for k in range(14):
        box(f"{name}_Tool{k}", (random.uniform(0.03, 0.06), 0.03, random.uniform(0.15, 0.3)),
            (cx - 0.3 - w * 0.24 + (k % 7) * w * 0.08, 2.43, 1.3 + (k // 7) * 0.45), random.choice([M["black"], M["flag1"], M["metal"]]), ENV, bevel=0)
    for k in range(3):
        torus(f"{name}_WallTyre{k}", 0.25, 0.07, (cx + w * 0.3, 2.42, 1.0 + k * 0.55), M["tyre"], ENV, seg=14, rseg=5, rot=X90)
    box(name + "_Workbench", (1.4, 0.55, 0.8), (cx - 0.4, 2.15, 0.64), M["wood_dark"], ENV, bevel=0.02)
    box(name + "_Toolbox", (0.45, 0.25, 0.22), (cx - 0.6, 2.15, 1.15), M["flag1"], ENV, bevel=0.02)
    box(name + "_TubeLamp", (1.2, 0.05, 0.05), (cx, 0.6, 2.85), M["lamp_tube"], ENV, bevel=0.01)
    blob(name + "_OilStain", cx + 0.3, 1.0, 0.24, 1.2, 0.8, c=ENV)
    plastic_stool(name + "_Stool", cx + 0.6, 1.5, M["plastic_blue"], cname=ENV, z0=0.08)
    scooter(name + "_RepairBike", cx - 0.1, 1.1, R(80), M["plastic_green"], z=0.24)
    glow(name + "_GlowWalk", "glow_cool", cx, -1.2, SIDEWALK_Z + 0.013, w * 0.95, 2.4, c=ENV)
    glow(name + "_GlowIn", "glow_cool", cx, 2.48, 1.6, w * 0.9, 2.4, c=ENV, rot=X90)


def build_grocery(name, cx, w):
    """Grocery (tap hoa): shelves of colourful goods, glass counter, snack strips hanging at the entrance, warm bulb."""
    cols = [M["flag1"], M["label_y"], M["plastic_blue"], M["plastic_green"], M["cream"], M["sticker2"], M["poster1"]]
    for s, z in enumerate((0.55, 1.05, 1.55, 2.05)):
        box(f"{name}_Shelf{s}", (w * 0.85, 0.4, 0.03), (cx, 2.3, z), M["metal"], ENV, bevel=0)
        x = cx - w * 0.41
        while x < cx + w * 0.4:
            bw = random.uniform(0.1, 0.22)
            bh = random.uniform(0.15, 0.36)
            box(f"{name}_Good{s}_{x:.2f}", (bw, 0.25, bh), (x + bw / 2, 2.28, z + 0.015 + bh / 2), random.choice(cols), ENV, bevel=0.008)
            x += bw + 0.015
    box(name + "_Counter", (1.6, 0.5, 0.95), (cx - 0.6, 0.9, 0.6), M["glass_cup"], ENV, bevel=0.01)
    box(name + "_CounterTop", (1.64, 0.54, 0.03), (cx - 0.6, 0.9, 1.09), M["inox"], ENV, bevel=0.005)
    for k in range(12):
        box(f"{name}_Candy{k}", (0.1, 0.1, 0.1), (cx - 1.3 + (k % 6) * 0.25, 0.9, 0.35 + (k // 6) * 0.35), random.choice(cols), ENV, bevel=0.01)
    box(name + "_Fridge", (0.7, 0.6, 1.7), (cx + w * 0.3, 1.9, 1.09), M["flag1"], ENV, bevel=0.03)
    box(name + "_FridgeDoor", (0.6, 0.02, 1.4), (cx + w * 0.3, 1.59, 1.15), M["fridge_shop"], ENV, bevel=0)
    # snack strips hanging from a bar at the entrance (iconic)
    tube_path(name + "_SnackBar", [(cx - w * 0.4, -0.1, 2.25), (cx + w * 0.4, -0.1, 2.25)], 0.012, M["metal"], ENV)
    strips = []
    for k in range(9):
        for j in range(4):
            strips.append(box(f"{name}_Snack{k}_{j}", (0.13, 0.015, 0.16), (k * 0.36 - 1.44, 0, -0.12 - j * 0.17),
                              random.choice(cols), ENV, bevel=0))
    meta(lgroup("Sway_" + name + "_Snacks", (cx, -0.1, 2.25), ENV, strips), sway=["x", 0.05, 0.9])
    tube_path(name + "_BulbCord", [(cx - 0.3, 1.2, 2.9), (cx - 0.3, 1.2, 2.55)], 0.005, M["rubber"], ENV)
    sphere(name + "_Bulb", 0.06, (cx - 0.3, 1.2, 2.5), M["bulb_shop"], ENV, sub=1)
    glow(name + "_GlowWalk", "glow_w", cx, -1.2, SIDEWALK_Z + 0.013, w * 0.95, 2.4, c=ENV)
    glow(name + "_GlowIn", "glow_w", cx, 2.48, 1.4, w * 0.9, 2.4, c=ENV, rot=X90)


def build_neighbours():
    tube_house("HouseA", -8.1, -4.25, 7.6, M["house1"], M["shutter_b"], sign="SỬA XE", lit=0, wake="wake1", shop="repair")
    tube_house("HouseB", -12.3, -8.1, 6.4, M["house2"], M["shutter"], lit=2)
    tube_house("HouseC", 4.25, 8.4, 8.0, M["house3"], M["shutter"], sign="TẠP HÓA", lit=0, wake="wake2", shop="grocery")
    tube_house("HouseD", 8.4, 12.6, 5.6, M["house4"], M["shutter_b"], lit=1)
    tube_house("HouseE", -16.5, -12.3, 9.0, M["house3"], M["shutter"], lit=0, wake="wake3")
    tube_house("HouseF", 12.6, 16.8, 7.0, M["house1"], M["shutter"], lit=2)
    tube_house("HouseG", -20.7, -16.5, 6.0, M["house4"], M["shutter_b"], lit=1)
    tube_house("HouseH", 16.8, 21.0, 8.4, M["house2"], M["shutter"], lit=0)


def build_foreground():
    """Low silhouettes on the camera-side sidewalk: frame the poster composition, never hide the bar."""
    for i, (x, h) in enumerate(((-12.0, 0.7), (12.8, 0.9))):
        box(f"FG_Planter{i}", (2.2, 0.5, h), (x, -12.4, 0.15 + h / 2), M["concrete"], ENV, bevel=0.03)
        for k in range(8):
            sphere(f"FG_Bush{i}_{k}", random.uniform(0.25, 0.4), (x + random.uniform(-0.9, 0.9), -12.4, 0.15 + h + 0.15),
                   M["leaf"] if k % 2 else M["leaf2"], ENV, sub=1, scale=(1, 0.7, 0.8))
    # ground continues towards (and under) the camera so the frame never shows the void
    box("FG_Ground", (60, 14, 0.15), (0, -21.6, 0.075), M["cement_dark"], ENV, bevel=0)
    box("FG_Wall", (60, 0.25, 0.55), (0, -14.75, 0.42), M["cement"], ENV, bevel=0.02)
    for k in range(4):
        plastic_stool(f"FG_StoolStack{k}", 4.6, -12.3, M["plastic_red"], cname=ENV, z0=0.15 + k * 0.06 - 0.16)


# ================================================================== WEATHER (puddles)
def build_weather():
    for i, (x, y, sx, sy) in enumerate([(-1.0, -5.6, 1.4, 0.6), (4.5, -8.6, 1.8, 0.7), (-6.0, -9.4, 1.2, 0.5),
                                        (1.6, -3.3, 0.7, 0.35), (-3.6, -2.9, 0.5, 0.3), (8.5, -5.2, 1.0, 0.5),
                                        (-4.4, -4.8, 0.9, 0.35), (10.5, -9.8, 1.3, 0.5)]):
        z = 0.012 if y < -4 else SIDEWALK_Z + 0.008
        cyl(f"Puddle_{i:02d}", 0.5, 0.004, (x, y, z), M["puddle"], WEA, verts=18, rot=(0, 0, R(random.uniform(0, 30))))
        o = bpy.data.objects[f"Puddle_{i:02d}"]
        o.scale = (sx, sy, 1)
        o["dyn"] = 1


# ================================================================== UPGRADES (hidden by default at runtime)
def build_upgrades():
    tube_path("UPG_NeonWave", [(-3.0 + i * 0.25, -0.12, 0.6 + 0.08 * math.sin(i * 1.3)) for i in range(25)], 0.014, M["neon_p"], UPG)
    box("UPG_OpenSignBox", (0.6, 0.05, 0.26), (-2.45, 0.0, 2.45), M["black"], UPG, bevel=0.02)
    text("UPG_OpenSign", "OPEN", 0.15, (-2.45, -0.04, 2.45), M["neon_r"], UPG, extrude=0.01)
    pts = catenary((-4.3, -1.4, 2.8), (4.3, -1.4, 2.8), 0.3, 30)
    tube_path("UPG_BuntingLine", pts, 0.004, M["rubber"], UPG, sides=4)
    for j, p in enumerate(pts[1:-1]):
        cyl(f"UPG_Flag{j}", 0.09, 0.01, (p[0], p[1] - 0.01, p[2] - 0.08), [M["flag1"], M["flag2"], M["flag3"]][j % 3], UPG,
            verts=3, rot=(R(90), R(180), 0))
    for k, x in enumerate((-2.5, 0.0, 2.5)):
        sphere(f"UPG_Lantern{k}", 0.16, (x, -1.0, 2.55), M["neon_r"], UPG, sub=1, scale=(1, 1, 1.25))
        cyl(f"UPG_LanternCap{k}", 0.08, 0.05, (x, -1.0, 2.75), M["label_y"], UPG, verts=8)
    for i in range(6):
        for j in range(2):
            box(f"UPG_Foam{i}_{j}", (0.5, 0.06, 0.5), (-3.2 + i * 0.55 if i < 3 else 1.4 + i * 0.3, 4.9, 3.2 + j * 0.55),
                M["foam"], UPG, bevel=0.03)
    for side in (-1, 1):
        for j in range(5):
            box(f"UPG_FoamSide{side}_{j}", (0.06, 0.5, 0.5), (side * 3.93, 1.2 + j * 0.6, 3.4), M["foam"], UPG, bevel=0.03)
    box("UPG_DoorSeal", (6.6, 0.04, 0.03), (0, -0.09, 2.97), M["rubber"], UPG, bevel=0)
    for s in (-1, 1):
        cyl(f"UPG_CanopyPole{s}", 0.03, 2.65, (s * 4.0, -3.7, 1.47), M["inox"], UPG, verts=8)
    for i in range(10):
        x = -4.2 + i * 0.84 + 0.42
        box(f"UPG_Canopy{i}", (0.85, 2.4, 0.02), (x, -2.5, 2.83), M["tarp"] if i % 2 else M["awning_c"], UPG, bevel=0,
            rot=(R(-3), 0, 0))
    tube_path("UPG_CanopyBar", [(-4.2, -3.7, 2.78), (4.2, -3.7, 2.78)], 0.025, M["inox"], UPG)
    box("UPG_Espresso_Body", (0.7, 0.45, 0.5), (2.0, 3.05, 1.61), M["chrome"], UPG, bevel=0.05)
    box("UPG_Espresso_Panel", (0.62, 0.02, 0.18), (2.0, 2.82, 1.7), M["black_gloss"], UPG, bevel=0)
    for k in range(3):
        cyl(f"UPG_Espresso_Group{k}", 0.045, 0.06, (1.78 + k * 0.22, 2.8, 1.46), M["chrome"], UPG, verts=10)
        box(f"UPG_Espresso_Led{k}", (0.03, 0.005, 0.02), (1.78 + k * 0.22, 2.808, 1.74), M["led"], UPG, bevel=0)
    box("UPG_Vintage_Body", (0.5, 0.4, 0.14), (3.05, 3.15, 1.43), M["wood_light"], UPG, bevel=0.02)
    cyl("UPG_Vintage_Disc", 0.16, 0.01, (3.0, 3.15, 1.51), M["vinyl"], UPG, verts=20)
    cyl("UPG_Vintage_Label", 0.05, 0.012, (3.0, 3.15, 1.512), M["label_y"], UPG, verts=12)
    for k in range(16):
        box(f"UPG_MixerProLED{k}", (0.08, 0.01, 0.04), (-1.4 + k * 0.106, 1.38, 1.25), M["led"] if k % 3 else M["neon_p"], UPG, bevel=0)


# ================================================================== camera (preview) + build
def build_camera():
    cam_data = bpy.data.cameras.new("CAM_Main")
    cam_data.type = "ORTHO"
    cam_data.ortho_scale = 21.0
    cam = bpy.data.objects.new("CAM_Main", cam_data)
    bpy.data.collections[CAM].objects.link(cam)
    pitch = R(10)
    dist = 42
    tx, ty, tz = 0, -0.6, 3.1
    cam.location = (tx, ty - dist * math.cos(pitch), tz + dist * math.sin(pitch))
    cam.rotation_euler = (R(90) - pitch, 0, 0)
    bpy.context.scene.camera = cam
    w = bpy.data.worlds.new("Night")
    w.use_nodes = True
    w.node_tree.nodes["Background"].inputs[0].default_value = hex2lin(PALETTE["night_blue"])
    w.node_tree.nodes["Background"].inputs[1].default_value = 0.35
    bpy.context.scene.world = w


build_street()
build_building()
build_upper_floor()
build_signs()
build_interior()
build_dj()
build_speakers()
build_fans()
build_furniture()
build_plants()
build_street_props()
build_neighbours()
build_foreground()
build_weather()
build_upgrades()
build_camera()


def wrap_upgrade(key, prefixes):
    bpy.context.view_layer.update()
    g = empty(key, (0, 0, 0), UPG)
    g["dyn"] = 1
    for ob in list(bpy.data.collections[UPG].objects):
        if ob is g or ob.parent is not None:
            continue
        if any(ob.name.startswith(p) for p in prefixes):
            parent_keep(ob, g)


wrap_upgrade("UPGRADE_speakers", ["UPG_SpeakerPro"])
wrap_upgrade("UPGRADE_table", ["UPG_Table4", "UPG_Inox"])
wrap_upgrade("UPGRADE_plants", ["UPG_Plant", "PlantLeaves_UPG", "UPG_Hang", "UPG_Vine"])
wrap_upgrade("UPGRADE_neon", ["UPG_NeonWave", "UPG_OpenSign"])
wrap_upgrade("UPGRADE_decor", ["UPG_Bunting", "UPG_Flag", "UPG_Lantern"])
wrap_upgrade("UPGRADE_soundproof", ["UPG_Foam", "UPG_DoorSeal"])
wrap_upgrade("UPGRADE_raincover", ["UPG_Canopy"])
wrap_upgrade("UPGRADE_espresso", ["UPG_Espresso"])
wrap_upgrade("UPGRADE_vinyl", ["UPG_Vintage"])
wrap_upgrade("UPGRADE_mixer", ["UPG_MixerPro"])
left = [o.name for o in bpy.data.collections[UPG].objects if o.parent is None and not o.name.startswith("UPGRADE_")]
print("[upgrades] unwrapped:", left[:10])

# static scooters: allow merging of their parts (group empties kept only for transforms)
for ob in bpy.data.objects:
    if ob.type == "EMPTY" and ob.get("dyn") == 0:
        bpy.context.view_layer.update()
        for ch in list(ob.children):
            mw = ch.matrix_world.copy()
            ch.parent = None
            ch.matrix_world = mw
        bpy.data.objects.remove(ob)

flatten_materials(["PBM_Street", "PBM_Building", "PBM_Interior", "PBM_Furniture", "PBM_DJEquipment", "PBM_Speakers",
                   "PBM_Fans", "PBM_Plants", "PBM_Neon", "PBM_Environment", "PBM_Upgrades"])
join_static(["PBM_Street", "PBM_Building", "PBM_Interior", "PBM_Furniture", "PBM_DJEquipment", "PBM_Speakers",
             "PBM_Fans", "PBM_Plants", "PBM_Neon", "PBM_Environment", "PBM_Upgrades"], cross=True)
assign_box_uvs()

os.makedirs(SCENE_DIR, exist_ok=True)
os.makedirs(EXPORT_DIR, exist_ok=True)
bpy.ops.wm.save_as_mainfile(filepath=os.path.join(SCENE_DIR, "pbm_environment.blend"))
if "--noexport" not in sys.argv:
    export_glb(os.path.join(EXPORT_DIR, "environment.glb"),
               collections=["PBM_Environment", "PBM_Building", "PBM_Interior", "PBM_Furniture", "PBM_DJEquipment",
                            "PBM_Speakers", "PBM_Fans", "PBM_Plants", "PBM_Neon", "PBM_Street", "PBM_Weather",
                            "PBM_Lighting", "PBM_Upgrades"], draco=True)

tri = sum(len(p.vertices) - 2 for o in bpy.data.objects if o.type == "MESH" for p in o.data.polygons)
meshes = sum(1 for o in bpy.data.objects if o.type == "MESH")
mats = len({o.data.materials[0].name for o in bpy.data.objects if o.type == "MESH" and o.data.materials})
print(f"[stats] mesh objects={meshes} materials={mats} triangles~{tri}")

if "--render" in sys.argv:
    import pbm_preview
    pbm_preview.render_previews(sys.argv[sys.argv.index("--render") + 1] if len(sys.argv) > sys.argv.index("--render") + 1 else "r1")
