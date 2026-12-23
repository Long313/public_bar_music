/** Small 2D portrait of a lounge guest (same appearance data as the 3D character) for the join screen. */
import { appearanceFor } from '../characters/CharacterFactory';

const HAIR_LABEL: Record<string, string> = {
  Hair_Short: 'tóc ngắn', Hair_Messy: 'tóc rối', Hair_Long: 'tóc dài', Hair_Bun: 'tóc búi', Hair_Undercut: 'undercut', Hair_Spiky: 'tóc dựng',
};

export function describeLook(look: string) {
  const a = appearanceFor(look);
  const bits = [a.hat === 'Hat_Cap' ? 'mũ lưỡi trai' : HAIR_LABEL[a.hair ?? ''] ?? 'tóc ngắn', a.torso === 'Over' ? 'áo hoodie' : 'áo thun'];
  if (a.acc?.includes('Acc_Glasses')) bits.push('kính');
  if (a.acc?.includes('Acc_HeadphonesNeck')) bits.push('tai nghe');
  if (a.acc?.includes('Acc_Backpack')) bits.push('balo');
  if (a.acc?.includes('Acc_Camera')) bits.push('máy ảnh');
  return bits.join(', ');
}

export function GuestPortrait({ look, className = '' }: { look: string; className?: string }) {
  const a = appearanceFor(look);
  const c = a.colors;
  const hair = a.hair ?? 'Hair_Short';
  const acc = a.acc ?? [];
  return (
    <svg viewBox="0 0 64 80" className={className} role="img" aria-label={`Nhân vật: ${describeLook(look)}`} data-testid="guest-portrait" data-look={look}>
      {/* long hair falls behind the body */}
      {hair === 'Hair_Long' && <path d="M12 30 Q10 56 20 58 L44 58 Q54 56 52 30 Z" fill={c.hair} />}
      {acc.includes('Acc_Backpack') && <rect x="14" y="50" width="36" height="20" rx="6" fill={c.acc ?? '#333'} />}
      {/* body */}
      <rect x="20" y="48" width="24" height="20" rx="9" fill={c.shirt} />
      <rect x="22" y="64" width="9" height="11" rx="4" fill={c.pants} />
      <rect x="33" y="64" width="9" height="11" rx="4" fill={c.pants} />
      <ellipse cx="26" cy="76" rx="6" ry="3" fill={c.shoes} />
      <ellipse cx="38" cy="76" rx="6" ry="3" fill={c.shoes} />
      <circle cx="18" cy="58" r="4" fill={a.longSleeves || a.torso === 'Over' ? c.shirt : c.skin} />
      <circle cx="46" cy="58" r="4" fill={a.longSleeves || a.torso === 'Over' ? c.shirt : c.skin} />
      {acc.includes('Acc_HeadphonesNeck') && <path d="M22 48 Q32 56 42 48" stroke="#151515" strokeWidth="3" fill="none" />}
      {acc.includes('Acc_Camera') && <rect x="27" y="52" width="10" height="7" rx="2" fill="#161616" />}
      {/* head */}
      <circle cx="32" cy="28" r="19" fill={c.skin} />
      {/* hair */}
      {a.hat === 'Hat_Cap' ? (
        <>
          <path d="M13 26 Q14 9 32 9 Q50 9 51 26 Z" fill={c.acc ?? '#d93434'} />
          <rect x="30" y="22" width="26" height="4" rx="2" fill={c.acc ?? '#d93434'} />
        </>
      ) : hair === 'Hair_Spiky' ? (
        <path d="M13 27 L16 12 L22 17 L26 6 L32 14 L38 5 L42 16 L48 11 L51 27 Q42 19 32 21 Q22 19 13 27 Z" fill={c.hair} />
      ) : hair === 'Hair_Bun' ? (
        <>
          <circle cx="32" cy="7" r="7" fill={c.hair} />
          <path d="M13 28 Q12 9 32 9 Q52 9 51 28 Q44 18 32 18 Q20 18 13 28 Z" fill={c.hair} />
        </>
      ) : hair === 'Hair_Undercut' ? (
        <path d="M14 22 Q16 7 34 8 Q50 10 50 22 Q40 15 30 18 Q20 18 14 22 Z" fill={c.hair} />
      ) : hair === 'Hair_Messy' ? (
        <path d="M12 29 Q9 14 20 10 Q26 4 34 8 Q44 4 49 12 Q56 18 52 29 Q46 18 40 21 Q34 15 28 20 Q20 16 12 29 Z" fill={c.hair} />
      ) : (
        <path d="M13 28 Q12 9 32 9 Q52 9 51 28 Q44 17 32 19 Q20 17 13 28 Z" fill={c.hair} />
      )}
      {/* face */}
      <ellipse cx="25" cy="31" rx="2.6" ry="3.4" fill="#2a1a14" />
      <ellipse cx="39" cy="31" rx="2.6" ry="3.4" fill="#2a1a14" />
      <circle cx="26" cy="29.8" r="0.9" fill="#fff" />
      <circle cx="40" cy="29.8" r="0.9" fill="#fff" />
      <ellipse cx="20" cy="37" rx="3" ry="1.5" fill="#ff8f9a" opacity="0.7" />
      <ellipse cx="44" cy="37" rx="3" ry="1.5" fill="#ff8f9a" opacity="0.7" />
      <path d="M29 38 Q32 41 35 38" stroke="#5a2020" strokeWidth="1.4" fill="none" strokeLinecap="round" />
      {acc.includes('Acc_Glasses') && (
        <g stroke="#161616" strokeWidth="1.4" fill="none">
          <circle cx="25" cy="31" r="5" />
          <circle cx="39" cy="31" r="5" />
          <path d="M30 31 L34 31" />
        </g>
      )}
    </svg>
  );
}
