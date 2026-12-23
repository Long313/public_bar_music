import {
  Bone, BufferAttribute, BufferGeometry, Color, Float32BufferAttribute, Matrix4, Mesh, MeshStandardMaterial, Object3D,
  Skeleton, SkinnedMesh, Uint16BufferAttribute, type AnimationClip, type Material,
} from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { clone as skeletonClone } from 'three/examples/jsm/utils/SkeletonUtils.js';
import type { Appearance } from '../types';
import { CHARACTER_MAP, RAIN_COLORS, guestAppearance, rainGear, walkinAppearance } from '../data/characters';
import { EXPRESSION_NODES, PROP_NODES } from '../systems/AnimationSystem';

const VARIANT_PREFIX = ['Hair_', 'Hat_', 'Acc_', 'Prop_', 'Torso_', 'Arm_Up', 'Arm_Low', 'Mouth_', 'Brow_'];
const isVariant = (n: string) => VARIANT_PREFIX.some((p) => n.startsWith(p));
const isDynamicPart = (n: string) => n.startsWith('Mouth_') || n.startsWith('Brow_') || n.startsWith('Prop_');

/** Names of the variant nodes that should be visible for an appearance. */
export function visibleParts(a: Appearance): Set<string> {
  const v = new Set<string>();
  if (a.hair) v.add(a.hair);
  const hood = a.acc?.includes('Acc_RainHood');
  if (a.hat || hood) {
    if (a.hat && !hood) v.add(a.hat);
    // hats hide tall hair volumes
    if (a.hair === 'Hair_Spiky' || a.hair === 'Hair_Messy' || a.hair === 'Hair_Undercut' || a.hair === 'Hair_Bun') {
      v.delete(a.hair);
      v.add('Hair_Short');
    }
  }
  if (a.torso === 'Over') {
    v.add('Torso_Over_Up');
    v.add('Torso_Over_Low');
    v.add('Arm_UpOver_L');
    v.add('Arm_UpOver_R');
  } else {
    v.add('Torso_Tee_Up');
    v.add('Torso_Tee_Low');
    v.add('Arm_Up_L');
    v.add('Arm_Up_R');
  }
  if (a.longSleeves) {
    v.add('Arm_Low_Sleeve_L');
    v.add('Arm_Low_Sleeve_R');
  } else {
    v.add('Arm_Low_Skin_L');
    v.add('Arm_Low_Skin_R');
  }
  for (const acc of a.acc ?? []) v.add(acc);
  return v;
}

function materialColor(matName: string, a: Appearance, fallback: Color): Color {
  const c = a.colors;
  switch (matName) {
    case 'CH_Skin': return new Color(c.skin);
    case 'CH_Shirt': return new Color(c.shirt);
    case 'CH_Pants': return new Color(c.pants);
    case 'CH_Shoes': return new Color(c.shoes);
    case 'CH_Hair': return new Color(c.hair);
    case 'CH_Accent': return new Color(c.acc ?? '#333333');
    case 'CH_Accent2': return new Color(c.acc2 ?? '#d93434');
    case 'CH_Rain': return new Color(c.rain ?? RAIN_COLORS[parseInt(c.shirt.slice(1, 7), 16) % RAIN_COLORS.length]);
    default: return fallback.clone();
  }
}

function boneOf(o: Object3D): Bone | null {
  let p: Object3D | null = o.parent;
  while (p) {
    if ((p as Bone).isBone) return p as Bone;
    p = p.parent;
  }
  return null;
}

const sharedSkinMat = new MeshStandardMaterial({ vertexColors: true, roughness: 0.78, metalness: 0.02 });
// "character pop": a soft fill (faces stay readable under the night lighting) + a warm rim that outlines the chibi
// silhouette against the dark street, like a toy under shop lights
sharedSkinMat.onBeforeCompile = (shader) => {
  shader.fragmentShader = shader.fragmentShader.replace(
    '#include <opaque_fragment>',
    `{
      float pbmNdv = clamp(dot(normalize(normal), geometryViewDir), 0.0, 1.0);
      float pbmRim = pow(1.0 - pbmNdv, 2.5);
      outgoingLight += diffuseColor.rgb * 0.16 + vec3(1.0, 0.82, 0.62) * pbmRim * 0.2;
    }
    #include <opaque_fragment>`,
  );
};
sharedSkinMat.customProgramCacheKey = () => 'pbm-character-pop';
const dynMatCache = new Map<string, Material>();

