import { DRACO } from '../utils/assets';
import { useEffect, useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import { useGLTF } from '@react-three/drei';
import { AdditiveBlending, Color, DoubleSide, Euler, Mesh, MeshBasicMaterial, MeshStandardMaterial, Object3D, Quaternion, Vector3 } from 'three';
import { radialTexture } from '../utils/textures';
import { useGame, G } from '../stores/gameStore';
import { sim } from '../gameplay/sim';
import { AudioEngine } from '../audio/AudioEngine';
import { LightingSystem } from '../systems/LightingSystem';
import { UpgradeSystem } from '../systems/UpgradeSystem';
import { NIGHT_START } from '../data/world';

export const ENV_URL = '/models/environment.glb';

interface Dyn {
  node: Object3D;
  base: Vector3;
  baseRot: Euler;
  phase: number;
}

const NO_SHADOW = /^(NS__|PBM_Street__|Wire|StringWire|PBM_Neon__|Puddle|PBM_Weather)|GLOW_|BLOB_/;

/** Additive light-spill decals: base opacity per light family (tuned against the screenshots). */
const GLOW_BASE: Record<string, number> = {
  GLOW_Green: 0.3, GLOW_Purple: 0.32, GLOW_Warm: 0.34, GLOW_Orange: 0.34, GLOW_Red: 0.4, GLOW_Cart: 0.32, GLOW_Cool: 0.3,
};

interface Anim {
  node: Object3D;
  base: Vector3;
  baseRot: Euler;
  phase: number;
  axis: 'x' | 'y' | 'z';
  amp: number;
  speed: number;
}

export function EnvironmentModel() {
  const gltf = useGLTF(ENV_URL, DRACO);
  const upgrades = useGame((s) => s.upgrades);
  const graphics = useGame((s) => s.settings.graphics);

  const refs = useMemo(() => {
    const scene = gltf.scene;
    const byName = (n: string) => scene.getObjectByName(n) ?? null;
    const dyn = (n: string): Dyn | null => {
      const node = byName(n);
      return node ? { node, base: node.position.clone(), baseRot: node.rotation.clone(), phase: Math.random() * 6 } : null;
    };
    const emissive: Record<string, { mat: MeshStandardMaterial; base: number }[]> = {};
    const glass: MeshStandardMaterial[] = [];
    const seen = new Set<string>();
    let fanMat: MeshStandardMaterial | null = null;
    let road: MeshStandardMaterial | null = null;
    let walk: MeshStandardMaterial | null = null;
    const glows: Record<string, MeshBasicMaterial> = {};
    const sway: Anim[] = [];
    const spin: Anim[] = [];
    const beat: Anim[] = [];
    scene.traverse((o) => {
      const ud = o.userData as Record<string, unknown>;
      const mk = (axis: unknown, amp: unknown, speed: unknown): Anim => ({
        node: o, base: o.position.clone(), baseRot: o.rotation.clone(), phase: Math.random() * 6,
        axis: (String(axis ?? 'z') as Anim['axis']), amp: Number(amp ?? 0), speed: Number(speed ?? 1),
      });
      if (ud.sway_axis) sway.push(mk(ud.sway_axis, ud.sway_amp, ud.sway_speed));
      if (ud.spin_axis) spin.push(mk(ud.spin_axis, 0, ud.spin_speed));
      if (typeof ud.beat === 'number') beat.push(mk('y', ud.beat, 1));
      const m = o as Mesh;
      if (!m.isMesh) return;
      m.receiveShadow = true;
      m.castShadow = !NO_SHADOW.test(m.name) && !m.name.includes('Tile');
      const srcMat = m.material as MeshStandardMaterial;
      if ((srcMat as unknown as MeshBasicMaterial)?.isMeshBasicMaterial && srcMat.name.startsWith('GLOW_')) {
        // scene is cached by useGLTF: on a remount the decal material has already been swapped
        glows[srcMat.name] = srcMat as unknown as MeshBasicMaterial;
        return;
      }
      if (srcMat?.name?.startsWith('GLOW_')) {
        // light spill: replace with a cheap additive quad driven by the matching light
        const g = (glows[srcMat.name] ??= new MeshBasicMaterial({
          name: srcMat.name, color: srcMat.emissive.clone(), map: radialTexture(), transparent: true, opacity: 0,
          blending: AdditiveBlending, depthWrite: false, toneMapped: false, side: DoubleSide,
        }));
        m.material = g;
        m.renderOrder = 2;
        return;
      }
      const mat = srcMat;
      if (!mat || seen.has(mat.uuid)) return;
      seen.add(mat.uuid);
      const n = mat.name;
      if (n.startsWith('GLASS')) {
        mat.transparent = true;
        mat.opacity = n === 'GLASS_Door' ? 0.16 : 0.35;
        mat.depthWrite = false;
        mat.roughness = 0.05;
        mat.metalness = 0.1;
        mat.envMapIntensity = 1.6;
        glass.push(mat);
      } else if (mat.transparent) {
        mat.depthWrite = false;
      }
      if (n.startsWith('CUTOUT_')) {
        mat.transparent = false;
        mat.alphaTest = 0.5;
        mat.side = DoubleSide;
      }
      if (n.startsWith('BLOB_')) {
        mat.depthWrite = false;
        mat.polygonOffset = true;
        mat.polygonOffsetFactor = -2;
        m.renderOrder = 1;
      }
      if (n === 'FanCream') fanMat = mat;
      if (n === 'Asphalt') road = mat;
      if (n === 'Sidewalk') walk = mat;
      const prefix = n.split('_')[0];
      if (['NEON', 'BULB', 'LAMP', 'LED', 'SCREEN', 'FRIDGE', 'WINDOW', 'DISCO'].includes(prefix)) {
        (emissive[n] ??= []).push({ mat, base: mat.emissiveIntensity || 1 });
        mat.toneMapped = true;
      }
    });
    // seat slots from the Blender empties (more accurate than the defaults)
    for (let i = 0; i < 10; i++) {
      const e = byName(`Seat_${String(i + 1).padStart(2, '0')}`);
      if (e && sim.seats[i]) {
        const p = new Vector3();
        const q = new Quaternion();
        e.getWorldPosition(p);
        e.getWorldQuaternion(q);
        const eu = new Euler().setFromQuaternion(q, 'YXZ');
        sim.seats[i].x = p.x;
        sim.seats[i].z = p.z;
        sim.seats[i].yaw = eu.y;
      }
    }
    const list = (prefix: string) => {
      const out: Dyn[] = [];
      scene.traverse((o) => {
        if (o.name.startsWith(prefix)) out.push({ node: o, base: o.position.clone(), baseRot: o.rotation.clone(), phase: Math.random() * 6 });
      });
      return out;
    };
    return {
      doorL: dyn('Door_Slide_L'),
      doorR: dyn('Door_Slide_R'),
      fanHeads: [dyn('Fan_L_Head'), dyn('Fan_R_Head')],
      fanBlades: [dyn('Fan_L_Blades'), dyn('Fan_R_Blades')],
      woofers: list('Woofer_'),
      tweeters: list('Tweeter_'),
      vinyls: [dyn('Vinyl_L'), dyn('Vinyl_R')],
      disco: dyn('DiscoBall'),
      clockH: dyn('Clock_Hour'),
      clockM: dyn('Clock_Minute'),
      plants: list('PlantLeaves_'),
      trees: list('TreeCanopy_'),
      puddles: list('Puddle_'),
      emissive,
      glass,
      fanMat: fanMat as MeshStandardMaterial | null,
      road: road as MeshStandardMaterial | null,
      walk: walk as MeshStandardMaterial | null,
      glows,
      sway,
      spin,
      beat,
      byName,
    };
  }, [gltf]);

  // upgrade visibility
  useEffect(() => {
    const vis = UpgradeSystem.visibility(upgrades);
    for (const [name, v] of Object.entries(vis)) {
      const n = refs.byName(name);
      if (n) n.visible = v;
    }
    if (refs.fanMat) refs.fanMat.color = new Color(upgrades.includes('fans') ? '#9fd8c0' : '#e6dccb');
  }, [upgrades, refs]);

  // glass tuning by quality
  useEffect(() => {
    refs.glass.forEach((m) => (m.envMapIntensity = graphics === 'low' ? 0.8 : 1.6));
  }, [graphics, refs]);

  const doorPos = useRef(0);
  const flicker = useRef(1);
  const fanSpin = useRef([0, 0]);
  const wake = useRef([0, 0, 0, 0]);

  useFrame((state, dt) => {
    const s = G();
    const t = state.clock.elapsedTime;
    const lv = AudioEngine.getLevels();
    const running = s.phase !== 'playing' || (!s.paused && s.speed > 0);
    const spd = running ? (s.phase === 'playing' ? s.speed : 1) : 0;
    // --- door
    const doorTarget = s.setup.doorOpen;
    doorPos.current += (doorTarget - doorPos.current) * Math.min(1, dt * 3);
    if (refs.doorL) refs.doorL.node.position.x = refs.doorL.base.x - 1.6 * doorPos.current;
    if (refs.doorR) refs.doorR.node.position.x = refs.doorR.base.x + 1.6 * doorPos.current;
    // --- fans
    const fansOn = s.setup.fans && !s.outage;
    refs.fanBlades.forEach((b, i) => {
      if (!b) return;
      const on = fansOn && !(i === 0 && sim.fanBroken);
      const target = on ? (s.upgrades.includes('fans') ? 26 : 19) : 0;
      fanSpin.current[i] += (target - fanSpin.current[i]) * Math.min(1, dt * (on ? 1.2 : 0.5));
      b.node.rotation.z += fanSpin.current[i] * dt * Math.max(spd, on ? 1 : 0);
    });
    refs.fanHeads.forEach((h, i) => {
      if (!h) return;
      if (fansOn && !(i === 0 && sim.fanBroken)) h.node.rotation.y = h.baseRot.y + Math.sin(t * 0.45 + h.phase) * 0.6;
    });
    // --- speakers pump with the bass
    const speakers = s.setup.speakers && !s.outage;
    const bass = speakers ? lv.bass * 0.7 + lv.beat * 0.6 : 0;
    for (const w of refs.woofers) {
      w.node.position.z = w.base.z + bass * 0.022;
      w.node.scale.setScalar(1 + bass * 0.05);
    }
    for (const tw of refs.tweeters) tw.node.scale.setScalar(1 + (speakers ? lv.high * 0.12 : 0));
    // --- vinyl & disco
    refs.vinyls.forEach((v) => v && speakers && (v.node.rotation.y -= 3.49 * dt));
    if (refs.disco) refs.disco.node.rotation.y += dt * (s.setup.disco ? 0.6 + lv.beat * 0.8 : 0.05);
    // --- clock follows game time
    const clockMin = NIGHT_START + s.minute;
    if (refs.clockM) refs.clockM.node.rotation.z = -((clockMin % 60) / 60) * Math.PI * 2;
    if (refs.clockH) refs.clockH.node.rotation.z = -(((clockMin / 60) % 12) / 12) * Math.PI * 2;
    // --- plants & trees sway (more with wind / rain)
    const wind = 0.04 + s.weather.rain * 0.08;
    for (const p of refs.plants) {
      p.node.rotation.x = p.baseRot.x + Math.sin(t * 1.3 + p.phase) * wind;
      p.node.rotation.z = p.baseRot.z + Math.cos(t * 1.1 + p.phase) * wind;
    }
    for (const p of refs.trees) p.node.rotation.z = p.baseRot.z + Math.sin(t * 0.7 + p.phase) * wind * 0.4;
    // --- puddles
    const wet = Math.min(1, s.weather.rain * 1.6);
    for (const p of refs.puddles) {
      p.node.visible = wet > 0.05;
      const sx = (p.node.userData.sx ??= p.node.scale.x) as number;
      const sz = (p.node.userData.sz ??= p.node.scale.z) as number;
      p.node.scale.x = sx * (0.4 + wet * 0.6);
      p.node.scale.z = sz * (0.4 + wet * 0.6);
    }
    // roughness maps carry the detail; the factor makes the whole surface wetter
    // wet asphalt gets darker and glossier; the env map stays low so the streak reflections read on top
    if (refs.road) {
      refs.road.roughness = 1 - wet * 0.22;
      refs.road.metalness = 0;
      refs.road.color.setScalar(1 - wet * 0.55);
      refs.road.envMapIntensity = 1 - wet * 0.7;
    }
    if (refs.walk) {
      refs.walk.roughness = 1 - wet * 0.45;
      refs.walk.color.setScalar(1 - wet * 0.3);
      refs.walk.envMapIntensity = 1 - wet * 0.4;
    }
    // --- small life: laundry, snack strips, bead curtain, bird cage, cat tail, shutters, AC fans
    const gust = 1 + Math.sin(t * 0.31) * 0.35 + s.weather.rain * 0.8;
    for (const a of refs.sway) {
      const v = Math.sin(t * a.speed + a.phase) * a.amp * gust + Math.sin(t * a.speed * 2.3 + a.phase * 1.7) * a.amp * 0.25;
      a.node.rotation[a.axis] = a.baseRot[a.axis] + v;
    }
    const acOn = !s.outage;
    for (const a of refs.spin) if (acOn) a.node.rotation[a.axis] += a.speed * dt;
    // bottles on the shelf rattle with heavy bass
    for (const a of refs.beat) {
      a.node.position.x = a.base.x + (Math.random() - 0.5) * a.amp * bass * 2;
      a.node.position.y = a.base.y + Math.abs(Math.random() - 0.5) * a.amp * bass;
    }
    // --- emissives: neon flicker, outage, mixer LEDs pulse
    if (Math.random() < 0.004) flicker.current = 0.25;
    flicker.current += (1 - flicker.current) * Math.min(1, dt * 6);
    const L = LightingSystem.state;
    // the sign "breathes" with the low end while the music is on
    const pulse = 1 + (speakers ? lv.bass * 0.18 + lv.beat * 0.1 : 0);
    const neonK = s.setup.neon && !s.outage ? L.neon * flicker.current * pulse : 0;
    const interior = s.outage ? 0.02 : L.interior;
    const set = (name: string, k: number) => refs.emissive[name]?.forEach((e) => (e.mat.emissiveIntensity = e.base * k));
    set('NEON_Green', neonK);
    set('NEON_Purple', neonK * (0.85 + 0.15 * Math.sin(t * 2)));
    set('NEON_Yellow', neonK);
    set('NEON_Red', neonK);
    set('BULB_Warm', s.setup.neon && !s.outage ? 1 : 0.0);
    set('BULB_Pendant', interior);
    set('LAMP_Street', L.street);
    set('FRIDGE_Light', s.outage ? 0 : 1);
    set('SCREEN_Laptop', s.outage ? 0 : 0.7 + lv.mid * 0.8);
    set('LED_Mixer', speakers ? 0.3 + lv.rms * 3 + lv.beat * 1.5 : 0.1);
    set('LED_Red', speakers ? lv.beat * 2.5 : 0);
    set('WINDOW_Lit', 0.6 + 0.4 * Math.sin(t * 0.05));
    set('WINDOW_TV', 0.5 + 0.5 * Math.abs(Math.sin(t * 1.7) * Math.sin(t * 0.43)));
    set('BULB_Back', interior);
    set('WINDOW_Home', s.outage ? 0.03 : 0.9 + 0.1 * Math.sin(t * 0.07));
    set('BULB_Altar', s.outage ? 0 : 0.85 + 0.15 * Math.sin(t * 3.1));
    set('BULB_Shop', 1);
    set('LAMP_Tube', Math.random() < 0.003 ? 0.3 : 1);
    // neighbours wake up as the noise rises: each window has its own Heat threshold
    const heat = s.heat;
    for (const [i, th] of [[1, 38], [2, 58], [3, 76]] as const) {
      const k = (wake.current[i] += ((heat >= th ? 1 : 0) - wake.current[i]) * Math.min(1, dt * 1.5));
      set(`WINDOW_Wake${i}`, k);
    }
    // light-spill decals follow their light
    const gl = (name: string, k: number) => {
      const m = refs.glows[name];
      if (m) m.opacity = (GLOW_BASE[name] ?? 0.3) * k;
    };
    const interiorWarm = s.outage ? 0 : interior;
    gl('GLOW_Green', neonK);
    gl('GLOW_Purple', neonK);
    gl('GLOW_Warm', s.outage ? 0 : Math.max(interiorWarm, 0.35));
    gl('GLOW_Orange', L.street);
    gl('GLOW_Red', s.outage ? 0 : 1);
    gl('GLOW_Cart', 1);
    gl('GLOW_Cool', Math.random() < 0.003 ? 0.3 : 1);
  });

  return <primitive object={gltf.scene} />;
}

useGLTF.preload(ENV_URL, DRACO);
