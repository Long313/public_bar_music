import { useEffect, useRef } from 'react';
import { useFrame, useThree } from '@react-three/fiber';
import { OrthographicCamera, Vector3 } from 'three';
import { G, useGame } from '../stores/gameStore';
import { sim } from '../gameplay/sim';
import { TV, tvFocusHeight } from './tvGeometry';

const PITCH = (10 * Math.PI) / 180; // looking down ~10° (keeps the DJ visible under the awning)
const DIST = 42;
const DIR = new Vector3(0, Math.sin(PITCH), Math.cos(PITCH));

interface View {
  target: Vector3;
  height: number; // world units visible vertically
}

function focusView(): View {
  const s = G();
  const f = s.focus;
  switch (f.kind) {
    // when a panel is open the subject is framed in the top part of the screen, above the panel
    case 'dj': return s.panel === 'mixer' ? { target: new Vector3(-0.6, 0.15, -1.9), height: 4.6 } : { target: new Vector3(-0.6, 1.75, -1.9), height: 3.6 };
    case 'bar': return s.panel === 'bar' ? { target: new Vector3(2.5, 0.35, -3.0), height: 4.4 } : { target: new Vector3(2.5, 1.6, -3.0), height: 3.6 };
    case 'door': return { target: new Vector3(0, 1.6, 0.4), height: 5 };
    case 'street': return { target: new Vector3(0, 1.2, 5.5), height: 8 };
    // the wall TV: height is fitted to the screen size in the frame loop
    case 'tv': return { target: new Vector3(TV.x, TV.y - 0.12, TV.z), height: 3 };
    case 'customer': {
      const c = sim.customers.find((x) => x.uid === f.uid);
      if (c) return { target: new Vector3(c.pos.x, c.y + (s.activeDialogue ? 0.15 : 0.75), c.pos.z), height: s.activeDialogue ? 3.6 : 3.1 };
      return { target: new Vector3(0, 2.75, 0.5), height: 12.2 };
    }
    default: return { target: new Vector3(0, 2.75, 0.5), height: 12.2 };
  }
}

/** Orthographic diorama camera with smooth focus transitions, limited pan and zoom (wheel / pinch). */
export function CameraRig() {
  const { camera, size, gl } = useThree();
  const target = useRef(new Vector3(0, 2.75, 0.5));
  const height = useRef(12.2);
  const pan = useRef(new Vector3());
  const zoomMul = useRef(1);
  const focusKind = useGame((s) => s.focus.kind);

  useEffect(() => {
    pan.current.set(0, 0, 0);
    zoomMul.current = 1;
  }, [focusKind]);

  useEffect(() => {
    const el = gl.domElement;
    const pointers = new Map<number, { x: number; y: number }>();
    let pinchStart = 0;
    let startZoom = 1;
    let dragging = false;
    const onDown = (e: PointerEvent) => {
      pointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
      dragging = false;
      if (pointers.size === 2) {
        const [a, b] = [...pointers.values()];
        pinchStart = Math.hypot(a.x - b.x, a.y - b.y);
        startZoom = zoomMul.current;
      }
    };
    const onMove = (e: PointerEvent) => {
      const prev = pointers.get(e.pointerId);
      if (!prev) return;
      const cur = { x: e.clientX, y: e.clientY };
      pointers.set(e.pointerId, cur);
      if (pointers.size === 2) {
        const [a, b] = [...pointers.values()];
        const d = Math.hypot(a.x - b.x, a.y - b.y);
        if (pinchStart > 0) zoomMul.current = Math.min(1.25, Math.max(0.3, startZoom * (pinchStart / d)));
        return;
      }
      const dx = cur.x - prev.x;
      const dy = cur.y - prev.y;
      if (Math.abs(dx) + Math.abs(dy) > 2) dragging = true;
      if (!dragging) return;
      const worldPerPx = (height.current * zoomMul.current) / size.height;
      pan.current.x = Math.max(-7, Math.min(7, pan.current.x - dx * worldPerPx));
      pan.current.y = Math.max(-2, Math.min(3, pan.current.y + dy * worldPerPx));
    };
    const onUp = (e: PointerEvent) => {
      pointers.delete(e.pointerId);
      if (pointers.size < 2) pinchStart = 0;
    };
    const onWheel = (e: WheelEvent) => {
      e.preventDefault();
      zoomMul.current = Math.min(1.25, Math.max(0.3, zoomMul.current * (1 + Math.sign(e.deltaY) * 0.08)));
    };
    el.addEventListener('pointerdown', onDown);
    window.addEventListener('pointermove', onMove);
    window.addEventListener('pointerup', onUp);
    window.addEventListener('pointercancel', onUp);
    el.addEventListener('wheel', onWheel, { passive: false });
    return () => {
      el.removeEventListener('pointerdown', onDown);
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerup', onUp);
      window.removeEventListener('pointercancel', onUp);
      el.removeEventListener('wheel', onWheel);
    };
  }, [gl, size.height]);

  useFrame((_, dt) => {
    const cam = camera as OrthographicCamera;
    const v = focusView();
    // on portrait screens keep the facade width visible
    const aspect = size.width / size.height;
    let h = v.height;
    if (G().focus.kind === 'overview' && aspect < 1.45) h = Math.max(h, (aspect < 0.8 ? 11.5 : 17.5) / aspect);
    if (G().focus.kind === 'tv') h = tvFocusHeight(size.width, size.height);
    if (sim.cutscene) h *= 0.82;
    const k = 1 - Math.exp(-dt * 3.2);
    target.current.lerp(v.target.clone().add(pan.current), k);
    height.current += (h - height.current) * k;
    const viewH = height.current * zoomMul.current;
    cam.position.copy(target.current).addScaledVector(DIR, DIST);
    cam.lookAt(target.current);
    cam.zoom = size.height / viewH;
    cam.near = 0.1;
    cam.far = 140;
    cam.updateProjectionMatrix();
  });

  return null;
}
