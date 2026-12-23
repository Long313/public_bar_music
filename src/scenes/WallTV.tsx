import { useEffect, useMemo, useRef } from 'react';
import { useFrame, useThree } from '@react-three/fiber';
import { useGLTF } from '@react-three/drei';
import { CanvasTexture, Mesh, SRGBColorSpace, Vector3 } from 'three';
import { DRACO } from '../utils/assets';
import { ENV_URL } from './EnvironmentModel';
import { G } from '../stores/gameStore';
import { L } from '../online/loungeStore';
import { ytView } from '../online/ytView';
import { TRACKS } from '../online/protocol';
import { ytThumb } from '../online/youtube';
import { PRESET_MAP } from '../audio/presets';
import { AudioEngine } from '../audio/AudioEngine';
import { TV, tvView } from './tvGeometry';

const W = 640;
const H = 360;

type Mode = 'station' | 'yt' | 'yt-live';

function wrap(ctx: CanvasRenderingContext2D, text: string, x: number, y: number, maxW: number, lh: number, maxLines: number) {
  const words = text.split(/\s+/);
  let line = '';
  let n = 0;
  for (let i = 0; i < words.length; i++) {
    const test = line ? line + ' ' + words[i] : words[i];
    if (ctx.measureText(test).width > maxW && line) {
      if (n === maxLines - 1) {
        ctx.fillText(line + '…', x, y + n * lh);
        return;
      }
      ctx.fillText(line, x, y + n * lh);
      n++;
      line = words[i];
    } else line = test;
  }
  ctx.fillText(line, x, y + n * lh);
}

/**
 * The TV hung inside the shopfront, left of the DJ. Lounge + YouTube request: the real YouTube player is laid over it when it is big enough on
 * screen (see LoungeYouTube); otherwise the TV shows the video's thumbnail and title. The rest of the time it shows the
 * station screen with the record that is playing and a spectrum driven by the live audio analyser.
 */
