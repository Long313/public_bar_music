import { useLayoutEffect } from 'react';
import { useThree } from '@react-three/fiber';
import type { Material, Object3D, Texture } from 'three';
import { create } from 'zustand';

/** true once every shader of the scene is compiled and textures are on the GPU (the boot screen waits for it) */
export const useWarm = create<{ warm: boolean }>(() => ({ warm: false }));

/**
 * Replaces drei's <Preload all/>: that one compiles every shader synchronously and renders the scene six times with a
 * cube camera, a ~0.5 s main-thread freeze. Here the shaders are compiled in parallel (KHR_parallel_shader_compile)
 * while the render loop is paused, then textures are uploaded, then the loop resumes.
 */
export function WarmUp() {
  const gl = useThree((s) => s.gl);
  const scene = useThree((s) => s.scene);
  const camera = useThree((s) => s.camera);
  const setFrameloop = useThree((s) => s.setFrameloop);
  useLayoutEffect(() => {
    let cancelled = false;
    setFrameloop('never');
    // hidden objects (upgrades, rain, props) are compiled too, so toggling them later doesn't hitch
    const hidden: Object3D[] = [];
    scene.traverse((o) => {
      if (!o.visible) {
        hidden.push(o);
        o.visible = true;
      }
    });
    let pending: Promise<unknown>;
    try {
      pending = gl.compileAsync(scene, camera); // the synchronous part only *starts* the compiles
    } catch {
      pending = Promise.resolve();
    }
    hidden.forEach((o) => (o.visible = false));
    const finish = () => {
      if (cancelled) return;
      const textures = new Set<Texture>();
      scene.traverse((o) => {
        const m = (o as { material?: Material | Material[] }).material;
        for (const mat of Array.isArray(m) ? m : m ? [m] : []) {
          for (const v of Object.values(mat)) if (v && (v as Texture).isTexture) textures.add(v as Texture);
        }
      });
      textures.forEach((t) => gl.initTexture(t));
      setFrameloop('always');
      useWarm.setState({ warm: true });
    };
    pending.then(finish, finish);
    return () => {
      cancelled = true;
      setFrameloop('always');
    };
  }, [gl, scene, camera, setFrameloop]);
  return null;
}
