import { CanvasTexture, SRGBColorSpace } from 'three';

let radial: CanvasTexture | null = null;

/** Soft white radial falloff (light spill decals, contact shadows). Generated once, shared. */
export function radialTexture(): CanvasTexture {
  if (radial) return radial;
  const c = document.createElement('canvas');
  c.width = c.height = 128;
  const g = c.getContext('2d')!;
  const grd = g.createRadialGradient(64, 64, 0, 64, 64, 64);
  grd.addColorStop(0, 'rgba(255,255,255,1)');
  grd.addColorStop(0.35, 'rgba(255,255,255,0.55)');
  grd.addColorStop(0.7, 'rgba(255,255,255,0.15)');
  grd.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = grd;
  g.fillRect(0, 0, 128, 128);
  radial = new CanvasTexture(c);
  radial.colorSpace = SRGBColorSpace;
  return radial;
}
