/** The TV hung inside the shopfront, left of the DJ (TV_Screen in blender/scripts/build_environment.py; game z = −blender y). */
export const TV = { x: -1.75, y: 1.97, z: -0.448, w: 1.12, h: 0.63 };

/** Pixels the TV must cover before the YouTube player is shown on it (YouTube API terms: viewport ≥ 200×200). */
export const TV_MIN_PX = 200;

/**
 * Orthographic view height (world units) for the "watch the TV" camera: the screen ~250 px tall where there is room,
 * never wider than 94% of the canvas (phones in portrait).
 */
export function tvFocusHeight(width: number, height: number): number {
  const projH = TV.h * Math.cos((10 * Math.PI) / 180); // camera pitches down 10°
  const byHeight = Math.min(3.4, Math.max(1.6, (projH * height) / 250));
  const byWidth = TV.w / 0.94 / (width / height);
  return Math.max(byHeight, byWidth);
}

/** Where the TV screen currently is on the page (CSS px, viewport coordinates), written every frame by WallTV. */
export const tvView = { visible: false, left: 0, top: 0, width: 0, height: 0 };