export interface CharacterTemplate {
  root: Object3D;
  clips: AnimationClip[];
}

const templates = new Map<string, CharacterTemplate>();

/** The Online Lounge bartender (Vy): bun, apron, mint shirt. */
const VY: Appearance = {
  hair: 'Hair_Bun',
  torso: 'Tee',
  acc: ['Acc_ApronUp', 'Acc_ApronLow', 'Acc_ApronPocket'],
  colors: { skin: '#f0c4a0', shirt: '#5fc9a8', pants: '#2b2f38', shoes: '#f2f2f2', hair: '#2a1a10', acc: '#3a2a20', acc2: '#ffc857' },
};

/** The Online Lounge waiter (Tú): white shirt, black apron, carries the drinks to the guests. */
const TU: Appearance = {
  hair: 'Hair_Short',
  torso: 'Shirt',
  acc: ['Acc_ApronUp', 'Acc_ApronLow', 'Acc_ApronPocket', 'Acc_Collar'],
  colors: { skin: '#e0a67e', shirt: '#f2f2f2', pants: '#1d1d1d', shoes: '#1d1d1d', hair: '#141414', acc: '#1b1b1d', acc2: '#d93434' },
};

/** The DJ's friends who dance inside the shop in the Online Lounge. */
const FRIENDS: Appearance[] = [
  { hair: 'Hair_Long', torso: 'Over', longSleeves: true, acc: ['Acc_HeadphonesNeck'],
    colors: { skin: '#f0c4a0', shirt: '#f2a7b8', pants: '#2b3445', shoes: '#f2f2f2', hair: '#3a2416', acc: '#151515', acc2: '#a8ff60' } },
  { hair: 'Hair_Undercut', torso: 'Tee', acc: ['Acc_Glasses'],
    colors: { skin: '#c98b62', shirt: '#ffd36b', pants: '#1d1d1d', shoes: '#d93434', hair: '#111111', acc: '#111111', acc2: '#111111' } },
  { hair: 'Hair_Bun', torso: 'Tee', acc: [],
    colors: { skin: '#e0a67e', shirt: '#915bff', pants: '#c9b99a', shoes: '#f2f2f2', hair: '#2a1a10', acc: '#e7b93b', acc2: '#111111' } },
  { hair: 'Hair_Messy', hat: 'Hat_Cap', torso: 'Over', longSleeves: true, acc: [],
    colors: { skin: '#a8704a', shirt: '#3a8f7a', pants: '#2b2f38', shoes: '#f2f2f2', hair: '#111111', acc: '#d93434', acc2: '#111111' } },
];

export function appearanceFor(key: string): Appearance {
  // "<base>~umb" / "~coat" / "~hood": the same person dressed for the rain
  const tilde = key.indexOf('~');
  if (tilde > 0) return rainGear(appearanceFor(key.slice(0, tilde)), key.slice(tilde + 1), key);
  if (key === 'staff_vy') return VY;
  if (key === 'staff_tu') return TU;
  if (key.startsWith('friend_')) return FRIENDS[Number(key.split('_')[1]) % FRIENDS.length];
  if (key.startsWith('g:')) return guestAppearance(key.slice(2));
  if (key.startsWith('ped_')) return walkinAppearance(Number(key.split('_')[1]) + 61);
  if (key.startsWith('walkin_')) return walkinAppearance(Number(key.split('_')[1]) + 1);
  if (key.startsWith('rider_')) {
    const a = walkinAppearance(Number(key.split('_')[1]) + 31);
    return { ...a, hat: 'Hat_Helmet' };
  }
  return CHARACTER_MAP[key]?.appearance ?? walkinAppearance(1);
}

/**
 * Builds (once per appearance) a template where every always-visible rigid part is merged into a single
 * vertex-coloured SkinnedMesh (rigid 1-bone weights). Expression + prop meshes stay separate for toggling.
 */
