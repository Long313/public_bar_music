"""
PUBLIC BAR MUSIC - Environment builder.
Run:  Blender -b -P blender/scripts/build_environment.py
Outputs: blender/scenes/pbm_environment.blend, public/models/environment.glb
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

# ------------------------------------------------------------------ materials
M = {
    "asphalt": mat("Asphalt", "#22262c", 0.85),
    "asphalt_wet": mat("AsphaltPatch", "#1b1f25", 0.6),
    "lane": mat("LanePaint", "#d8d2c0", 0.8),
    "curb": mat("Curb", "#7d7a73", 0.9),
    "tile_a": mat("TileTerracotta", "#8a4a36", 0.8),
    "tile_b": mat("TileGrey", "#5e5d5a", 0.85),
    "grout": mat("Grout", "#3a3936", 0.95),
    "cement": mat("CementWall", "#8f8a80", 0.95),
    "cement_dark": mat("CementStain", "#5f5b53", 0.95),
    "moss": mat("Moss", "#2f3d22", 0.95),
    "iron": mat("IronGreen", "#1d4a37", 0.45, 0.6),
    "glass": mat("GLASS_Door", "#9fc7c0", 0.05, 0.0, alpha=0.18),
    "int_wall": mat("InteriorGreen", PALETTE["dark_green"], 0.9),
    "int_floor": mat("InteriorFloor", "#3b2c24", 0.6),
    "ceiling": mat("Ceiling", "#1a1d1f", 0.95),
    "wood": mat("Wood", PALETTE["wood"], 0.65),
    "wood_dark": mat("WoodDark", "#4a2b1d", 0.6),
    "wood_light": mat("WoodLight", "#a06a45", 0.6),
    "cream": mat("Cream", PALETTE["cream"], 0.8),
    "black": mat("BlackMatte", "#141414", 0.6),
    "black_gloss": mat("BlackGloss", "#0c0c0e", 0.2),
    "metal": mat("Steel", "#b9bdc1", 0.3, 0.9),
    "chrome": mat("Chrome", "#e5e8ec", 0.12, 1.0),
    "rubber": mat("Rubber", "#1c1c1c", 0.9),
    "red": mat("SpeakerRed", PALETTE["speaker_red"], 0.5),
    "red_dark": mat("SpeakerRedDark", "#8e1f1f", 0.6),
    "cone": mat("SpeakerCone", "#1e1e22", 0.7),
    "awning_g": mat("AwningGreen", "#1f5a3b", 0.85),
    "awning_c": mat("AwningCream", "#e9dcc0", 0.85),
    "terracotta": mat("Terracotta", "#a85a3c", 0.9),
    "leaf": mat("Leaf", "#2d6b35", 0.7),
    "leaf2": mat("LeafLight", "#4b8f3a", 0.7),
    "leaf_dry": mat("LeafDry", "#8a6a2f", 0.9),
    "soil": mat("Soil", "#2b1d14", 1.0),
    "plastic_red": mat("PlasticRed", "#c9302c", 0.45),
    "plastic_blue": mat("PlasticBlue", "#2867b2", 0.45),
    "plastic_green": mat("PlasticGreen", "#3b9a57", 0.45),
    "plastic_yellow": mat("PlasticYellow", "#e7b93b", 0.45),
    "fan_body": mat("FanCream", "#e6dccb", 0.5),
    "fan_blade": mat("FanBlade", "#7fb6d9", 0.3, alpha=0.75),
    "inox": mat("Inox", "#c7cbd0", 0.25, 1.0),
    "chalk": mat("Chalkboard", "#1f2a24", 0.95),
    "chalk_txt": mat("Chalk", "#efe9dc", 0.9),
    "poster1": mat("PosterOrange", "#e0773a", 0.8),
    "poster2": mat("PosterTeal", "#2a8b86", 0.8),
    "poster3": mat("PosterPurple", "#4c2f7a", 0.8),
    "paper": mat("Paper", "#e8dfc9", 0.9),
    "concrete": mat("ConcretePole", "#9a978f", 0.95),
    "shutter": mat("ShutterMetal", "#7a8590", 0.5, 0.6),
    "shutter_b": mat("ShutterBlue", "#3c5f7f", 0.5, 0.5),
    "house1": mat("HouseYellow", "#c9a75e", 0.95),
    "house2": mat("HousePink", "#b47a7a", 0.95),
    "house3": mat("HouseBlue", "#6c8aa1", 0.95),
    "house4": mat("HouseMint", "#7ea38c", 0.95),
    "window_dark": mat("WindowDark", "#0d1520", 0.2),
    "window_lit": mat("WINDOW_Lit", "#ffcf88", 0.5, emit="#ffb860", strength=1.6),
    "window_tv": mat("WINDOW_TV", "#8fb4ff", 0.5, emit="#6f8cff", strength=1.2),
    "tank": mat("TankInox", "#d4d8dc", 0.25, 1.0),
    "manhole": mat("Manhole", "#2e2c29", 0.5, 0.7),
    "puddle": mat("PUDDLE_Water", "#0e1726", 0.03, 0.3),
    "trunk": mat("Trunk", "#4b3a2a", 0.95),
    # emissive / animated-by-code materials (prefix tells the web runtime what to do)
    "neon_g": mat("NEON_Green", PALETTE["neon_green"], 0.4, emit=PALETTE["neon_green"], strength=6.0),
    "neon_p": mat("NEON_Purple", PALETTE["neon_purple"], 0.4, emit=PALETTE["neon_purple"], strength=6.0),
    "neon_y": mat("NEON_Yellow", PALETTE["warm_yellow"], 0.4, emit=PALETTE["warm_yellow"], strength=5.0),
    "neon_r": mat("NEON_Red", "#ff4a4a", 0.4, emit="#ff3b3b", strength=5.0),
    "bulb": mat("BULB_Warm", "#ffd58a", 0.3, emit="#ffbf5a", strength=8.0),
    "lamp": mat("LAMP_Street", "#ffb36b", 0.3, emit="#ff9a3c", strength=10.0),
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
}

ENV, BLD, INT, FUR, DJ, SPK, FAN, PLT, NEO, STR, WEA, LGT, CAM, UPG = (
    "PBM_Environment", "PBM_Building", "PBM_Interior", "PBM_Furniture", "PBM_DJEquipment",
    "PBM_Speakers", "PBM_Fans", "PBM_Plants", "PBM_Neon", "PBM_Street", "PBM_Weather",
    "PBM_Lighting", "PBM_Cameras", "PBM_Upgrades")


# ================================================================== STREET
def build_street():
    box("Road", (44, 7.4, 0.2), (0, -7.8, -0.1), M["asphalt"], STR, bevel=0)
    for i in range(6):  # patched asphalt
        box(f"RoadPatch{i}", (random.uniform(0.8, 2.2), random.uniform(0.4, 1.2), 0.01),
            (random.uniform(-14, 14), random.uniform(-10.5, -5), 0.003), M["asphalt_wet"], STR, bevel=0,
            rot=(0, 0, R(random.uniform(-20, 20))))
    for i in range(-7, 8):
        box(f"Lane{i}", (1.6, 0.12, 0.01), (i * 3.0, -7.7, 0.006), M["lane"], STR, bevel=0)
    box("Curb", (44, 0.22, 0.2), (0, -4.11, 0.05), M["curb"], STR, bevel=0.02)
    box("CurbFar", (44, 0.22, 0.2), (0, -11.5, 0.05), M["curb"], STR, bevel=0.02)
    box("SidewalkFar", (44, 3.0, 0.15), (0, -13.1, 0.075), M["tile_b"], STR, bevel=0)
    # sidewalk slab + checker tiles
    box("SidewalkBase", (44, 4.0, 0.14), (0, -2.0, 0.07), M["grout"], STR, bevel=0)
    for ix in range(-24, 24):
        for iy in range(8):
            x = ix * 0.5 + 0.25
            y = -iy * 0.5 - 0.25
            m = M["tile_a"] if (ix + iy) % 2 == 0 else M["tile_b"]
            if random.random() < 0.03:
                continue  # missing / broken tile
            box(f"Tile_{ix}_{iy}", (0.47, 0.47, 0.02), (x, y, 0.15 + random.uniform(-0.003, 0.003)), m, STR,
                bevel=0.006, rot=(0, 0, R(random.uniform(-1.5, 1.5))))
    # manhole
    cyl("Manhole", 0.36, 0.02, (2.6, -6.3, 0.008), M["manhole"], STR, verts=20)
    torus("ManholeRing", 0.36, 0.025, (2.6, -6.3, 0.012), M["curb"], STR, seg=20, rseg=4)
    for i in range(5):
        box(f"ManholeGroove{i}", (0.55, 0.025, 0.01), (2.6, -6.3 - 0.2 + i * 0.1, 0.02), M["asphalt"], STR, bevel=0)
    cyl("Drain", 0.2, 0.02, (-1.5, -4.35, 0.008), M["manhole"], STR, verts=12)
    # fallen leaves
    for i in range(70):
        sphere(f"FallenLeaf{i}", 0.05, (random.uniform(-13, 13), random.uniform(-10.5, -0.3), 0.165 if random.random() < 0.6 else 0.012),
               random.choice([M["leaf_dry"], M["leaf2"], M["leaf_dry"]]), STR, sub=0, scale=(1.4, 0.7, 0.08),
               rot=(0, 0, R(random.uniform(0, 180))))


# ================================================================== BUILDING (the bar)
def build_building():
    # front wall pieces (front face at y=0)
    box("PillarL", (0.7, 0.3, 4.6), (-3.65, 0.15, 2.3), M["cement"], BLD, bevel=0.03)
    box("PillarR", (0.7, 0.3, 4.6), (3.65, 0.15, 2.3), M["cement"], BLD, bevel=0.03)
    box("Lintel", (6.6, 0.3, 1.5), (0, 0.15, 3.85), M["cement"], BLD, bevel=0.02)
    box("Parapet", (8.3, 0.45, 0.32), (0, 0.1, 4.75), M["cement"], BLD, bevel=0.04)
    box("ParapetCap", (8.4, 0.5, 0.06), (0, 0.1, 4.93), M["cement_dark"], BLD, bevel=0.01)
    # aging: stains, cracks, moss
    for i in range(16):
        x = random.choice([random.uniform(-3.95, -3.35), random.uniform(3.35, 3.95), random.uniform(-3.2, 3.2)])
        z = random.uniform(3.0, 4.6) if abs(x) < 3.3 else random.uniform(0.3, 4.4)
        box(f"Stain{i}", (random.uniform(0.08, 0.35), 0.004, random.uniform(0.2, 0.9)), (x, -0.004, z),
            M["cement_dark"], BLD, bevel=0, rot=(0, R(random.uniform(-8, 8)), 0))
    for side in (-1, 1):
        box(f"MossBase{side}", (0.72, 0.006, 0.12), (side * 3.65, -0.006, 0.36), M["moss"], BLD, bevel=0)
        pts = [(side * 3.5, -0.01, 4.4)]
        for k in range(5):
            pts.append((pts[-1][0] + random.uniform(-0.06, 0.06), -0.01, pts[-1][2] - random.uniform(0.15, 0.3)))
        tube_path(f"Crack{side}", pts, 0.006, M["black"], BLD, sides=4)
    # step + floor
    box("Step", (6.9, 0.45, 0.16), (0, -0.22, 0.23), M["cement"], BLD, bevel=0.02)
    box("StepEdge", (6.9, 0.04, 0.02), (0, -0.44, 0.31), M["metal"], BLD, bevel=0)
    box("InteriorFloor", (7.7, 4.9, 0.3), (0, 2.6, 0.15), M["int_floor"], BLD, bevel=0)
    for i in range(12):  # floor planks
        box(f"FloorPlank{i}", (7.6, 0.012, 0.004), (0, 0.5 + i * 0.4, 0.302), M["wood_dark"], BLD, bevel=0)
    # side, back walls, ceiling
    box("WallL", (0.25, 5.2, 4.6), (-4.1, 2.6, 2.3), M["int_wall"], BLD, bevel=0)
    box("WallR", (0.25, 5.2, 4.6), (4.1, 2.6, 2.3), M["int_wall"], BLD, bevel=0)
    box("WallBack", (8.4, 0.25, 4.6), (0, 5.1, 2.3), M["int_wall"], BLD, bevel=0)
    box("Ceiling", (8.2, 5.2, 0.2), (0, 2.6, 4.55), M["ceiling"], BLD, bevel=0)
    for i in range(4):
        box(f"CeilBeam{i}", (8.0, 0.12, 0.16), (0, 0.9 + i * 1.2, 4.38), M["wood_dark"], BLD, bevel=0.01)
    # wainscot on back & side walls
    box("Wainscot", (7.9, 0.05, 1.2), (0, 4.95, 0.9), M["wood"], BLD, bevel=0.01)
    for i in range(20):
        box(f"WainscotGroove{i}", (0.015, 0.01, 1.15), (-3.8 + i * 0.4, 4.92, 0.9), M["wood_dark"], BLD, bevel=0)
    box("WainscotRail", (7.9, 0.08, 0.06), (0, 4.92, 1.52), M["wood_dark"], BLD, bevel=0.01)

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
        g = box(name + "_Glass", (w - 0.1, 0.012, 2.46), (cx, y, 1.7), M["glass"], BLD, bevel=0)
        parts.append(g)
        if not fixed:
            parts.append(box(name + "_Handle", (0.03, 0.05, 0.4), (x1 - 0.12 if x0 < 0 else x0 + 0.12, y - 0.05, 1.4),
                             M["chrome"], BLD, bevel=0.005))
            return group(name, (cx, y, 0), BLD, parts)
        return parts

    door_panel("DoorFixedL", -3.3, -1.65, 0.05, True)
    door_panel("DoorFixedR", 1.65, 3.3, 0.05, True)
    door_panel("Door_Slide_L", -1.65, 0.02, -0.03, False)
    door_panel("Door_Slide_R", -0.02, 1.65, -0.03, False)
    # stickers on glass
    for i, (x, z, m) in enumerate([(-2.9, 1.0, M["sticker1"]), (-2.75, 1.12, M["sticker2"]),
                                    (2.9, 1.05, M["sticker3"]), (3.05, 0.95, M["sticker1"])]):
        cyl(f"Sticker{i}", 0.06, 0.004, (x, -0.0, z), m, BLD, verts=10, rot=X90)
    box("OpenHours", (0.36, 0.004, 0.22), (2.45, 0.0, 1.55), M["paper"], BLD, bevel=0)
    text("OpenHoursTxt", "MO CUA\n19:30 - 01:00", 0.045, (2.45, -0.006, 1.55), M["black"], BLD, extrude=0)

    # ---------------- awning (striped canvas)
    n = 14
    w = 8.6 / n
    for i in range(n):
        x = -4.3 + w * (i + 0.5)
        m = M["awning_g"] if i % 2 == 0 else M["awning_c"]
        box(f"Awning{i}", (w + 0.002, 1.45, 0.025), (x, -0.68, 3.12), m, BLD, bevel=0, rot=(R(-12), 0, 0))
        # scalloped valance
        box(f"Valance{i}", (w + 0.002, 0.02, 0.22), (x, -1.4, 2.88), m, BLD, bevel=0)
        sphere(f"Scallop{i}", w * 0.5, (x, -1.4, 2.77), m, BLD, sub=1, scale=(1, 0.04, 0.45))
    for side in (-1, 1):
        tube_path(f"AwningArm{side}", [(side * 4.15, 0.0, 2.6), (side * 4.15, -1.35, 2.96)], 0.02, M["iron"], BLD)
    tube_path("AwningRod", [(-4.3, -1.38, 2.99), (4.3, -1.38, 2.99)], 0.025, M["iron"], BLD)

    # ---------------- old air conditioner + pipe
    box("AC_Body", (0.86, 0.3, 0.56), (-3.2, -0.18, 4.05), M["fan_body"], BLD, bevel=0.03)
    cyl("AC_Fan", 0.2, 0.02, (-3.36, -0.34, 4.05), M["black"], BLD, verts=16, rot=X90)
    for i in range(6):
        box(f"AC_Grill{i}", (0.42, 0.01, 0.012), (-3.36, -0.355, 3.88 + i * 0.07), M["metal"], BLD, bevel=0)
    box("AC_Brand", (0.14, 0.01, 0.04), (-2.95, -0.335, 4.25), M["metal"], BLD, bevel=0)
    tube_path("AC_Pipe", [(-2.85, -0.12, 3.8), (-2.85, -0.12, 3.55), (-3.4, -0.08, 3.4), (-3.4, -0.08, 0.4)], 0.018,
              M["cream"], BLD)
    for i in range(3):
        box(f"AC_Rust{i}", (0.05, 0.004, 0.12), (-3.55 + i * 0.3, -0.335, 3.87), M["wood"], BLD, bevel=0)

    # ---------------- posters on pillars
    def poster(name, x, z, mbg, title, accent):
        box(name, (0.52, 0.01, 0.74), (x, -0.008, z), mbg, BLD, bevel=0)
        cyl(name + "_Disc", 0.16, 0.006, (x, -0.016, z + 0.08), M["black"], BLD, verts=20, rot=X90)
        cyl(name + "_Lbl", 0.05, 0.008, (x, -0.02, z + 0.08), accent, BLD, verts=12, rot=X90)
        text(name + "_T", title, 0.07, (x, -0.018, z - 0.22), M["cream"], BLD, extrude=0)
        box(name + "_Tape", (0.1, 0.005, 0.03), (x - 0.2, -0.015, z + 0.36), M["paper"], BLD, bevel=0, rot=(0, R(30), 0))
    poster("PosterL", -3.65, 1.75, M["poster1"], "LO-FI\nTUE", M["label_y"])
    poster("PosterR", 3.65, 1.85, M["poster3"], "FREQ. 0\n00:30", M["neon_p"])
    box("PosterSmall", (0.34, 0.01, 0.46), (3.62, -0.012, 0.95), M["poster2"], BLD, bevel=0, rot=(0, R(4), 0))
    text("PosterSmallT", "VINYL\nSWAP", 0.06, (3.62, -0.02, 0.95), M["cream"], BLD, extrude=0)

    # ---------------- vertical light box on the left pillar
    box("LightBox", (0.42, 0.08, 1.1), (-3.65, -0.07, 3.35), M["black"], BLD, bevel=0.02)
    text("LightBoxTxt", "C\nA\nF\nE", 0.16, (-3.65, -0.12, 3.35), M["neon_y"], NEO, extrude=0.01)


# ================================================================== SIGNAGE / NEON
def build_signs():
    box("SignBoard", (5.3, 0.1, 0.95), (0.5, -0.06, 3.9), M["black"], NEO, bevel=0.03)
    box("SignFrame", (5.4, 0.06, 1.02), (0.5, -0.02, 3.9), M["iron"], NEO, bevel=0.02)
    text("NeonMain", "PUBLIC MUSIC FM", 0.38, (0.95, -0.13, 4.0), M["neon_g"], NEO, extrude=0.025, spacing=1.05)
    text("NeonSub", "SIDEWALK SESSIONS  -  FREQ. 0", 0.13, (0.95, -0.13, 3.62), M["neon_p"], NEO, extrude=0.012)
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


# ================================================================== INTERIOR
def bottle(name, x, y, z, m, h=0.28, r=0.04):
    cyl(name, r, h * 0.65, (x, y, z + h * 0.325), m, INT, verts=8)
    cyl(name + "_Neck", r * 0.35, h * 0.35, (x, y, z + h * 0.65 + h * 0.17), m, INT, verts=6)


def build_interior():
    # back wall neon "0"
    torus("NeonZero", 0.32, 0.025, (-0.6, 4.93, 2.7), M["neon_p"], NEO, seg=28, rseg=6, rot=(R(90), 0, 0))
    torus("NeonZeroIn", 0.2, 0.012, (-0.6, 4.93, 2.7), M["neon_g"], NEO, seg=24, rseg=5, rot=(R(90), 0, 0))
    text("NeonFreq", "FREQ.", 0.22, (-1.6, 4.93, 2.7), M["neon_p"], NEO, extrude=0.01, rot=(R(90), 0, 0))
    # framed record covers
    for i, (x, m) in enumerate([(-3.2, M["poster1"]), (-2.6, M["poster2"]), (1.0, M["poster3"]), (1.6, M["label_y"])]):
        box(f"Frame{i}", (0.42, 0.03, 0.42), (x, 4.95, 2.1 + (i % 2) * 0.12), M["wood_dark"], INT, bevel=0.01)
        box(f"Cover{i}", (0.36, 0.01, 0.36), (x, 4.93, 2.1 + (i % 2) * 0.12), m, INT, bevel=0)
        cyl(f"CoverDisc{i}", 0.1, 0.004, (x, 4.92, 2.1 + (i % 2) * 0.12), M["black"], INT, verts=14, rot=X90)
    # wall clock (hands animated by game time)
    cyl("ClockFace", 0.22, 0.03, (0.4, 4.94, 3.35), M["cream"], INT, verts=24, rot=X90)
    torus("ClockRim", 0.22, 0.02, (0.4, 4.92, 3.35), M["wood_dark"], INT, seg=24, rseg=6, rot=X90)
    for i in range(12):
        a = i / 12 * 2 * math.pi
        box(f"ClockTick{i}", (0.012, 0.005, 0.035), (0.4 + math.sin(a) * 0.18, 4.92, 3.35 + math.cos(a) * 0.18),
            M["black"], INT, bevel=0, rot=(0, a, 0))
    hand_h = box("Clock_HourHand", (0.018, 0.006, 0.11), (0, 0, 0.045), M["black"], INT, bevel=0)
    hand_m = box("Clock_MinuteHand", (0.012, 0.006, 0.16), (0, 0, 0.07), M["black"], INT, bevel=0)
    lgroup("Clock_Hour", (0.4, 4.905, 3.35), INT, [hand_h])
    lgroup("Clock_Minute", (0.4, 4.9, 3.35), INT, [hand_m])

    # pendant lights
    for i, x in enumerate((-2.8, 1.5, 3.0)):
        tube_path(f"PendantCord{i}", [(x, 2.3, 4.45), (x, 2.3, 3.5)], 0.006, M["black"], INT)
        cyl(f"PendantShade{i}", 0.05, 0.16, (x, 2.3, 3.42), M["black"], INT, verts=12, r2=0.17)
        sphere(f"PendantBulb{i}", 0.06, (x, 2.3, 3.3), M["pendant"], INT, sub=1)
    empty("LM_Pendant", (0.0, 2.3, 3.2), LGT)

    # -------- bar counter (right)
    box("BarBody", (2.3, 0.6, 1.0), (2.6, 2.95, 0.8), M["wood"], FUR, bevel=0.02)
    for i in range(12):
        box(f"BarSlat{i}", (0.16, 0.02, 0.92), (1.55 + i * 0.19, 2.64, 0.78), M["wood_light" if i % 2 else "wood"], FUR, bevel=0.005)
    box("BarTop", (2.45, 0.75, 0.06), (2.6, 2.95, 1.33), M["wood_dark"], FUR, bevel=0.015)
    box("BarKick", (2.3, 0.05, 0.1), (2.6, 2.63, 0.35), M["black"], FUR, bevel=0)
    tube_path("BarFootRail", [(1.45, 2.5, 0.5), (3.75, 2.5, 0.5)], 0.02, M["chrome"], FUR)
    # back shelves with bottles
    for s, z in enumerate((1.7, 2.15, 2.6)):
        box(f"Shelf{s}", (2.5, 0.28, 0.04), (2.55, 4.82, z), M["wood_dark"], INT, bevel=0.01)
        for b in range(9):
            mats = [M["bottle_g"], M["bottle_a"], M["bottle_c"]]
            bottle(f"Bottle{s}_{b}", 1.45 + b * 0.26 + random.uniform(-0.03, 0.03), 4.8, z + 0.02,
                   mats[(b + s) % 3], h=random.uniform(0.22, 0.32))
    box("ShelfLED", (2.5, 0.02, 0.02), (2.55, 4.7, 2.95), M["neon_y"], INT, bevel=0)
    # coffee machine
    box("Espresso_Body", (0.5, 0.42, 0.42), (3.25, 3.05, 1.57), M["red"], DJ if False else FUR, bevel=0.04)
    box("Espresso_Top", (0.46, 0.38, 0.04), (3.25, 3.05, 1.8), M["chrome"], FUR, bevel=0.01)
    for k in range(2):
        cyl(f"Espresso_Group{k}", 0.04, 0.06, (3.15 + k * 0.2, 2.82, 1.46), M["chrome"], FUR, verts=10)
        box(f"Espresso_Handle{k}", (0.03, 0.12, 0.02), (3.15 + k * 0.2, 2.74, 1.43), M["black"], FUR, bevel=0.005)
    cyl("Espresso_Gauge", 0.04, 0.01, (3.25, 2.835, 1.68), M["cream"], FUR, verts=12, rot=X90)
    empty("FX_Steam_Espresso", (3.25, 2.85, 1.85), LGT)
    # phin filters on cups
    for k in range(3):
        x = 1.75 + k * 0.17
        cyl(f"PhinCup{k}", 0.035, 0.08, (x, 2.85, 1.4), M["glass_cup"], FUR, verts=10)
        cyl(f"Phin{k}", 0.04, 0.05, (x, 2.85, 1.47), M["metal"], FUR, verts=10)
        cyl(f"PhinLid{k}", 0.042, 0.012, (x, 2.85, 1.5), M["metal"], FUR, verts=10)
    empty("FX_Steam_Phin", (1.92, 2.85, 1.55), LGT)
    # glasses, plastic cups with straws, shaker, pitcher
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
    # ice cooler (red/white) on floor at bar end
    box("IceCooler", (0.55, 0.38, 0.38), (1.15, 2.95, 0.5), M["plastic_red"], FUR, bevel=0.03)
    box("IceCoolerLid", (0.57, 0.4, 0.07), (1.15, 2.95, 0.72), M["cream"], FUR, bevel=0.02)
    box("IceCoolerHandle", (0.3, 0.04, 0.03), (1.15, 2.95, 0.77), M["cream"], FUR, bevel=0.01)
    # mini fridge (back-right corner)
    box("Fridge", (0.6, 0.55, 1.15), (3.6, 4.5, 0.875), M["black"], FUR, bevel=0.03)
    box("FridgeGlass", (0.5, 0.02, 0.95), (3.6, 4.21, 0.9), M["fridge_light"], FUR, bevel=0)
    for s in range(3):
        for b in range(4):
            cyl(f"FridgeCan{s}_{b}", 0.03, 0.11, (3.42 + b * 0.12, 4.25, 0.55 + s * 0.3),
                [M["plastic_red"], M["neon_g"], M["plastic_yellow"], M["plastic_blue"]][b], FUR, verts=8)
    # bar stools (inside, in front of counter)
    for k, x in enumerate((1.9, 3.2)):
        cyl(f"BarStoolSeat{k}", 0.17, 0.05, (x, 2.25, 0.98), M["wood_dark"], FUR, verts=14)
        for a in range(4):
            ang = a * math.pi / 2 + math.pi / 4
            tube_path(f"BarStoolLeg{k}_{a}", [(x + math.cos(ang) * 0.1, 2.25 + math.sin(ang) * 0.1, 0.96),
                                              (x + math.cos(ang) * 0.18, 2.25 + math.sin(ang) * 0.18, 0.3)], 0.012, M["inox"], FUR)
        torus(f"BarStoolRing{k}", 0.15, 0.008, (x, 2.25, 0.55), M["inox"], FUR, seg=12, rseg=4)

    # -------- record shelf (left)
    box("RecordShelf", (1.4, 0.4, 1.6), (-3.2, 4.7, 1.1), M["wood"], FUR, bevel=0.02)
    for r in range(3):
        box(f"RecordShelfCut{r}", (1.3, 0.04, 0.44), (-3.2, 4.49, 0.55 + r * 0.5), M["wood_dark"], FUR, bevel=0)
        for k in range(14):
            m = random.choice([M["poster1"], M["poster2"], M["poster3"], M["black"], M["cream"], M["label_y"], M["red"]])
            box(f"Rec{r}_{k}", (0.025, 0.32, 0.38), (-3.8 + k * 0.085, 4.45, 0.55 + r * 0.5), m, FUR, bevel=0,
                rot=(0, R(random.uniform(-6, 6)), 0))
    # vinyl crate on the floor near DJ
    box("Crate", (0.42, 0.42, 0.32), (-2.3, 2.1, 0.46), M["plastic_yellow"], FUR, bevel=0.02)
    for k in range(8):
        box(f"CrateRec{k}", (0.32, 0.02, 0.33), (-2.3, 1.95 + k * 0.04, 0.6), random.choice(
            [M["poster1"], M["poster2"], M["poster3"], M["black"]]), FUR, bevel=0, rot=(R(-8), 0, 0))
    # plant inside
    cyl("IndoorPot", 0.14, 0.3, (-3.6, 3.6, 0.45), M["terracotta"], PLT, verts=10, r2=0.17)
    for k in range(6):
        sphere(f"IndoorLeaf{k}", 0.16, (-3.6 + math.cos(k) * 0.12, 3.6 + math.sin(k) * 0.12, 0.85 + k * 0.05), M["leaf"], PLT,
               sub=1, scale=(0.5, 1.2, 0.15), rot=(R(30), 0, k * 1.1))


# ================================================================== DJ BOOTH
def build_dj():
    bx, by = -0.6, 1.7
    box("DJ_Booth", (2.0, 0.6, 1.0), (bx, by, 0.8), M["black"], DJ, bevel=0.03)
    box("DJ_Riser", (2.0, 0.85, 0.22), (bx, 2.42, 0.41), M["wood_dark"], DJ, bevel=0.02)
    box("DJ_RiserEdge", (2.0, 0.03, 0.03), (bx, 2.0, 0.51), M["neon_g"], NEO, bevel=0)
    box("DJ_BoothTop", (2.1, 0.7, 0.05), (bx, by, 1.32), M["wood_dark"], DJ, bevel=0.015)
    box("DJ_BoothFront", (1.9, 0.02, 0.8), (bx, by - 0.31, 0.8), M["wood"], DJ, bevel=0)
    text("DJ_BoothLogo", "PUBLIC MUSIC", 0.11, (bx, by - 0.33, 0.95), M["cream"], DJ, extrude=0.004)
    tube_path("DJ_BoothNeon", [(bx - 0.92, by - 0.33, 0.48), (bx + 0.92, by - 0.33, 0.48)], 0.012, M["neon_g"], NEO)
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
    knobs = []
    for row in range(4):
        for col in range(3):
            knobs.append(cyl(f"MixerKnob{row}_{col}", 0.016, 0.02, (bx - 0.09 + col * 0.09, by + 0.13 - row * 0.055, 1.44),
                             M["cream"], DJ, verts=8))
    for col in range(2):
        box(f"MixerFader{col}", (0.02, 0.03, 0.02), (bx - 0.05 + col * 0.1, by - 0.13, 1.44), M["neon_g"], DJ, bevel=0)
    box("MixerXfade", (0.04, 0.02, 0.02), (bx, by - 0.165, 1.44), M["cream"], DJ, bevel=0)
    for k in range(8):
        box(f"MixerLED{k}", (0.012, 0.008, 0.006), (bx + 0.13, by + 0.12 - k * 0.02, 1.435),
            M["led"] if k > 1 else M["led_r"], DJ, bevel=0)
    # laptop on stand
    lx = bx - 0.92  # laptop sits at the left end of the booth so it never hides the DJ's face
    box("LaptopStand", (0.04, 0.2, 0.1), (lx, by + 0.1, 1.4), M["metal"], DJ, bevel=0.005, rot=(R(-20), 0, R(25)))
    box("LaptopBase", (0.34, 0.24, 0.015), (lx, by + 0.1, 1.46), M["metal"], DJ, bevel=0.004, rot=(R(-10), 0, R(25)))
    box("LaptopLid", (0.34, 0.012, 0.23), (lx + 0.05, by + 0.22, 1.58), M["metal"], DJ, bevel=0.004, rot=(R(-12), 0, R(25)))
    box("Laptop_Screen", (0.31, 0.004, 0.2), (lx + 0.05, by + 0.212, 1.58), M["screen"], DJ, bevel=0, rot=(R(-12), 0, R(25)))
    # pad controller (side)
    box("Controller", (0.3, 0.22, 0.03), (bx + 0.92, by + 0.05, 1.36), M["black_gloss"], DJ, bevel=0.008, rot=(0, 0, R(-8)))
    for i in range(4):
        for j in range(2):
            box(f"Pad{i}_{j}", (0.05, 0.05, 0.01), (bx + 0.83 + i * 0.06, by + 0.01 + j * 0.07, 1.38),
                M["neon_p"] if (i + j) % 2 else M["led"], DJ, bevel=0.003)
    # headphones lying on booth
    torus("BoothHeadphoneBand", 0.08, 0.01, (bx - 0.6, by + 0.2, 1.47), M["black"], DJ, seg=16, rseg=4, arc=0.55)
    for k in (-1, 1):
        cyl(f"BoothHeadphoneCup{k}", 0.045, 0.03, (bx - 0.6 + k * 0.08, by + 0.2, 1.46), M["black"], DJ, verts=12)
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
        parts.append(torus(f"{name}_WooferRim{i}", 0.2, 0.025, (x, y - 0.27, wz), M["black"], parent_coll, seg=24, rseg=6, rot=X90))
        cone = cyl(f"{name}_WooferCone{i}", 0.19, 0.06, (0, 0, 0), M["cone"], parent_coll, verts=20, r2=0.06, rot=(R(-90), 0, 0))
        cap = sphere(f"{name}_WooferCap{i}", 0.055, (0, -0.03, 0), M["black_gloss"], parent_coll, sub=1, scale=(1, 0.5, 1))
        g = lgroup(f"Woofer_{name}_{i}", (x, y - 0.25, wz), parent_coll, [cone, cap])
        parts.append(g)
    tz = 0.29 + h - 0.16
    parts.append(torus(f"{name}_TweeterRim", 0.065, 0.012, (x, y - 0.27, tz), M["metal"], parent_coll, seg=16, rseg=4, rot=X90))
    tw = cyl(f"{name}_TweeterDome", 0.055, 0.03, (0, 0, 0), M["cone"], parent_coll, verts=14, r2=0.02, rot=(R(-90), 0, 0))
    parts.append(lgroup(f"Tweeter_{name}", (x, y - 0.26, tz), parent_coll, [tw]))
    parts.append(box(name + "_Handle", (0.03, 0.18, 0.06), (x + (w / 2 + 0.015) * (1 if x > 0 else -1), y, 0.29 + h * 0.75),
                     M["black"], parent_coll, bevel=0.01))
    parts.append(box(name + "_Badge", (0.1, 0.01, 0.03), (x, y - 0.265, 0.29 + h - 0.06), M["chrome"], parent_coll, bevel=0))
    return group(name, (x, y, 0), parent_coll, parts)


def build_speakers():
    speaker("Speaker_L", -3.3, -0.7)
    speaker("Speaker_R", 3.3, -0.7)
    speaker("UPG_SpeakerPro_L", -3.3, -0.7, pro=True, parent_coll=UPG)
    speaker("UPG_SpeakerPro_R", 3.3, -0.7, pro=True, parent_coll=UPG)
    # cables
    for s in (-1, 1):
        tube_path(f"SpeakerCable{s}", [(s * 3.3, -0.5, 0.3), (s * 3.2, -0.45, 0.17), (s * 2.6, -0.3, 0.16), (s * 2.0, 0.0, 0.32)], 0.01, M["black"], SPK)


# ================================================================== FANS
def fan(name, x, y, yaw, cname=FAN):
    parts = []
    parts.append(cyl(name + "_Base", 0.2, 0.05, (x, y, 0.175), M["fan_body"], cname, verts=16))
    parts.append(cyl(name + "_Pole", 0.018, 0.95, (x, y, 0.67), M["chrome"], cname, verts=8))
    parts.append(cyl(name + "_PoleTop", 0.024, 0.15, (x, y, 1.14), M["fan_body"], cname, verts=8))
    root = group(name, (x, y, 0), cname, parts, rot=(0, 0, 0))
    head_parts = []
    head_parts.append(cyl(name + "_Motor", 0.06, 0.16, (0, 0.1, 0), M["fan_body"], cname, verts=12, rot=X90))
    head_parts.append(sphere(name + "_MotorBack", 0.065, (0, 0.18, 0), M["fan_body"], cname, sub=1, scale=(1, 0.8, 1)))
    # cage
    for k, ry in enumerate((-0.04, -0.12)):
        head_parts.append(torus(f"{name}_CageRing{k}", 0.24, 0.006, (0, ry, 0), M["chrome"], cname, seg=24, rseg=4, rot=X90))
    for k in range(12):
        a = k / 12 * 2 * math.pi
        head_parts.append(tube_path(f"{name}_Spoke{k}", [(0, -0.15, 0), (math.cos(a) * 0.12, -0.15, math.sin(a) * 0.12),
                                                         (math.cos(a) * 0.24, -0.12, math.sin(a) * 0.24),
                                                         (math.cos(a) * 0.24, 0.0, math.sin(a) * 0.24)], 0.003, M["chrome"], cname, sides=4))
    head_parts.append(cyl(name + "_Badge", 0.04, 0.01, (0, -0.155, 0), M["neon_g"], cname, verts=12, rot=X90))
    blades = []
    blades.append(cyl(name + "_Hub", 0.04, 0.04, (0, 0, 0), M["fan_body"], cname, verts=10, rot=X90))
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
SEATS = []


def plastic_stool(name, x, y, m, cname=FUR):
    cyl(name + "_Top", 0.155, 0.03, (x, y, 0.42), m, cname, verts=14)
    cyl(name + "_Body", 0.13, 0.22, (x, y, 0.3), m, cname, verts=4, r2=0.15, rot=(0, 0, R(45)))
    torus(name + "_Ring", 0.16, 0.012, (x, y, 0.2), m, cname, seg=4, rseg=4, rot=(0, 0, R(45)))
    for a in range(4):
        ang = a * math.pi / 2 + math.pi / 4
        box(f"{name}_Leg{a}", (0.05, 0.05, 0.08), (x + math.cos(ang) * 0.15, y + math.sin(ang) * 0.15, 0.19), m, cname, bevel=0.01)


def inox_stool(name, x, y, cname):
    cyl(name + "_Top", 0.16, 0.03, (x, y, 0.47), M["inox"], cname, verts=16)
    for a in range(4):
        ang = a * math.pi / 2 + math.pi / 4
        tube_path(f"{name}_Leg{a}", [(x + math.cos(ang) * 0.1, y + math.sin(ang) * 0.1, 0.46),
                                     (x + math.cos(ang) * 0.17, y + math.sin(ang) * 0.17, 0.15)], 0.01, M["inox"], cname)
    torus(name + "_Ring", 0.14, 0.006, (x, y, 0.28), M["inox"], cname, seg=12, rseg=4)


def table(name, x, y, cname=FUR, m=None):
    cyl(name + "_Top", 0.34, 0.03, (x, y, 0.56), m or M["inox"], cname, verts=20)
    torus(name + "_Rim", 0.34, 0.012, (x, y, 0.56), m or M["inox"], cname, seg=20, rseg=4)
    cyl(name + "_Pole", 0.025, 0.4, (x, y, 0.35), M["inox"], cname, verts=8)
    for a in range(4):
        ang = a * math.pi / 2
        box(f"{name}_Foot{a}", (0.22, 0.03, 0.02), (x + math.cos(ang) * 0.11, y + math.sin(ang) * 0.11, 0.16), M["inox"], cname,
            bevel=0, rot=(0, 0, ang))
    # table clutter
    box(name + "_Napkins", (0.09, 0.05, 0.08), (x + 0.15, y + 0.1, 0.615), M["plastic_blue"], cname, bevel=0.01)
    box(name + "_Tissue", (0.07, 0.03, 0.05), (x + 0.15, y + 0.1, 0.67), M["paper"], cname, bevel=0)
    cyl(name + "_TeaPot", 0.06, 0.1, (x - 0.15, y + 0.12, 0.62), M["plastic_yellow"], cname, verts=10)
    empty(name + "_Spot", (x, y, 0.575), LGT)


def build_furniture():
    tables = [("Table_1", -2.2, -2.2), ("Table_2", 0.1, -2.55), ("Table_3", 2.3, -2.2)]
    for n, x, y in tables:
        table(n, x, y)
    seat_defs = [  # x, y, table index
        (-2.75, -1.75, 0), (-1.65, -1.75, 0), (-2.2, -2.85, 0),
        (-0.45, -2.1, 1), (0.65, -2.1, 1),
        (1.75, -1.75, 2), (2.85, -1.75, 2), (2.3, -2.85, 2),
    ]
    stool_cols = [M["plastic_red"], M["plastic_blue"], M["plastic_red"], M["plastic_green"], M["plastic_blue"],
                  M["plastic_red"], M["plastic_yellow"], M["plastic_blue"]]
    for i, (x, y, t) in enumerate(seat_defs):
        plastic_stool(f"Stool_{i + 1}", x, y, stool_cols[i])
        tx, ty = tables[t][1], tables[t][2]
        yaw = math.atan2(tx - x, -(ty - y))  # blender: facing -Y is yaw 0
        empty(f"Seat_{i + 1:02d}", (x, y, 0.44), LGT, rot=(0, 0, yaw))
    # upgrade: extra table with inox stools
    table("UPG_Table4", 5.7, -2.3, cname=UPG)
    for i, (x, y) in enumerate([(5.15, -1.9), (6.25, -1.9)]):
        inox_stool(f"UPG_Inox_{i}", x, y, UPG)
        yaw = math.atan2(5.7 - x, -(-2.3 - y))
        empty(f"Seat_{9 + i:02d}", (x, y, 0.49), LGT, rot=(0, 0, yaw))
    # loose inox stools against the wall (always there)
    inox_stool("InoxWall_1", -5.2, -0.5, FUR)
    inox_stool("InoxWall_2", 5.3, -0.45, FUR)
    # A-frame chalk menu
    for k, s in enumerate((-1, 1)):
        box(f"MenuBoard{k}", (0.6, 0.03, 0.85), (-3.9, -3.78 + s * 0.12, 0.6), M["wood"], FUR, bevel=0.01,
            rot=(R(s * 12), 0, 0))
    box("MenuChalk", (0.52, 0.01, 0.75), (-3.9, -3.92, 0.61), M["chalk"], FUR, bevel=0, rot=(R(-12), 0, 0))
    text("MenuText", "MENU\nden da 25k\nsua da 30k\nbac xiu 35k\ncold brew 45k\ntra dao 40k\nFREQ.0 65k", 0.052,
         (-3.9, -3.935, 0.62), M["chalk_txt"], FUR, extrude=0, rot=(R(78), 0, 0))
    # trash bin, crate of bottles, scooter helmet hook...
    cyl("TrashBin", 0.17, 0.5, (-4.95, -3.6, 0.4), M["plastic_green"], FUR, verts=12, r2=0.2)
    cyl("TrashLid", 0.21, 0.04, (-4.95, -3.6, 0.67), M["plastic_green"], FUR, verts=12)
    box("BeerCrate", (0.45, 0.32, 0.28), (4.1, -0.35, 0.29), M["plastic_red"], FUR, bevel=0.02)
    for i in range(6):
        bottle(f"CrateBottle{i}", 3.95 + (i % 3) * 0.14, -0.42 + (i // 3) * 0.13, 0.32, M["bottle_g"], h=0.28, r=0.03)


# ================================================================== PLANTS
def tropical_plant(name, x, y, scale=1.0, cname=PLT):
    cyl(name + "_Pot", 0.24 * scale, 0.5 * scale, (x, y, 0.15 + 0.25 * scale), M["terracotta"], cname, verts=12, r2=0.3 * scale)
    torus(name + "_PotRim", 0.3 * scale, 0.025 * scale, (x, y, 0.15 + 0.5 * scale), M["terracotta"], cname, seg=12, rseg=4)
    cyl(name + "_Soil", 0.28 * scale, 0.02, (x, y, 0.15 + 0.48 * scale), M["soil"], cname, verts=12)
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
        l.location = l.location  # already local to origin
        l.parent = g


def street_tree(name, x, y):
    cyl(name + "_Trunk", 0.18, 4.2, (x, y, 2.2), M["trunk"], PLT, verts=8, r2=0.12)
    box(name + "_Guard", (0.9, 0.9, 0.12), (x, y, 0.2), M["curb"], PLT, bevel=0.02)
    cyl(name + "_Soil", 0.38, 0.02, (x, y, 0.27), M["soil"], PLT, verts=12)
    tube_path(name + "_Branch1", [(x, y, 3.2), (x + 0.9, y + 0.3, 4.3)], 0.06, M["trunk"], PLT)
    tube_path(name + "_Branch2", [(x, y, 3.6), (x - 0.8, y - 0.2, 4.6)], 0.05, M["trunk"], PLT)
    blobs = []
    for k in range(9):
        blobs.append(sphere(f"{name}_Canopy{k}", random.uniform(0.7, 1.1),
                            (random.uniform(-1.3, 1.3), random.uniform(-0.6, 0.6), random.uniform(-0.3, 0.7)),
                            M["leaf"] if k % 2 else M["leaf2"], PLT, sub=1))
    g = group(f"TreeCanopy_{name}", (x, y, 4.8), PLT, [])
    for b in blobs:
        b.parent = g


def build_plants():
    tropical_plant("PotL", -4.6, -0.45)
    tropical_plant("PotR", 4.6, -0.45, 0.9)
    tropical_plant("PotSmallL", -4.0, -0.3, 0.55)
    street_tree("TreeL", -9.5, -3.5)
    street_tree("TreeR", 11.5, -3.5)
    # upgrade: extra greenery
    tropical_plant("UPG_PlantA", -1.2, -0.65, 0.6, cname=UPG)
    tropical_plant("UPG_PlantB", 1.3, -0.65, 0.6, cname=UPG)
    tropical_plant("UPG_PlantC", 3.95, -3.82, 0.7, cname=UPG)
    for k in range(5):  # hanging pots on awning rod
        x = -3.6 + k * 1.8
        cyl(f"UPG_HangPot{k}", 0.09, 0.14, (x, -1.38, 2.7), M["terracotta"], UPG, verts=8, r2=0.11)
        tube_path(f"UPG_HangCord{k}", [(x, -1.38, 2.97), (x, -1.38, 2.77)], 0.004, M["black"], UPG)
        for j in range(4):
            sphere(f"UPG_Vine{k}_{j}", 0.06, (x + random.uniform(-0.08, 0.08), -1.38, 2.6 - j * 0.09), M["leaf2"], UPG, sub=1,
                   scale=(1, 0.5, 1.4))
    for o in [o for o in bpy.data.collections[UPG].objects if o.name.startswith("UPG_") and o.parent is None]:
        pass


# ================================================================== STREET FURNITURE
def build_street_props():
    # electric pole with Saigon-style tangled wires
    px, py = -6.4, -3.75
    cyl("Pole", 0.17, 8.5, (px, py, 4.3), M["concrete"], ENV, verts=8, r2=0.11)
    box("PoleArm", (1.6, 0.12, 0.12), (px, py, 7.6), M["concrete"], ENV, bevel=0.01)
    for k in (-0.6, 0, 0.6):
        cyl(f"Insulator{k}", 0.04, 0.12, (px + k, py, 7.72), M["cream"], ENV, verts=8)
    box("Transformer", (0.5, 0.45, 0.8), (px, py + 0.32, 6.4), M["shutter"], ENV, bevel=0.04)
    cyl("TransformerTop", 0.08, 0.1, (px, py + 0.32, 6.86), M["black"], ENV, verts=8)
    for k in range(4):
        box(f"PoleAd{k}", (0.28, 0.01, 0.2), (px + random.uniform(-0.05, 0.05), py - 0.17, 1.2 + k * 0.32),
            random.choice([M["paper"], M["sticker1"], M["poster2"], M["sticker3"]]), ENV, bevel=0, rot=(0, R(random.uniform(-8, 8)), 0))
    cable = M["black"]
    wires = [
        ((px, py, 7.4), (-4.0, 0.0, 4.6), 0.5), ((px, py, 7.2), (-4.0, 0.0, 4.5), 0.7),
        ((px, py, 7.7), (12.0, -3.7, 7.5), 0.9), ((px, py, 7.0), (12.0, -3.8, 6.9), 1.2),
        ((px, py, 7.7), (-20.0, -3.8, 7.6), 0.8), ((px, py, 7.1), (-20.0, -3.7, 7.0), 1.1),
        ((px, py, 6.8), (-6.4, -12.0, 7.5), 0.6), ((px, py, 6.6), (4.0, 0.0, 4.6), 1.4),
        ((px, py, 7.6), (-12.0, 0.0, 6.0), 0.5),
    ]
    for i, (a, b, s) in enumerate(wires):
        tube_path(f"Wire{i}", catenary(a, b, s, 18), 0.011, cable, ENV, sides=4)
    # wire coil on pole
    for k in range(5):
        torus(f"WireCoil{k}", 0.25 + k * 0.03, 0.012, (px + 0.05, py - 0.05, 5.6 - k * 0.05), cable, ENV, seg=16, rseg=4,
              rot=(R(random.uniform(-20, 20)), R(random.uniform(-20, 20)), 0))
    # street lamp
    lx, ly = 7.6, -3.8
    cyl("LampPole", 0.08, 6.0, (lx, ly, 3.1), M["shutter"], ENV, verts=10, r2=0.06)
    tube_path("LampArm", [(lx, ly, 6.0), (lx, ly - 0.6, 6.4), (lx, ly - 1.6, 6.45)], 0.04, M["shutter"], ENV)
    box("LampHead", (0.3, 0.6, 0.12), (lx, ly - 1.7, 6.42), M["shutter"], ENV, bevel=0.03)
    box("LampBulb", (0.22, 0.45, 0.03), (lx, ly - 1.7, 6.35), M["lamp"], ENV, bevel=0.01)
    empty("LM_StreetLamp", (lx, ly - 1.7, 6.2), LGT)
    # filament string lights from awning to pole and lamp
    strands = [
        ((-4.3, -1.38, 2.95), (px + 0.1, py, 3.2), 0.35),
        ((4.3, -1.38, 2.95), (lx, ly, 3.0), 0.4),
        ((-4.3, -1.38, 2.95), (4.3, -1.38, 2.95), 0.25),
    ]
    for i, (a, b, s) in enumerate(strands):
        pts = catenary(a, b, s, 24)
        tube_path(f"StringWire{i}", pts, 0.005, cable, NEO, sides=4)
        for j, p in enumerate(pts[1:-1]):
            if j % 2 == 0:
                sphere(f"StringBulb{i}_{j}", 0.035, (p[0], p[1], p[2] - 0.05), M["bulb"], NEO, sub=1)
                cyl(f"StringSock{i}_{j}", 0.012, 0.03, (p[0], p[1], p[2] - 0.015), M["black"], NEO, verts=6)


# ================================================================== NEIGHBOUR HOUSES
def tube_house(name, x0, x1, height, wall_m, shutter_m, sign=None, lit=0, balcony=True, tank=True):
    w = x1 - x0
    cx = (x0 + x1) / 2
    box(name + "_Wall", (w, 4.0, height), (cx, 2.0, height / 2), wall_m, ENV, bevel=0.02)
    # rolling shutter (ground floor)
    box(name + "_ShutterBox", (w - 0.5, 0.3, 0.3), (cx, -0.12, 3.05), shutter_m, ENV, bevel=0.03)
    for k in range(26):
        box(f"{name}_Slat{k}", (w - 0.6, 0.04, 0.09), (cx, -0.02, 0.3 + k * 0.1), shutter_m, ENV, bevel=0.012)
    box(name + "_ShutterHandle", (0.25, 0.05, 0.04), (cx, -0.06, 0.4), M["black"], ENV, bevel=0.01)
    for s in (-1, 1):
        box(f"{name}_Rail{s}", (0.06, 0.08, 2.7), (cx + s * (w / 2 - 0.27), -0.03, 1.65), M["metal"], ENV, bevel=0)
    box(name + "_Step", (w, 0.3, 0.12), (cx, -0.15, 0.21), M["curb"], ENV, bevel=0.01)
    # upper floor
    if height > 5:
        wz = 4.6
        box(name + "_Slab", (w + 0.1, 0.9, 0.14), (cx, -0.3, 3.55), M["cement"], ENV, bevel=0.02)
        win_m = M["window_lit"] if lit == 1 else (M["window_tv"] if lit == 2 else M["window_dark"])
        box(name + "_Window", (w * 0.55, 0.05, 1.4), (cx, -0.01, wz), win_m, ENV, bevel=0)
        box(name + "_WinFrame", (w * 0.6, 0.08, 1.5), (cx, 0.02, wz), M["wood_dark"], ENV, bevel=0.01)
        for k in range(7):  # iron grille
            box(f"{name}_Grille{k}", (0.025, 0.03, 1.4), (cx - w * 0.27 + k * w * 0.09, -0.06, wz), M["iron"], ENV, bevel=0)
        if balcony:
            box(name + "_BalcRail", (w, 0.04, 0.05), (cx, -0.72, 4.5), M["iron"], ENV, bevel=0)
            for k in range(int(w / 0.15)):
                box(f"{name}_Baluster{k}", (0.02, 0.02, 0.9), (x0 + 0.08 + k * 0.15, -0.72, 4.05), M["iron"], ENV, bevel=0)
            for k in range(3):
                cyl(f"{name}_BalcPot{k}", 0.12, 0.22, (x0 + 0.6 + k * 1.2, -0.5, 3.73), M["terracotta"], ENV, verts=8, r2=0.14)
                sphere(f"{name}_BalcBush{k}", 0.22, (x0 + 0.6 + k * 1.2, -0.5, 4.0), M["leaf2"], ENV, sub=1)
            # laundry line
            tube_path(name + "_Laundry", catenary((x0 + 0.3, -0.6, 5.3), (x1 - 0.3, -0.6, 5.3), 0.15), 0.004, M["black"], ENV, sides=4)
            for k in range(4):
                box(f"{name}_Cloth{k}", (0.35, 0.01, 0.5), (x0 + 0.8 + k * (w - 1.6) / 3, -0.6, 4.95),
                    random.choice([M["sticker2"], M["plastic_blue"], M["cream"], M["sticker1"]]), ENV, bevel=0)
        box(name + "_AC", (0.7, 0.28, 0.45), (x1 - 0.6, -0.15, 5.7), M["fan_body"], ENV, bevel=0.03)
        cyl(name + "_ACFan", 0.15, 0.02, (x1 - 0.72, -0.3, 5.7), M["black"], ENV, verts=12, rot=X90)
    box(name + "_Cap", (w + 0.1, 4.1, 0.15), (cx, 2.0, height + 0.07), M["cement_dark"], ENV, bevel=0.02)
    if tank:
        cyl(name + "_Tank", 0.4, 1.3, (cx, 1.5, height + 0.6), M["tank"], ENV, verts=14, rot=(0, R(90), 0))
        for s in (-1, 1):
            box(f"{name}_TankLeg{s}", (0.08, 0.5, 0.25), (cx + s * 0.45, 1.5, height + 0.2), M["iron"], ENV, bevel=0)
    if sign:
        box(name + "_Sign", (w * 0.8, 0.08, 0.5), (cx, -0.3, 3.35), M["cream"], ENV, bevel=0.02)
        text(name + "_SignTxt", sign, 0.2, (cx, -0.35, 3.35), M["red_dark"], ENV, extrude=0.005)
    box(name + "_HouseNo", (0.25, 0.02, 0.16), (x0 + 0.3, -0.02, 2.8), M["plastic_blue"], ENV, bevel=0)


def build_neighbours():
    tube_house("HouseA", -8.1, -4.25, 7.6, M["house1"], M["shutter_b"], sign="SUA XE", lit=1)
    tube_house("HouseB", -12.3, -8.1, 6.4, M["house2"], M["shutter"], lit=2)
    tube_house("HouseC", 4.25, 8.4, 8.0, M["house3"], M["shutter"], sign="TAP HOA", lit=0)
    tube_house("HouseD", 8.4, 12.6, 5.6, M["house4"], M["shutter_b"], lit=1)
    tube_house("HouseE", -16.5, -12.3, 9.0, M["house3"], M["shutter"], lit=0)
    tube_house("HouseF", 12.6, 16.8, 7.0, M["house1"], M["shutter"], lit=2)
    # far-side silhouettes behind the camera side are omitted (camera is there)


# ================================================================== WEATHER (puddles)
def build_weather():
    for i, (x, y, sx, sy) in enumerate([(-1.0, -5.6, 1.4, 0.6), (4.5, -8.6, 1.8, 0.7), (-6.0, -9.4, 1.2, 0.5),
                                        (1.6, -3.3, 0.7, 0.35), (-3.6, -2.9, 0.5, 0.3), (8.5, -5.2, 1.0, 0.5)]):
        z = 0.012 if y < -4 else 0.172
        cyl(f"Puddle_{i:02d}", 0.5, 0.004, (x, y, z), M["puddle"], WEA, verts=18, rot=(0, 0, R(random.uniform(0, 30))))
        o = bpy.data.objects[f"Puddle_{i:02d}"]
        o.scale = (sx, sy, 1)
        o["dyn"] = 1


# ================================================================== UPGRADES (hidden by default at runtime)
def build_upgrades():
    # extra neon
    tube_path("UPG_NeonWave", [(-3.0 + i * 0.25, -0.12, 0.6 + 0.08 * math.sin(i * 1.3)) for i in range(25)], 0.014, M["neon_p"], UPG)
    box("UPG_OpenSignBox", (0.6, 0.05, 0.26), (-2.45, 0.0, 2.45), M["black"], UPG, bevel=0.02)
    text("UPG_OpenSign", "OPEN", 0.15, (-2.45, -0.04, 2.45), M["neon_r"], UPG, extrude=0.01)
    # decor: bunting flags + lanterns
    pts = catenary((-4.3, -1.4, 2.8), (4.3, -1.4, 2.8), 0.3, 30)
    tube_path("UPG_BuntingLine", pts, 0.004, M["black"], UPG, sides=4)
    for j, p in enumerate(pts[1:-1]):
        cyl(f"UPG_Flag{j}", 0.09, 0.01, (p[0], p[1] - 0.01, p[2] - 0.08), [M["flag1"], M["flag2"], M["flag3"]][j % 3], UPG,
            verts=3, rot=(R(90), R(180), 0))
    for k, x in enumerate((-2.5, 0.0, 2.5)):
        sphere(f"UPG_Lantern{k}", 0.16, (x, -1.0, 2.55), M["neon_r"], UPG, sub=1, scale=(1, 1, 1.25))
        cyl(f"UPG_LanternCap{k}", 0.08, 0.05, (x, -1.0, 2.75), M["label_y"], UPG, verts=8)
    # soundproof foam panels (interior walls) + door seal
    for i in range(6):
        for j in range(2):
            box(f"UPG_Foam{i}_{j}", (0.5, 0.06, 0.5), (-3.2 + i * 0.55 if i < 3 else 0.4 + i * 0.3, 4.9, 3.2 + j * 0.55),
                M["foam"], UPG, bevel=0.03)
    for side in (-1, 1):
        for j in range(5):
            box(f"UPG_FoamSide{side}_{j}", (0.06, 0.5, 0.5), (side * 3.93, 1.2 + j * 0.6, 3.4), M["foam"], UPG, bevel=0.03)
    box("UPG_DoorSeal", (6.6, 0.04, 0.03), (0, -0.09, 2.97), M["rubber"], UPG, bevel=0)
    # rain cover canopy over the seating area
    for s in (-1, 1):
        cyl(f"UPG_CanopyPole{s}", 0.03, 2.65, (s * 4.0, -3.7, 1.47), M["inox"], UPG, verts=8)
    for i in range(10):
        x = -4.2 + i * 0.84 + 0.42
        box(f"UPG_Canopy{i}", (0.85, 2.4, 0.02), (x, -2.5, 2.83), M["tarp"] if i % 2 else M["awning_c"], UPG, bevel=0,
            rot=(R(-3), 0, 0))
    tube_path("UPG_CanopyBar", [(-4.2, -3.7, 2.78), (4.2, -3.7, 2.78)], 0.025, M["inox"], UPG)
    # better coffee machine
    box("UPG_Espresso_Body", (0.7, 0.45, 0.5), (2.0, 3.05, 1.61), M["chrome"], UPG, bevel=0.05)
    box("UPG_Espresso_Panel", (0.62, 0.02, 0.18), (2.0, 2.82, 1.7), M["black_gloss"], UPG, bevel=0)
    for k in range(3):
        cyl(f"UPG_Espresso_Group{k}", 0.045, 0.06, (1.78 + k * 0.22, 2.8, 1.46), M["chrome"], UPG, verts=10)
        box(f"UPG_Espresso_Led{k}", (0.03, 0.005, 0.02), (1.78 + k * 0.22, 2.808, 1.74), M["led"], UPG, bevel=0)
    # vintage record player on the bar
    box("UPG_Vintage_Body", (0.5, 0.4, 0.14), (3.05, 3.15, 1.43), M["wood_light"], UPG, bevel=0.02)
    cyl("UPG_Vintage_Disc", 0.16, 0.01, (3.0, 3.15, 1.51), M["vinyl"], UPG, verts=20)
    cyl("UPG_Vintage_Label", 0.05, 0.012, (3.0, 3.15, 1.512), M["label_y"], UPG, verts=12)
    # mixer pro LED bar on booth front
    for k in range(16):
        box(f"UPG_MixerProLED{k}", (0.08, 0.01, 0.04), (-1.4 + k * 0.106, 1.38, 1.25), M["led"] if k % 3 else M["neon_p"], UPG, bevel=0)


# ================================================================== camera (preview) + build
def build_camera():
    cam_data = bpy.data.cameras.new("CAM_Main")
    cam_data.type = "ORTHO"
    cam_data.ortho_scale = 15.5
    cam = bpy.data.objects.new("CAM_Main", cam_data)
    bpy.data.collections[CAM].objects.link(cam)
    pitch = R(12)
    dist = 30
    cam.location = (0, -2.5 - dist * math.cos(pitch), 2.6 + dist * math.sin(pitch))
    cam.rotation_euler = (R(90) - pitch, 0, 0)
    bpy.context.scene.camera = cam
    for name, (x, y, z), col, en in [("L_Interior", (0, 2.5, 3.6), "#ffc46b", 900), ("L_Street", (7.6, -5.5, 6.0), "#ff9a3c", 1800),
                                     ("L_Neon", (0.5, -1.5, 3.6), "#a8ff60", 300)]:
        ld = bpy.data.lights.new(name, "POINT")
        ld.energy = en
        ld.color = hex2lin(col)[:3]
        lo = bpy.data.objects.new(name, ld)
        lo.location = (x, y, z)
        bpy.data.collections[LGT].objects.link(lo)
    w = bpy.data.worlds.new("Night")
    w.use_nodes = True
    w.node_tree.nodes["Background"].inputs[0].default_value = hex2lin(PALETTE["night_blue"])
    w.node_tree.nodes["Background"].inputs[1].default_value = 0.4
    bpy.context.scene.world = w


build_street()
build_building()
build_signs()
build_interior()
build_dj()
build_speakers()
build_fans()
build_furniture()
build_plants()
build_street_props()
build_neighbours()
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

join_static(["PBM_Street", "PBM_Building", "PBM_Interior", "PBM_Furniture", "PBM_DJEquipment", "PBM_Speakers",
             "PBM_Fans", "PBM_Plants", "PBM_Neon", "PBM_Environment", "PBM_Upgrades"])

os.makedirs(SCENE_DIR, exist_ok=True)
os.makedirs(EXPORT_DIR, exist_ok=True)
bpy.ops.wm.save_as_mainfile(filepath=os.path.join(SCENE_DIR, "pbm_environment.blend"))
export_glb(os.path.join(EXPORT_DIR, "environment.glb"),
           collections=["PBM_Environment", "PBM_Building", "PBM_Interior", "PBM_Furniture", "PBM_DJEquipment",
                        "PBM_Speakers", "PBM_Fans", "PBM_Plants", "PBM_Neon", "PBM_Street", "PBM_Weather",
                        "PBM_Lighting", "PBM_Upgrades"], draco=True)

tri = sum(len(p.vertices) - 2 for o in bpy.data.objects if o.type == "MESH" for p in o.data.polygons)
meshes = sum(1 for o in bpy.data.objects if o.type == "MESH")
print(f"[stats] mesh objects={meshes} triangles~{tri}")

if "--render" in sys.argv:
    sc = bpy.context.scene
    sc.render.engine = "BLENDER_EEVEE_NEXT" if "BLENDER_EEVEE_NEXT" in [e.identifier for e in bpy.types.RenderSettings.bl_rna.properties["engine"].enum_items] else "BLENDER_EEVEE"
    sc.render.resolution_x = 1280
    sc.render.resolution_y = 720
    sc.render.filepath = os.path.join(ROOT, "docs", "screenshots", "blender_environment.png")
    bpy.ops.render.render(write_still=True)
