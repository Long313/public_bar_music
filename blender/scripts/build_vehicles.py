"""
PUBLIC BAR MUSIC - generic underbone motorbike (original design, not a real brand).
Run:  Blender -b -P blender/scripts/build_vehicles.py
Outputs: public/models/vehicles.glb, blender/scenes/pbm_vehicles.blend
Faces -Y in Blender (+Z in three.js). Body colour material "VEH_Body" is recoloured at runtime.
"""
import bpy, sys, os, math
sys.path.insert(0, os.path.dirname(__file__))
from pbm_helpers import *  # noqa

R = math.radians
reset_scene()
V = coll("PBM_Vehicles")
M = {
    "body": mat("VEH_Body", "#c43a3a", 0.35, 0.2),
    "black": mat("VEH_Black", "#151515", 0.6),
    "tire": mat("VEH_Tire", "#1a1a1a", 0.9),
    "chrome": mat("VEH_Chrome", "#d9dde2", 0.15, 1.0),
    "seat": mat("VEH_Seat", "#2a211c", 0.7),
    "head": mat("VEH_Headlight", "#fff3cf", 0.2, emit="#ffeab0", strength=8.0),
    "tail": mat("VEH_Taillight", "#ff3030", 0.3, emit="#ff2020", strength=5.0),
    "plate": mat("VEH_Plate", "#f2f2f2", 0.6),
}
parts = []
for name, y in (("Front", -0.62), ("Rear", 0.62)):
    t = torus(f"Wheel{name}_Tire", 0.26, 0.055, (0, 0, 0), M["tire"], V, seg=20, rseg=6, rot=(0, R(90), 0))
    h = cyl(f"Wheel{name}_Hub", 0.08, 0.1, (0, 0, 0), M["chrome"], V, verts=12, rot=(0, R(90), 0))
    spokes = [box(f"Wheel{name}_Spoke{k}", (0.02, 0.4, 0.02), (0, 0, 0), M["chrome"], V, bevel=0, rot=(R(k * 45), 0, 0)) for k in range(4)]
    g = lgroup(f"Wheel_{name}", (0, y, 0.31), V, [t, h] + spokes)
    parts.append(g)
parts += [
    box("Frame", (0.12, 1.0, 0.1), (0, 0.05, 0.5), M["black"], V, bevel=0.03, rot=(R(-10), 0, 0)),
    box("BodyRear", (0.32, 0.7, 0.32), (0, 0.35, 0.68), M["body"], V, bevel=0.1, seg=2),
    box("BodyFront", (0.3, 0.25, 0.6), (0, -0.48, 0.75), M["body"], V, bevel=0.08, seg=2, rot=(R(-18), 0, 0)),
    box("LegShield", (0.36, 0.1, 0.4), (0, -0.36, 0.55), M["body"], V, bevel=0.05, rot=(R(-10), 0, 0)),
    box("Seat", (0.3, 0.62, 0.1), (0, 0.33, 0.88), M["seat"], V, bevel=0.05, seg=2),
    box("Engine", (0.24, 0.3, 0.22), (0, 0.05, 0.36), M["black"], V, bevel=0.04),
    cyl("Exhaust", 0.04, 0.6, (0.17, 0.4, 0.3), M["chrome"], V, verts=10, rot=(R(90), 0, 0), r2=0.035),
    box("FenderFront", (0.14, 0.42, 0.04), (0, -0.63, 0.6), M["body"], V, bevel=0.02, rot=(R(10), 0, 0)),
    box("FenderRear", (0.2, 0.3, 0.05), (0, 0.85, 0.66), M["body"], V, bevel=0.02, rot=(R(-20), 0, 0)),
    cyl("Fork", 0.025, 0.55, (0, -0.6, 0.55), M["chrome"], V, verts=8, rot=(R(-18), 0, 0)),
    box("HeadlightHousing", (0.2, 0.12, 0.16), (0, -0.66, 1.03), M["body"], V, bevel=0.05),
    box("Headlight", (0.14, 0.02, 0.09), (0, -0.725, 1.03), M["head"], V, bevel=0.02),
    box("Taillight", (0.14, 0.03, 0.05), (0, 0.98, 0.74), M["tail"], V, bevel=0.01),
    box("Plate", (0.16, 0.01, 0.1), (0, 1.0, 0.62), M["plate"], V, bevel=0),
    tube_path("Handlebar", [(-0.32, -0.6, 1.12), (0, -0.62, 1.1), (0.32, -0.6, 1.12)], 0.016, M["chrome"], V),
    tube_path("MirrorL", [(0.2, -0.6, 1.12), (0.25, -0.6, 1.32)], 0.008, M["chrome"], V),
    tube_path("MirrorR", [(-0.2, -0.6, 1.12), (-0.25, -0.6, 1.32)], 0.008, M["chrome"], V),
    cyl("MirrorGlassL", 0.05, 0.01, (0.25, -0.6, 1.35), M["chrome"], V, verts=10, rot=(R(90), 0, 0)),
    cyl("MirrorGlassR", 0.05, 0.01, (-0.25, -0.6, 1.35), M["chrome"], V, verts=10, rot=(R(90), 0, 0)),
    box("GripL", (0.1, 0.04, 0.04), (0.33, -0.6, 1.12), M["black"], V, bevel=0.01),
    box("GripR", (0.1, 0.04, 0.04), (-0.33, -0.6, 1.12), M["black"], V, bevel=0.01),
    box("Footrest", (0.6, 0.04, 0.03), (0, -0.05, 0.3), M["black"], V, bevel=0.01),
    box("Kickstand", (0.03, 0.03, 0.3), (0.12, 0.1, 0.17), M["black"], V, bevel=0, rot=(0, R(25), 0)),
]
empty("RiderSeat", (0, 0.2, 0.62), V)
group("Motorbike", (0, 0, 0), V, parts)
join_static(["PBM_Vehicles"])
bpy.ops.wm.save_as_mainfile(filepath=os.path.join(SCENE_DIR, "pbm_vehicles.blend"))
export_glb(os.path.join(EXPORT_DIR, "vehicles.glb"), collections=["PBM_Vehicles"], draco=True)