export function getTemplate(key: string, source: Object3D, clips: AnimationClip[]): CharacterTemplate {
  const cached = templates.get(key);
  if (cached) return cached;
  const a = appearanceFor(key);
  const root = skeletonClone(source);
  root.updateMatrixWorld(true);
  const visible = visibleParts(a);
  const bones: Bone[] = [];
  root.traverse((o) => {
    if ((o as Bone).isBone) bones.push(o as Bone);
  });
  const boneIndex = new Map(bones.map((b, i) => [b, i]));
  const geos: BufferGeometry[] = [];
  const toRemove: Object3D[] = [];
  const inv = new Matrix4().copy(root.matrixWorld).invert();
  root.traverse((o) => {
    const m = o as Mesh;
    if (!m.isMesh) return;
    const name = m.name;
    const variant = isVariant(name);
    if (isDynamicPart(name)) {
      // keep separate; recolour hair-coloured brows
      const mat = m.material as MeshStandardMaterial;
      const col = materialColor(mat.name, a, mat.color);
      const ck = `${mat.name}_${col.getHexString()}`;
      if (!dynMatCache.has(ck)) dynMatCache.set(ck, new MeshStandardMaterial({ color: col, roughness: 0.6, emissive: mat.emissive, emissiveIntensity: mat.emissiveIntensity }));
      m.material = dynMatCache.get(ck)!;
      m.visible = false;
      m.castShadow = name.startsWith('Prop_');
      return;
    }
    if (variant && !visible.has(name)) {
      toRemove.push(m);
      return;
    }
    const bone = boneOf(m);
    if (!bone) return;
    const g = m.geometry.clone();
    g.applyMatrix4(new Matrix4().multiplyMatrices(inv, m.matrixWorld));
    for (const k of Object.keys(g.attributes)) if (k !== 'position' && k !== 'normal') g.deleteAttribute(k);
    const n = g.attributes.position.count;
    const mat = m.material as MeshStandardMaterial;
    const col = materialColor(mat.name, a, mat.color);
    const em = mat.emissiveIntensity > 0 && mat.emissive.getHex() !== 0 ? 1.6 : 1;
    const colors = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) {
      colors[i * 3] = col.r * em;
      colors[i * 3 + 1] = col.g * em;
      colors[i * 3 + 2] = col.b * em;
    }
    g.setAttribute('color', new Float32BufferAttribute(colors, 3));
    const si = new Uint16Array(n * 4);
    const sw = new Float32Array(n * 4);
    const bi = boneIndex.get(bone) ?? 0;
    for (let i = 0; i < n; i++) {
      si[i * 4] = bi;
      sw[i * 4] = 1;
    }
    g.setAttribute('skinIndex', new Uint16BufferAttribute(si, 4));
    g.setAttribute('skinWeight', new BufferAttribute(sw, 4));
    if (!g.index) {
      const idx = new Uint32Array(n);
      for (let i = 0; i < n; i++) idx[i] = i;
      g.setIndex(new BufferAttribute(idx, 1));
    }
    geos.push(g);
    toRemove.push(m);
  });
  for (const o of toRemove) o.parent?.remove(o);
  const merged = mergeGeometries(geos, false);
  geos.forEach((g) => g.dispose());
  if (merged) {
    merged.computeBoundingSphere();
    const skinned = new SkinnedMesh(merged, sharedSkinMat);
    skinned.name = 'BodyMerged';
    skinned.castShadow = true;
    skinned.frustumCulled = false;
    root.add(skinned);
    root.updateMatrixWorld(true);
    const skeleton = new Skeleton(bones);
    skinned.bind(skeleton, skinned.matrixWorld);
  }
  const t = { root, clips };
  templates.set(key, t);
  return t;
}

export function instantiate(t: CharacterTemplate): Object3D {
  const o = skeletonClone(t.root);
  o.traverse((c) => {
    if ((c as Mesh).isMesh && (c.name.startsWith('Mouth_') || c.name.startsWith('Brow_') || c.name.startsWith('Prop_'))) c.visible = false;
  });
  return o;
}

export function partNodes(o: Object3D) {
  const mouths: Record<string, Object3D> = {};
  const brows: Record<string, Object3D[]> = {};
  const props: Record<string, Object3D> = {};
  o.traverse((c) => {
    if (c.name.startsWith('Mouth_')) mouths[c.name] = c;
    else if (c.name.startsWith('Brow_')) {
      const k = c.name.replace(/-?1$/, '');
      (brows[k] ??= []).push(c);
    } else if (PROP_NODES.includes(c.name)) props[c.name] = c;
  });
  return { mouths, brows, props, exprKeys: EXPRESSION_NODES };
}
