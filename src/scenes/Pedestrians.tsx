/**
 * Passers-by on the outer lane of the sidewalk. In the rain they walk faster under an umbrella or in a hooded
 * poncho (áo mưa) — nobody strolls through a Saigon downpour bare-headed.
 */
import { Suspense, useRef, useState } from 'react';
import { useFrame } from '@react-three/fiber';
import { CharacterModel, type CharacterDriver } from '../characters/CharacterModel';
import { G, useGame } from '../stores/gameStore';
import { sim } from '../gameplay/sim';

interface Walker {
  active: boolean;
  dir: 1 | -1;
  speed: number;
  driver: CharacterDriver;
}
interface Slot {
  key: string;
  n: number;
}

/** debug builds read this to check what the street looks like in the rain */
export const PEDESTRIANS: Walker[] = [];
/** a bounded set of looks: each look (and each poncho variant) is one cached character template on the GPU */
const LOOKS = 8;
const PONCHO_LOOKS = 4;
const RAINY = 0.22;
let spawned = 0;

export function Pedestrians() {
  const graphics = useGame((s) => s.settings.graphics);
  const count = graphics === 'low' ? 2 : 4;
  while (PEDESTRIANS.length < count)
    PEDESTRIANS.push({ active: false, dir: 1, speed: 1, driver: { pos: { x: 0, z: 3.5 }, y: 0.15, yaw: 0, clip: 'Walk', mood: 'neutral' } });
  const [slots, setSlots] = useState<(Slot | null)[]>(() => PEDESTRIANS.map(() => null));
  const timer = useRef(1.5);

  useFrame((_, dt) => {
    const s = G();
    const k = s.phase === 'playing' ? (s.paused ? 0 : s.speed) : 1;
    if (k <= 0) return;
    const rain = s.weather.rain;
    timer.current -= dt * k;
    if (timer.current <= 0) {
      // fewer strollers late at night; a downpour thins them out too
      timer.current = (4 + Math.random() * 6) * (s.minute > 280 ? 1.8 : 1) * (rain > 0.6 ? 1.4 : 1);
      const i = PEDESTRIANS.slice(0, count).findIndex((w) => !w.active);
      if (i >= 0) {
        const w = PEDESTRIANS[i];
        const n = spawned++;
        const wet = rain > RAINY;
        const look = n % LOOKS;
        const hooded = wet && look < PONCHO_LOOKS && Math.random() < 0.6;
        w.active = true;
        w.dir = Math.random() < 0.5 ? 1 : -1;
        w.speed = (wet ? 1.25 : 0.85) + Math.random() * 0.25;
        w.driver.pos = { x: -w.dir * 13, z: 3.35 + Math.random() * 0.5 };
        w.driver.yaw = w.dir > 0 ? Math.PI / 2 : -Math.PI / 2;
        w.driver.clip = wet && !hooded ? 'WalkUmbrella' : 'Walk';
        // umbrella colour comes from the person's own look, so an umbrella needs no extra template
        const key = `ped_${look}${hooded ? '~hood' : ''}`;
        setSlots((old) => old.map((o, j) => (j === i ? { key, n } : o)));
      }
    }
    for (let i = 0; i < count; i++) {
      const w = PEDESTRIANS[i];
      if (!w.active) continue;
      w.driver.pos.x += w.dir * w.speed * dt * k;
      // someone caught by a shower opens the umbrella on the way
      if (w.driver.clip === 'Walk' && rain > RAINY && !slots[i]?.key.includes('~hood')) w.driver.clip = 'WalkUmbrella';
      if (Math.abs(w.driver.pos.x) > 13.5) {
        w.active = false;
        setSlots((old) => old.map((o, j) => (j === i ? null : o)));
      }
    }
    sim.debug.pedestrians = PEDESTRIANS.slice(0, count).flatMap((w, i) => (w.active && slots[i] ? [{ key: slots[i]!.key, clip: w.driver.clip, x: w.driver.pos.x }] : []));
  });

  return (
    <group>
      {slots.slice(0, count).map((sl, i) =>
        sl ? (
          <Suspense key={sl.n} fallback={null}>
            <CharacterModel appearanceKey={sl.key} driver={PEDESTRIANS[i].driver} probe={`ped_${i}`} />
          </Suspense>
        ) : null,
      )}
    </group>
  );
}