export function WallTV() {
  const gltf = useGLTF(ENV_URL, DRACO);
  const { camera, gl } = useThree();
  const mesh = useRef<Mesh>(null);
  const canvas = useMemo(() => {
    const c = document.createElement('canvas');
    c.width = W;
    c.height = H;
    return c;
  }, []);
  const tex = useMemo(() => {
    const t = new CanvasTexture(canvas);
    t.colorSpace = SRGBColorSpace;
    return t;
  }, [canvas]);
  const thumb = useRef<{ id: string; img: HTMLImageElement | null }>({ id: '', img: null });
  const last = useRef(0);
  const corners = useMemo(() => [new Vector3(), new Vector3(), new Vector3(), new Vector3()], []);

  // place the picture on the Blender screen panel (falls back to the documented position)
  const pos = useMemo(() => {
    const node = gltf.scene.getObjectByName('TV_Screen');
    const p = new Vector3(TV.x, TV.y, TV.z);
    if (node) {
      node.updateWorldMatrix(true, false);
      node.getWorldPosition(p);
    }
    return p.add(new Vector3(0, 0, 0.004));
  }, [gltf]);

  useEffect(() => () => { tex.dispose(); tvView.visible = false; }, [tex]);

  const draw = (mode: Mode, t: number) => {
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    const yt = L().snapshot?.music.yt;
    if (mode === 'yt-live') {
      // the real player covers the screen: keep it black underneath
      ctx.fillStyle = '#000';
      ctx.fillRect(0, 0, W, H);
      return;
    }
    if (mode === 'yt' && yt) {
      if (thumb.current.id !== yt.id) {
        const img = new Image();
        img.crossOrigin = 'anonymous';
        thumb.current = { id: yt.id, img: null };
        img.onload = () => { if (thumb.current.id === yt.id) thumb.current.img = img; };
        img.src = ytThumb(yt.id);
      }
      ctx.fillStyle = '#0b0b0d';
      ctx.fillRect(0, 0, W, H);
      const img = thumb.current.img;
      if (img) ctx.drawImage(img, 0, 0, W, H);
      const g = ctx.createLinearGradient(0, H * 0.45, 0, H);
      g.addColorStop(0, 'rgba(0,0,0,0)');
      g.addColorStop(1, 'rgba(0,0,0,0.85)');
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, W, H);
      ctx.fillStyle = '#ff4e45';
      ctx.beginPath();
      ctx.roundRect(24, H - 112, 70, 34, 8);
      ctx.fill();
      ctx.fillStyle = '#fff';
      ctx.beginPath();
      ctx.moveTo(52, H - 104); ctx.lineTo(52, H - 86); ctx.lineTo(68, H - 95); ctx.closePath();
      ctx.fill();
      ctx.font = '600 30px system-ui, sans-serif';
      wrap(ctx, yt.title, 24, H - 44, W - 48, 34, 1);
      ctx.font = '500 18px system-ui, sans-serif';
      ctx.fillStyle = 'rgba(255,255,255,0.7)';
      ctx.fillText('YouTube · đang phát cho cả quán', 108, H - 89);
      return;
    }
    // station screen
    const online = G().phase === 'online';
    const trackId = online ? L().snapshot?.music.track : G().setup.record;
    const name = (online ? TRACKS.find((x) => x.id === trackId)?.name : PRESET_MAP[trackId ?? '']?.name) ?? '';
    const playing = online || (G().setup.speakers && !!name);
    const cover = PRESET_MAP[trackId ?? '']?.cover ?? ['#12261C', '#A8FF60'];
    const bg = ctx.createLinearGradient(0, 0, W, H);
    bg.addColorStop(0, cover[0]);
    bg.addColorStop(1, '#07080c');
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, W, H);
    ctx.fillStyle = cover[1];
    ctx.font = '800 34px system-ui, sans-serif';
    ctx.fillText('PUBLIC MUSIC FM', 28, 58);
    ctx.font = '500 18px system-ui, sans-serif';
    ctx.fillStyle = 'rgba(255,255,255,0.6)';
    ctx.fillText('SIDEWALK SESSIONS · FREQ. 0', 30, 86);
    ctx.fillStyle = '#fff';
    ctx.font = '600 26px system-ui, sans-serif';
    ctx.fillText(playing ? `♪ ${name}` : 'Đang chờ đĩa…', 30, 128);
    // spectrum: three live bands from the master analyser spread over 28 bars
    const lv = AudioEngine.getLevels();
    const n = 28;
    const bw = (W - 60) / n;
    for (let i = 0; i < n; i++) {
      const f = i / (n - 1);
      const band = f < 0.3 ? lv.bass : f < 0.7 ? lv.mid : lv.high;
      const wob = 0.75 + 0.25 * Math.sin(t * 6 + i * 1.7);
      const v = playing ? Math.min(1, band * 1.6 * wob + 0.03) : 0.03;
      const h = v * 170;
      ctx.fillStyle = cover[1];
      ctx.globalAlpha = 0.35 + 0.65 * v;
      ctx.fillRect(30 + i * bw, H - 28 - h, bw - 5, h);
    }
    ctx.globalAlpha = 1;
  };

  useFrame(({ clock }) => {
    const m = mesh.current;
    if (!m) return;
    // where the screen is on the page (the YouTube overlay follows it)
    const hw = TV.w / 2;
    const hh = TV.h / 2;
    corners[0].set(pos.x - hw, pos.y + hh, pos.z);
    corners[1].set(pos.x + hw, pos.y - hh, pos.z);
    const r = gl.domElement.getBoundingClientRect();
    corners[0].project(camera);
    corners[1].project(camera);
    const inside = corners.slice(0, 2).every((c) => c.x >= -1 && c.x <= 1 && c.y >= -1 && c.y <= 1 && c.z < 1);
    tvView.visible = inside && r.width > 0;
    tvView.left = r.left + ((corners[0].x + 1) / 2) * r.width;
    tvView.top = r.top + ((1 - corners[0].y) / 2) * r.height;
    tvView.width = ((corners[1].x - corners[0].x) / 2) * r.width;
    tvView.height = ((corners[0].y - corners[1].y) / 2) * r.height;

    const t = clock.elapsedTime;
    const fps = G().settings.graphics === 'low' ? 8 : 15;
    if (t - last.current < 1 / fps) return;
    last.current = t;
    const yt = G().phase === 'online' ? L().snapshot?.music.yt : null;
    const v = ytView();
    const mode: Mode = yt ? (v.onTv && !v.off ? 'yt-live' : 'yt') : 'station';
    draw(mode, t);
    tex.needsUpdate = true;
  });

  return (
    <mesh ref={mesh} position={pos} name="TV_Picture">
      <planeGeometry args={[TV.w, TV.h]} />
      <meshBasicMaterial map={tex} toneMapped={false} color="#e6e6e6" />
    </mesh>
  );
}
