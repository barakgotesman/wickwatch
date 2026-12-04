import type { ReactNode } from 'react';
import type { EnemyKind, SkillId, UpgradeId, WatchmanKind } from '@/types/game';

/** Props shared by every icon. */
export interface IconProps {
  readonly size?: number;
  readonly className?: string;
}

const g = (id: string): string => `url(#wk-${id})`;
const INK = '#120d1f';

/**
 * Shared paints and lighting filters used by every icon (metal, wood, glass, fire, stone...). Render
 * once near the app root; icons reference these by id. Lighting filters give metals a bevelled,
 * specular look and a soft drop shadow lifts each icon off the card.
 */
export function IconDefs() {
  const stops = (items: readonly (readonly [number, string])[]) => items.map(([o, c]) => <stop key={o} offset={o} stopColor={c} />);
  const diag = { x1: 0, y1: 0, x2: 1, y2: 1 } as const;
  const horiz = { x1: 0, y1: 0, x2: 1, y2: 0 } as const;
  return (
    <svg width="0" height="0" style={{ position: 'absolute' }} aria-hidden="true" focusable="false">
      <defs>
        <linearGradient id="wk-gold" {...diag}>{stops([[0, '#fff6c0'], [0.3, '#f7cd55'], [0.62, '#c98a1e'], [1, '#7c4e0e']])}</linearGradient>
        <linearGradient id="wk-steel" {...diag}>{stops([[0, '#fafcff'], [0.3, '#bcc5da'], [0.62, '#6a7490'], [1, '#363e58']])}</linearGradient>
        <linearGradient id="wk-iron" {...diag}>{stops([[0, '#9096ae'], [0.5, '#4d526a'], [1, '#232739']])}</linearGradient>
        <linearGradient id="wk-bronze" {...diag}>{stops([[0, '#ffdca0'], [0.4, '#d68d3e'], [0.8, '#8a4a1a'], [1, '#55290e']])}</linearGradient>
        <linearGradient id="wk-wood" {...horiz}>{stops([[0, '#8a5a30'], [0.28, '#b98048'], [0.62, '#7a4a24'], [1, '#43260f']])}</linearGradient>
        <linearGradient id="wk-flameO">{stops([[0, '#ffeaa6'], [0.45, '#ff9a2f'], [1, '#d42412']])}</linearGradient>
        <linearGradient id="wk-flameI">{stops([[0, '#ffffff'], [0.5, '#fff1ac'], [1, '#ffc23d']])}</linearGradient>
        <linearGradient id="wk-ice" {...diag}>{stops([[0, '#ffffff'], [0.4, '#c8ecff'], [1, '#56a6e2']])}</linearGradient>
        <linearGradient id="wk-parch">{stops([[0, '#fcf1d2'], [1, '#d4b074']])}</linearGradient>
        <linearGradient id="wk-stone" {...horiz}>{stops([[0, '#b3acd2'], [0.5, '#7d769c'], [1, '#463f68']])}</linearGradient>
        <linearGradient id="wk-liquid">{stops([[0, '#b9ffdc'], [1, '#1f9a62']])}</linearGradient>
        <linearGradient id="wk-wax">{stops([[0, '#ffffff'], [1, '#cfc7e2']])}</linearGradient>
        <linearGradient id="wk-streak" x1="0" y1="0" x2="1" y2="1">{stops([[0, '#ff7a2f'], [1, '#fff3b0']])}</linearGradient>
        <radialGradient id="wk-ruby" cx=".38" cy=".32" r=".8">{stops([[0, '#ff9a9a'], [0.55, '#d41f2f'], [1, '#6e0c18']])}</radialGradient>
        <radialGradient id="wk-bone" cx=".4" cy=".32" r=".85">{stops([[0, '#ffffff'], [0.6, '#e9e3d4'], [1, '#a39a84']])}</radialGradient>
        <radialGradient id="wk-moon" cx=".36" cy=".3" r=".85">{stops([[0, '#fffde8'], [1, '#dcb860']])}</radialGradient>
        <radialGradient id="wk-sun" cx=".5" cy=".6" r=".6">{stops([[0, '#fffbe0'], [0.5, '#ffd45a'], [1, '#ff8a1f']])}</radialGradient>
        <radialGradient id="wk-green" cx=".38" cy=".3" r=".8">{stops([[0, '#8affb8'], [0.6, '#22b868'], [1, '#0d6a3a']])}</radialGradient>
        <radialGradient id="wk-glass" cx=".35" cy=".3" r=".85">{stops([[0, '#d6f0ff'], [0.5, '#5a86b8'], [1, '#101c36']])}</radialGradient>
        <radialGradient id="wk-glow" cx=".5" cy=".5" r=".5">{stops([[0, '#ffd27a'], [1, 'rgba(255,170,60,0)']])}</radialGradient>
        <filter id="wk-shadow" x="-25%" y="-20%" width="150%" height="155%">
          <feDropShadow dx="0" dy="1.6" stdDeviation="1.4" floodColor="#000" floodOpacity=".6" />
        </filter>
        <filter id="wk-bevel" x="-8%" y="-8%" width="116%" height="116%">
          <feGaussianBlur in="SourceAlpha" stdDeviation="1.3" result="b" />
          <feSpecularLighting in="b" surfaceScale="4" specularConstant="1" specularExponent="26" lightingColor="#ffffff" result="s">
            <feDistantLight azimuth="235" elevation="46" />
          </feSpecularLighting>
          <feComposite in="s" in2="SourceAlpha" operator="in" result="s2" />
          <feComposite in="SourceGraphic" in2="s2" operator="arithmetic" k1="0" k2="1" k3=".85" k4="0" />
        </filter>
        <filter id="wk-glowf" x="-40%" y="-40%" width="180%" height="180%">
          <feGaussianBlur stdDeviation="2.4" result="blur" />
          <feMerge><feMergeNode in="blur" /><feMergeNode in="SourceGraphic" /></feMerge>
        </filter>
      </defs>
    </svg>
  );
}

/** Icon frame: 64x64 grid with a soft drop shadow. */
function Svg({ size = 28, className, children }: IconProps & { children: ReactNode }) {
  return (
    <svg viewBox="0 0 64 64" width={size} height={size} className={className} aria-hidden="true" focusable="false">
      <g filter="url(#wk-shadow)">{children}</g>
    </svg>
  );
}

/** A glossy white highlight blob. */
const Hi = ({ cx, cy, rx, ry, rot = 0, o = 0.55 }: { cx: number; cy: number; rx: number; ry: number; rot?: number; o?: number }) => (
  <ellipse cx={cx} cy={cy} rx={rx} ry={ry} fill="#fff" opacity={o} transform={`rotate(${rot} ${cx} ${cy})`} />
);

/** Layered realistic flame: dark red outer, orange body, yellow inner, white core. */
function Flame({ x, y, s = 1, glow = true }: { x: number; y: number; s?: number; glow?: boolean }) {
  return (
    <g transform={`translate(${x} ${y}) scale(${s})`} filter={glow ? 'url(#wk-glowf)' : undefined}>
      <path d="M0 -26C5 -17 12 -11 12 0c0 8-5 13-12 13S-12 8-12 0c0-5 3-8 5-12 1 4 3 6 5 7C-3 -12 -2 -19 0 -26z" fill={g('flameO')} />
      <path d="M0 -12C4 -6 8 -2 8 3c0 5-3 8-8 8s-8-3-8-8c0-3 2-5 3-8 1 2 2 3 3 3 0-3 1-6 2-10z" fill={g('flameI')} />
      <path d="M0 0c2 2 3 4 3 6a3 3 0 0 1-6 0c0-2 1-4 3-6z" fill="#fff" />
    </g>
  );
}

// -------------------------------------------------------------------- general

/** Gold coin with milled edge and an embossed flame. */
export function CoinIcon(p: IconProps) {
  return (
    <Svg {...p}>
      <g filter="url(#wk-bevel)">
        <circle cx="32" cy="32" r="28" fill="#6e420c" />
        <circle cx="32" cy="32" r="26.500" fill={g('gold')} />
      </g>
      <circle cx="32" cy="32" r="23.500" fill="none" stroke="#8a5a12" strokeWidth="1.600" strokeDasharray="1.400 2.200" opacity=".8" />
      <circle cx="32" cy="32" r="19.500" fill="#e8b440" stroke="#9a6414" strokeWidth="1.500" />
      <path d="M32 18c4 4 7 8 7 13a7 7 0 0 1-14 0c0-3 1-5 3-8 .5 2 1.500 3 2.500 3.500C30 24 30.500 21 32 18z" fill="#a8680f" />
      <path d="M32 24c2.500 2.500 4 5 4 7.500a4 4 0 0 1-8 0c0-2 1-4 4-7.500z" fill="#ffe08a" />
      <path d="M32 40v6M27 46h10" stroke="#a8680f" strokeWidth="2.800" strokeLinecap="round" />
      <path d="M12 24a22 22 0 0 1 16-14" fill="none" stroke="#fff8d0" strokeWidth="3" strokeLinecap="round" opacity=".75" />
    </Svg>
  );
}

/** Padlock. */
export function LockIcon(p: IconProps) {
  return (
    <Svg {...p}>
      <path d="M20 30V21a12 12 0 0 1 24 0v9" fill="none" stroke={INK} strokeWidth="9" strokeLinecap="round" />
      <path d="M20 30V21a12 12 0 0 1 24 0v9" fill="none" stroke={g('steel')} strokeWidth="6" strokeLinecap="round" filter="url(#wk-bevel)" />
      <g filter="url(#wk-bevel)">
        <rect x="11" y="28" width="42" height="30" rx="7" fill={INK} />
        <rect x="12.500" y="29.500" width="39" height="27" rx="6" fill={g('iron')} />
      </g>
      <rect x="15" y="32" width="34" height="5" rx="2.500" fill="#fff" opacity=".13" />
      <circle cx="32" cy="42" r="5" fill={g('gold')} stroke={INK} strokeWidth="1.400" />
      <path d="M32 42v8" stroke={INK} strokeWidth="3.600" strokeLinecap="round" />
      <circle cx="32" cy="41" r="2.200" fill={INK} />
      {[[17, 53], [47, 53]].map(([x, y]) => <circle key={x} cx={x} cy={y} r="1.500" fill={g('steel')} />)}
    </Svg>
  );
}

/** Glossy green check badge. */
export function CheckIcon(p: IconProps) {
  return (
    <Svg {...p}>
      <circle cx="32" cy="32" r="28" fill="#0b4a2a" />
      <circle cx="32" cy="32" r="26" fill={g('green')} />
      <path d="M18 33l9 9 19-20" fill="none" stroke="#06331b" strokeWidth="9" strokeLinecap="round" strokeLinejoin="round" opacity=".5" transform="translate(0 1.500)" />
      <path d="M18 33l9 9 19-20" fill="none" stroke="#fff" strokeWidth="7" strokeLinecap="round" strokeLinejoin="round" />
      <path d="M12 24a22 20 0 0 1 40 0c-8-5-28-5-40 0z" fill="#fff" opacity=".28" />
    </Svg>
  );
}

/** Rolled parchment with wooden rods, ruled ink lines and a red wax seal. */
export function ScrollIcon(p: IconProps) {
  return (
    <Svg {...p}>
      <rect x="12" y="6" width="40" height="52" rx="3" fill={g('parch')} stroke="#7a5a2a" strokeWidth="1.500" />
      <path d="M12 12h40M12 52h40" stroke="#a88548" strokeWidth="1" opacity=".5" />
      {[19, 25, 31, 37].map((y, i) => <path key={y} d={`M18 ${y}h${i === 3 ? 18 : 28}`} stroke="#5a3d1a" strokeWidth="2" strokeLinecap="round" opacity=".75" />)}
      <g filter="url(#wk-bevel)">
        <rect x="7" y="3" width="50" height="8" rx="4" fill={g('wood')} stroke={INK} strokeWidth="1.200" />
        <rect x="7" y="53" width="50" height="8" rx="4" fill={g('wood')} stroke={INK} strokeWidth="1.200" />
        {[[7, 7], [57, 7], [7, 57], [57, 57]].map(([x, y]) => <circle key={`${x}${y}`} cx={x} cy={y} r="4" fill={g('gold')} stroke={INK} strokeWidth="1" />)}
      </g>
      <circle cx="40" cy="45" r="7.500" fill={g('ruby')} stroke="#4a0710" strokeWidth="1.200" />
      <path d="M36.500 45l2.600 2.600 4.600-5" fill="none" stroke="#ffd6d6" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
      <Hi cx={37} cy={41.500} rx={2.600} ry={1.400} rot={-30} o={0.6} />
    </Svg>
  );
}

/** Speaker with golden waves; crossed out when muted. */
export function SoundIcon({ muted, ...p }: IconProps & { muted?: boolean }) {
  return (
    <Svg {...p}>
      <g filter="url(#wk-bevel)">
        <path d="M8 24h12l16-13v42L20 40H8z" fill={INK} />
        <path d="M10 26h11l13-10.500v33L21 38H10z" fill={g('steel')} />
      </g>
      <path d="M10 26h11l-1 12H10z" fill="#4a526c" opacity=".6" />
      {muted ? (
        <path d="M44 24l14 16M58 24L44 40" stroke="#ff5a5a" strokeWidth="5" strokeLinecap="round" filter="url(#wk-glowf)" />
      ) : (
        <g fill="none" stroke="#ffd45a" strokeLinecap="round" filter="url(#wk-glowf)">
          <path d="M43 24a11 11 0 0 1 0 16" strokeWidth="4" />
          <path d="M50 17a21 21 0 0 1 0 30" strokeWidth="4" />
        </g>
      )}
    </Svg>
  );
}

/** Crescent moon with craters. */
export function MoonIcon(p: IconProps) {
  return (
    <Svg {...p}>
      <circle cx="30" cy="32" r="30" fill="url(#wk-glow)" opacity=".35" />
      <path d="M43 6a26 26 0 1 0 14 46A22 22 0 0 1 43 6z" fill={g('moon')} stroke="#6a5420" strokeWidth="1.400" />
      {[[20, 30, 3.400], [28, 44, 2.400], [24, 20, 2]].map(([x, y, r]) => <circle key={`${x}${y}`} cx={x} cy={y} r={r} fill="#b8903a" opacity=".55" />)}
      <Hi cx={20} cy={22} rx={6} ry={3} rot={-45} o={0.5} />
    </Svg>
  );
}

/** Bone skull with glowing eyes. */
export function SkullIcon(p: IconProps) {
  return (
    <Svg {...p}>
      <path d="M32 6C18 6 9 15 9 27c0 7 3 11 8 14v10c0 2 1 4 4 4h22c3 0 4-2 4-4V41c5-3 8-7 8-14C55 15 46 6 32 6z" fill={g('bone')} stroke={INK} strokeWidth="2" strokeLinejoin="round" />
      <path d="M17 41c-5-3-8-7-8-14C9 15 18 6 32 6" fill="none" stroke="#fff" strokeWidth="2" opacity=".5" />
      <path d="M46 14c6 6 8 16 3 25-2 3-4 4-6 5v8" fill="none" stroke="#7a705a" strokeWidth="2" opacity=".5" />
      {[21, 43].map((x) => (
        <g key={x}>
          <ellipse cx={x} cy="28" rx="7.500" ry="8.500" fill={INK} />
          <circle cx={x} cy="29" r="3.200" fill="#ff4a3a" filter="url(#wk-glowf)" />
        </g>
      ))}
      <path d="M32 35l-4 8h8z" fill={INK} />
      <path d="M22 51v-6M28 52v-7M34 52v-7M40 51v-6" stroke={INK} strokeWidth="1.800" />
    </Svg>
  );
}

/** Stone tower with a glowing lantern window. */
export function TowerIcon(p: IconProps) {
  return (
    <Svg {...p}>
      <path d="M17 58V24h-4V8h8v5h6V8h10v5h6V8h8v16h-4v34z" fill={g('stone')} stroke={INK} strokeWidth="2" strokeLinejoin="round" />
      <g stroke={INK} strokeWidth="1" opacity=".4">
        <path d="M17 32h30M17 40h30M17 48h30M26 24v8M38 32v8M26 40v8M38 48v10" />
      </g>
      <path d="M17 24h8v34h-8z" fill="#fff" opacity=".12" />
      <path d="M26 58V47a6 6 0 0 1 12 0v11z" fill={INK} />
      <circle cx="32" cy="22" r="9" fill="url(#wk-glow)" />
      <Flame x={32} y={26} s={0.5} />
    </Svg>
  );
}

// --------------------------------------------------------------------- skills

/** Three comet flares. */
function FlareRain(p: IconProps) {
  const flares = [{ x: 18, y: 22, s: 1 }, { x: 38, y: 34, s: 1.200 }, { x: 52, y: 18, s: 0.850 }] as const;
  return (
    <Svg {...p}>
      {flares.map(({ x, y, s }) => (
        <g key={x} transform={`translate(${x} ${y}) scale(${s})`}>
          <path d="M-14 -16 0 0" stroke={g('streak')} strokeWidth="7" strokeLinecap="round" opacity=".75" />
          <path d="M-9 -20 -1 -4" stroke="#ff7a2f" strokeWidth="3" strokeLinecap="round" opacity=".6" />
          <g filter="url(#wk-glowf)">
            <circle r="7.500" fill={g('flameO')} />
            <circle r="4.600" fill={g('flameI')} />
            <circle r="2" fill="#fff" />
          </g>
        </g>
      ))}
      <path d="M6 56h52" stroke="#ff9a3d" strokeWidth="2.400" strokeLinecap="round" opacity=".5" />
    </Svg>
  );
}

/** Lightning bolt with golden metal edge and speed arcs. */
function SecondWind(p: IconProps) {
  return (
    <Svg {...p}>
      <g stroke="#ffe08a" strokeWidth="3.600" strokeLinecap="round" fill="none" opacity=".75">
        <path d="M5 22c6-1 10-1 14 2M3 33c5 0 8 0 12 2M7 44c5 0 8 0 11 2" />
      </g>
      <g filter="url(#wk-glowf)">
        <path d="M38 3L16 35h14l-6 26 26-34H34l8-24z" fill={INK} />
        <path d="M37 7L20 33h13l-4 19 20-24H35l7-21z" fill={g('gold')} />
      </g>
      <path d="M37 7L24 28l7 0 3-10z" fill="#fffbe0" opacity=".7" />
    </Svg>
  );
}

/** Crystalline snowflake. */
function Stillfrost(p: IconProps) {
  const arm = (
    <g>
      <path d="M32 32V6" stroke={INK} strokeWidth="7" strokeLinecap="round" />
      <path d="M32 32V6" stroke={g('ice')} strokeWidth="4.200" strokeLinecap="round" />
      <path d="M32 15l-7-6M32 15l7-6M32 24l-6-5M32 24l6-5" stroke={INK} strokeWidth="5.200" strokeLinecap="round" />
      <path d="M32 15l-7-6M32 15l7-6M32 24l-6-5M32 24l6-5" stroke={g('ice')} strokeWidth="2.800" strokeLinecap="round" />
    </g>
  );
  return (
    <Svg {...p}>
      <circle cx="32" cy="32" r="27" fill="url(#wk-glow)" opacity=".2" />
      <g filter="url(#wk-glowf)">
        {[0, 60, 120, 180, 240, 300].map((a) => <g key={a} transform={`rotate(${a} 32 32)`}>{arm}</g>)}
        <circle cx="32" cy="32" r="6" fill={INK} />
        <circle cx="32" cy="32" r="4.200" fill={g('ice')} />
      </g>
      <Hi cx={31} cy={30.500} rx={1.800} ry={1.200} o={0.9} />
    </Svg>
  );
}

/** Wooden barrel with iron hoops and a sparking fuse. */
function PowderKeg(p: IconProps) {
  return (
    <Svg {...p}>
      <path d="M32 14c-1-6 4-7 6-11" fill="none" stroke="#6a5a3a" strokeWidth="3" strokeLinecap="round" />
      <path d="M32 14c-1-6 4-7 6-11" fill="none" stroke="#d8c9a0" strokeWidth="1.400" strokeLinecap="round" strokeDasharray="2 2" />
      <path d="M12 20c-4 8-4 24 0 32 11 6 29 6 40 0 4-8 4-24 0-32-11-5-29-5-40 0z" fill={INK} />
      <path d="M14 21c-3 8-3 22 0 30 10 5 26 5 36 0 3-8 3-22 0-30-10-4-26-4-36 0z" fill={g('wood')} />
      {[22, 30, 38, 46].map((x) => <path key={x} d={`M${x} 17c-2 10-2 24 0 36`} stroke="#2e1708" strokeWidth="1" opacity=".5" fill="none" />)}
      <g filter="url(#wk-bevel)" fill="none" stroke="#3d4258" strokeWidth="4">
        <path d="M13 28c12 4 26 4 38 0M13 44c12 4 26 4 38 0" stroke={g('iron')} />
      </g>
      <path d="M13 28c12 4 26 4 38 0M13 44c12 4 26 4 38 0" fill="none" stroke="#9aa0ba" strokeWidth=".8" opacity=".6" transform="translate(0 -1.500)" />
      <ellipse cx="32" cy="17" rx="11" ry="3.400" fill="#2b170a" />
      <g filter="url(#wk-glowf)" transform="translate(38 4)">
        <path d="M0-7 2-2 7-1 3 2 4 7 0 4-4 7-3 2-7-1-2-2z" fill="#ffd34d" />
        <circle r="2" fill="#fff" />
      </g>
      <Hi cx={20} cy={34} rx={2.400} ry={9} rot={5} o={0.28} />
    </Svg>
  );
}

/** Brick wall wreathed in flames. */
function EmberWall(p: IconProps) {
  return (
    <Svg {...p}>
      <Flame x={14} y={34} s={0.62} />
      <Flame x={50} y={34} s={0.62} />
      <Flame x={32} y={30} s={0.95} />
      <rect x="4" y="38" width="56" height="22" rx="2" fill={INK} />
      <rect x="5.500" y="39.500" width="53" height="19" rx="1.500" fill={g('stone')} />
      <g stroke={INK} strokeWidth="1.200" opacity=".55">
        <path d="M5 46h54M5 53h54M17 39v7M31 39v7M45 39v7M10 46v7M24 46v7M38 46v7M52 46v7M17 53v6M31 53v6M45 53v6" />
      </g>
      <path d="M5.500 41h53" stroke="#ff9a3d" strokeWidth="2" opacity=".6" />
      <Hi cx={14} cy={42.500} rx={8} ry={1.200} o={0.3} />
    </Svg>
  );
}

/** Sun rising over hills with radiating beams. */
function Dawnbreak(p: IconProps) {
  return (
    <Svg {...p}>
      <circle cx="32" cy="42" r="26" fill="url(#wk-glow)" opacity=".5" />
      <g fill="#ffd45a" opacity=".85" filter="url(#wk-glowf)">
        {[-70, -45, -22, 0, 22, 45, 70].map((a) => (
          <path key={a} d="M32 42 30 12h4z" transform={`rotate(${a} 32 42)`} opacity={a === 0 ? 1 : 0.8} />
        ))}
      </g>
      <path d="M12 44a20 20 0 0 1 40 0z" fill={g('sun')} stroke="#a85a10" strokeWidth="1.600" filter="url(#wk-glowf)" />
      <Hi cx={25} cy={34} rx={6} ry={2.600} rot={-35} o={0.6} />
      <path d="M0 46c10-6 20-6 32-1 12-5 22-5 32 1v18H0z" fill="#2a1f45" stroke={INK} strokeWidth="1.600" />
      <path d="M4 56c8-3 16-3 24 0M36 56c8-3 16-3 24 0" stroke="#ffb84d" strokeWidth="1.600" strokeLinecap="round" opacity=".5" fill="none" />
    </Svg>
  );
}

/** Icon for a skill. */
export function SkillIcon({ id, ...p }: IconProps & { id: SkillId }) {
  switch (id) {
    case 'flareRain': return <FlareRain {...p} />;
    case 'secondWind': return <SecondWind {...p} />;
    case 'stillfrost': return <Stillfrost {...p} />;
    case 'powderKeg': return <PowderKeg {...p} />;
    case 'emberWall': return <EmberWall {...p} />;
    case 'dawnbreak': return <Dawnbreak {...p} />;
  }
}

/** Accent colour for each skill (used for glows and cooldown rings). */
export const SKILL_COLOR: Readonly<Record<SkillId, string>> = {
  flareRain: '#ff9a3d', secondWind: '#ffd34d', stillfrost: '#8fd0ff', powderKeg: '#ff7a5c', emberWall: '#ff6a2a', dawnbreak: '#ffe58a',
};

// ------------------------------------------------------------------- upgrades

/** Flame upgrade. */
function FlameUp(p: IconProps) {
  return (
    <Svg {...p}>
      <circle cx="32" cy="38" r="26" fill="url(#wk-glow)" opacity=".5" />
      <Flame x={32} y={36} s={1.250} />
    </Svg>
  );
}

/** Brass pocket chronometer: Tempo. */
function TempoUp(p: IconProps) {
  const ticks = Array.from({ length: 12 }, (_, i) => i);
  return (
    <Svg {...p}>
      <g filter="url(#wk-bevel)">
        <rect x="27" y="2" width="10" height="8" rx="2" fill={g('gold')} stroke={INK} strokeWidth="1.400" />
        <rect x="29" y="8" width="6" height="6" fill={g('gold')} />
        <circle cx="32" cy="36" r="26" fill={INK} />
        <circle cx="32" cy="36" r="24.500" fill={g('gold')} />
      </g>
      <circle cx="32" cy="36" r="20" fill="#f6f1e2" stroke="#7a4e0e" strokeWidth="1.600" />
      <circle cx="32" cy="36" r="20" fill="none" stroke="#c9b98a" strokeWidth="3" opacity=".4" />
      {ticks.map((i) => (
        <path key={i} d="M32 18v3.600" stroke={INK} strokeWidth={i % 3 === 0 ? 2.200 : 1.100} strokeLinecap="round" transform={`rotate(${i * 30} 32 36)`} />
      ))}
      <path d="M32 36V24" stroke={INK} strokeWidth="3" strokeLinecap="round" />
      <path d="M32 36l9 5" stroke="#c42a1a" strokeWidth="2.200" strokeLinecap="round" />
      <circle cx="32" cy="36" r="2.800" fill={g('gold')} stroke={INK} strokeWidth="1" />
      <path d="M16 30a17 17 0 0 1 20-11 18 18 0 0 0-16 14z" fill="#fff" opacity=".45" />
    </Svg>
  );
}

/** Steel heater shield embossed with a tower: Ironwork. */
function IronworkUp(p: IconProps) {
  return (
    <Svg {...p}>
      <g filter="url(#wk-bevel)">
        <path d="M32 3 56 11v20c0 15-10 25-24 31C18 56 8 46 8 31V11z" fill={INK} />
        <path d="M32 6 53 13v18c0 13-9 22-21 27C20 53 11 44 11 31V13z" fill={g('steel')} />
      </g>
      <path d="M32 12 47 17v14c0 9-6 16-15 20-9-4-15-11-15-20V17z" fill={g('iron')} stroke={INK} strokeWidth="1.400" />
      <path d="M32 12v39" stroke="#fff" strokeWidth="1.200" opacity=".18" />
      <g fill={g('gold')} stroke={INK} strokeWidth="1">
        <path d="M24 42V28h-2v-5h4v2h3v-2h4v2h3v-2h4v5h-2v14z" />
      </g>
      <path d="M29 42v-5a3 3 0 0 1 6 0v5z" fill={INK} />
      {[[15, 18], [49, 18], [32, 9]].map(([x, y]) => <circle key={`${x}${y}`} cx={x} cy={y} r="1.800" fill={g('gold')} stroke={INK} strokeWidth=".8" />)}
    </Svg>
  );
}

/** Icon for an upgrade. */
export function UpgradeIcon({ id, ...p }: IconProps & { id: UpgradeId }) {
  switch (id) {
    case 'flame': return <FlameUp {...p} />;
    case 'tempo': return <TempoUp {...p} />;
    case 'ironwork': return <IronworkUp {...p} />;
  }
}

// ------------------------------------------------------------------- watchmen

/** Iron street lantern with a lit flame: Lamplighter. */
function LanternUnit(p: IconProps) {
  return (
    <Svg {...p}>
      <circle cx="32" cy="36" r="28" fill="url(#wk-glow)" opacity=".45" />
      <path d="M23 14c0-12 18-12 18 0" fill="none" stroke={INK} strokeWidth="5.500" strokeLinecap="round" />
      <path d="M23 14c0-12 18-12 18 0" fill="none" stroke={g('iron')} strokeWidth="3" strokeLinecap="round" />
      <g filter="url(#wk-bevel)">
        <path d="M18 18h28l5 8H13z" fill={INK} />
        <path d="M20 19.500h24l3.500 5.500H16.500z" fill={g('iron')} />
        <rect x="13" y="50" width="38" height="8" rx="2.500" fill={INK} />
        <rect x="14.500" y="51.500" width="35" height="5" rx="1.500" fill={g('iron')} />
      </g>
      <path d="M15 26h34l-3 24H18z" fill={INK} />
      <path d="M17.500 27.500h29L44 48.500H20z" fill="#ffcf6a" opacity=".92" />
      <path d="M17.500 27.500h29L44 48.500H20z" fill="url(#wk-glow)" />
      <Flame x={32} y={46} s={0.68} glow={false} />
      <g stroke={INK} strokeWidth="2.200">
        <path d="M32 26v24M24.500 26.500 25.500 49.500M39.500 26.500 38.500 49.500" />
      </g>
      <path d="M20 29l2 18" stroke="#fff" strokeWidth="2" opacity=".35" strokeLinecap="round" />
    </Svg>
  );
}

/** Bronze handbell: Bellringer. */
function BellUnit(p: IconProps) {
  return (
    <Svg {...p}>
      <path d="M24 10c0-8 16-8 16 0" fill="none" stroke={INK} strokeWidth="5" strokeLinecap="round" />
      <path d="M24 10c0-8 16-8 16 0" fill="none" stroke={g('iron')} strokeWidth="2.800" strokeLinecap="round" />
      <g filter="url(#wk-bevel)">
        <path d="M32 10c-11 0-16 9-16 21 0 9-4 13-8 17h48c-4-4-8-8-8-17 0-12-5-21-16-21z" fill={INK} />
        <path d="M32 12.500c-9.500 0-14 8-14 18.500 0 9-3.500 13.500-7 17h42c-3.500-3.500-7-8-7-17 0-10.500-4.500-18.500-14-18.500z" fill={g('bronze')} />
      </g>
      <path d="M12 46h40" stroke="#ffdca0" strokeWidth="2.600" strokeLinecap="round" opacity=".7" />
      <path d="M22 18c-3 5-4 12-4 18" stroke="#fff" strokeWidth="3.200" strokeLinecap="round" opacity=".45" fill="none" />
      <path d="M16 36c10 3 22 3 32 0" stroke="#55290e" strokeWidth="1.400" opacity=".5" fill="none" />
      <circle cx="32" cy="54" r="5" fill={g('iron')} stroke={INK} strokeWidth="1.600" />
      <Hi cx={30.500} cy={52.500} rx={1.600} ry={1} o={0.7} />
    </Svg>
  );
}

/** Rifle scope with glowing reticle: Moth Hunter. */
function ScopeUnit(p: IconProps) {
  return (
    <Svg {...p}>
      <g filter="url(#wk-bevel)">
        <circle cx="32" cy="32" r="29" fill={INK} />
        <circle cx="32" cy="32" r="27" fill={g('steel')} />
        <circle cx="32" cy="32" r="22" fill={INK} />
      </g>
      <circle cx="32" cy="32" r="20.500" fill={g('glass')} />
      <circle cx="32" cy="32" r="14" fill="none" stroke="#9fd8ff" strokeWidth="1.400" opacity=".7" />
      <g stroke="#cfeaff" strokeWidth="2" strokeLinecap="round" filter="url(#wk-glowf)">
        <path d="M32 8v14M32 42v14M8 32h14M42 32h14" />
      </g>
      <circle cx="32" cy="32" r="2.600" fill="#ff4a3a" filter="url(#wk-glowf)" />
      {Array.from({ length: 8 }, (_, i) => <circle key={i} cx={32 + 24.500 * Math.cos((i * Math.PI) / 4)} cy={32 + 24.500 * Math.sin((i * Math.PI) / 4)} r="1.400" fill={g('iron')} />)}
      <path d="M14 22a21 21 0 0 1 17-12" fill="none" stroke="#fff" strokeWidth="4" strokeLinecap="round" opacity=".5" />
    </Svg>
  );
}

/** Alchemist's flask of green oil: Tinker. */
function FlaskUnit(p: IconProps) {
  return (
    <Svg {...p}>
      <path d="M25 10h14v16L56 50a8 8 0 0 1-7 12H15a8 8 0 0 1-7-12l17-24z" fill={INK} />
      <path d="M27.500 12h9v15l16.500 23.500a5.500 5.500 0 0 1-4.500 9H15.500A5.500 5.500 0 0 1 11 50.500L27.500 27z" fill="#d8f0ff" opacity=".35" />
      <path d="M17 44h30l7 8c2 3 .5 7-3.500 7h-37c-4 0-5.500-4-3.500-7z" fill={g('liquid')} />
      <path d="M17 44h30" stroke="#d8ffe8" strokeWidth="1.600" opacity=".8" />
      {[[24, 52, 2.400], [36, 50, 1.800], [30, 56, 1.400], [43, 55, 2]].map(([x, y, r]) => <circle key={`${x}${y}`} cx={x} cy={y} r={r} fill="#fff" opacity=".7" />)}
      <g filter="url(#wk-bevel)">
        <rect x="24" y="3" width="16" height="9" rx="2.500" fill={INK} />
        <rect x="25.500" y="4.500" width="13" height="6" rx="1.600" fill={g('wood')} />
      </g>
      <path d="M28 14v12L16 44" stroke="#fff" strokeWidth="3" strokeLinecap="round" opacity=".55" fill="none" />
    </Svg>
  );
}

/** Wax candle in a brass holder: Chandler. */
function CandleUnit(p: IconProps) {
  return (
    <Svg {...p}>
      <circle cx="32" cy="16" r="20" fill="url(#wk-glow)" opacity=".55" />
      <Flame x={32} y={19} s={0.58} />
      <path d="M32 21v6" stroke={INK} strokeWidth="2.400" strokeLinecap="round" />
      <path d="M21 27h22v26a3 3 0 0 1-3 3H24a3 3 0 0 1-3-3z" fill={INK} />
      <path d="M22.500 28.500h19V53a1.500 1.500 0 0 1-1.500 1.500H24A1.500 1.500 0 0 1 22.500 53z" fill={g('wax')} />
      <path d="M22.500 28.500h5V54h-3a1.500 1.500 0 0 1-2-1.500z" fill="#fff" opacity=".5" />
      <path d="M36 28.500h5.500V54H38z" fill="#9d93b8" opacity=".4" />
      <path d="M22.500 33c3 5 5 5 7 0 2 6 5 6 6 1 1 4 3 4 6 1V29h-19z" fill="#fff" />
      <path d="M22.500 33c3 5 5 5 7 0 2 6 5 6 6 1 1 4 3 4 6 1" fill="none" stroke="#cfc7e2" strokeWidth="1" />
      <g filter="url(#wk-bevel)">
        <ellipse cx="32" cy="56" rx="19" ry="4.500" fill={INK} />
        <ellipse cx="32" cy="55" rx="17.500" ry="3.400" fill={g('gold')} />
        <path d="M14 55c0 5 6 8 18 8s18-3 18-8" fill={g('gold')} stroke={INK} strokeWidth="1.400" />
      </g>
    </Svg>
  );
}

/** Icon for a watchman. */
export function WatchmanIcon({ kind, ...p }: IconProps & { kind: WatchmanKind }) {
  switch (kind) {
    case 'lamplighter': return <LanternUnit {...p} />;
    case 'bellringer': return <BellUnit {...p} />;
    case 'mothHunter': return <ScopeUnit {...p} />;
    case 'tinker': return <FlaskUnit {...p} />;
    case 'chandler': return <CandleUnit {...p} />;
  }
}

// --------------------------------------------------------------------- Hollow

/** Glowing eye with a dark socket. */
function Eye({ x, y, r = 4, color }: { x: number; y: number; r?: number; color: string }) {
  return (
    <g>
      <ellipse cx={x} cy={y} rx={r * 1.300} ry={r * 1.100} fill={INK} />
      <circle cx={x} cy={y} r={r * 0.75} fill={color} filter="url(#wk-glowf)" />
      <circle cx={x - r * 0.2} cy={y - r * 0.2} r={r * 0.25} fill="#fff" />
    </g>
  );
}

/** Portrait of each Hollow kind (used by tasks): dark bodies, glowing eyes. */
export function EnemyIcon({ kind, ...p }: IconProps & { kind: EnemyKind }) {
  const face = (() => {
    switch (kind) {
      case 'shambler':
        return (
          <>
            <path d="M32 6c-14 0-22 10-22 23 0 7 3 11 6 14l2 15h28l2-15c3-3 6-7 6-14C54 16 46 6 32 6z" fill="#5a4a96" stroke={INK} strokeWidth="2" strokeLinejoin="round" />
            <path d="M14 20c4-10 18-14 28-8-12-1-20 4-24 14z" fill="#8a7acc" opacity=".55" />
            <Eye x={23} y={26} r={4.500} color="#ffd27a" />
            <Eye x={41} y={26} r={4.500} color="#ffd27a" />
            <path d="M18 42c4 4 24 4 28 0v5c-4 4-24 4-28 0z" fill={INK} />
            <path d="M22 43v5M27 44v5M32 44.500v5M37 44v5M42 43v5" stroke="#e8e2d4" strokeWidth="2.200" />
          </>
        );
      case 'skitter':
        return (
          <>
            <g stroke={INK} strokeWidth="5" strokeLinecap="round" fill="none">
              <path d="M16 26 5 18M14 34 3 36M17 42 8 54M48 26l11-8M50 34l11 2M47 42l9 12" />
            </g>
            <g stroke="#6a3480" strokeWidth="2.400" strokeLinecap="round" fill="none">
              <path d="M16 26 5 18M14 34 3 36M17 42 8 54M48 26l11-8M50 34l11 2M47 42l9 12" />
            </g>
            <ellipse cx="32" cy="36" rx="19" ry="17" fill="#8a3fa8" stroke={INK} strokeWidth="2" />
            <path d="M18 28c4-9 22-11 28-1-9-4-20-3-28 1z" fill="#d49ae8" opacity=".5" />
            <Eye x={25} y={32} r={3.200} color="#ff6a9a" />
            <Eye x={39} y={32} r={3.200} color="#ff6a9a" />
            <Eye x={32} y={26} r={2} color="#ff6a9a" />
            <path d="M25 44l3 4 4-3 4 3 3-4" stroke={INK} strokeWidth="2" fill="none" strokeLinejoin="round" />
          </>
        );
      case 'bulwark':
        return (
          <>
            <path d="M32 4c-14 0-24 8-24 20v26c0 4 3 8 8 8h32c5 0 8-4 8-8V24C56 12 46 4 32 4z" fill={INK} />
            <path d="M32 7c-12 0-21 7-21 17v26c0 3 2 5 5 5h32c3 0 5-2 5-5V24c0-10-9-17-21-17z" fill={g('steel')} />
            <path d="M11 24c0-10 9-17 21-17-8 4-13 11-13 20z" fill="#fff" opacity=".35" />
            <path d="M32 7v50" stroke="#2c3248" strokeWidth="2.600" />
            <rect x="14" y="26" width="36" height="8" rx="2" fill={INK} />
            <Eye x={24} y={30} r={2.600} color="#9ad8ff" />
            <Eye x={40} y={30} r={2.600} color="#9ad8ff" />
            {[[16, 14], [48, 14], [16, 48], [48, 48]].map(([x, y]) => <circle key={`${x}${y}`} cx={x} cy={y} r="2" fill={g('gold')} stroke={INK} strokeWidth=".8" />)}
            <path d="M20 42h24M22 48h20" stroke="#2c3248" strokeWidth="2" strokeLinecap="round" />
          </>
        );
      case 'gloamMoth':
        return (
          <>
            <path d="M32 30C20 6 3 10 4 28c1 14 14 22 28 14z" fill="#6a68c4" stroke={INK} strokeWidth="2" strokeLinejoin="round" />
            <path d="M32 30C44 6 61 10 60 28c-1 14-14 22-28 14z" fill="#6a68c4" stroke={INK} strokeWidth="2" strokeLinejoin="round" />
            <path d="M32 40C22 38 12 46 14 58c10 2 18-6 18-14z M32 40c10-2 20 6 18 18-10 2-18-6-18-14z" fill="#4a48a0" stroke={INK} strokeWidth="2" strokeLinejoin="round" />
            {([[16, 24], [48, 24]] as const).map(([x, y]) => (
              <g key={x}><circle cx={x} cy={y} r="6.500" fill="#dfe0ff" stroke={INK} strokeWidth="1.400" /><circle cx={x} cy={y} r="3.200" fill={INK} /><circle cx={x - 1} cy={y - 1} r="1" fill="#fff" /></g>
            ))}
            <ellipse cx="32" cy="34" rx="6" ry="13" fill="#2a2060" stroke={INK} strokeWidth="2" />
            <path d="M28 18c-4-6-8-8-10-7M36 18c4-6 8-8 10-7" stroke={INK} strokeWidth="2.400" strokeLinecap="round" fill="none" />
            <Eye x={29.500} y={26} r={2} color="#fff" />
            <Eye x={34.500} y={26} r={2} color="#fff" />
          </>
        );
      case 'snuffer':
        return (
          <>
            <path d="M32 4 12 34v24h40V34z" fill="#8a8aa6" stroke={INK} strokeWidth="2" strokeLinejoin="round" />
            <path d="M32 4 12 34l8 3 12-26z" fill="#c8c8e0" opacity=".5" />
            <path d="M20 40c0-8 6-13 12-13s12 5 12 13v10H20z" fill={INK} />
            <Eye x={27} y={40} r={3} color="#ffffff" />
            <Eye x={37} y={40} r={3} color="#ffffff" />
            <path d="M32 4c-6-2-3-5 0-7" stroke="#cfcfe0" strokeWidth="2" fill="none" strokeLinecap="round" opacity=".7" />
            <path d="M44 36c8 0 10 6 6 10" stroke="#cfcfe0" strokeWidth="2" fill="none" strokeLinecap="round" opacity=".6" />
          </>
        );
      case 'mourner':
        return (
          <>
            <path d="M32 4C20 4 12 14 12 28v30h40V28C52 14 44 4 32 4z" fill="#2c6a76" stroke={INK} strokeWidth="2" strokeLinejoin="round" />
            <path d="M12 28C12 14 20 4 32 4c-10 4-14 14-14 28z" fill="#8fe0e8" opacity=".35" />
            <path d="M20 22c0-7 5-11 12-11s12 4 12 11v14c0 7-5 12-12 12s-12-5-12-12z" fill={INK} />
            <Eye x={27} y={30} r={3.200} color="#8ffff0" />
            <Eye x={37} y={30} r={3.200} color="#8ffff0" />
            <path d="M27 36c-1 4-1 7 0 10M37 36c1 4 1 7 0 10" stroke="#8ffff0" strokeWidth="1.800" strokeLinecap="round" fill="none" opacity=".8" />
            <path d="M16 58V44M48 58V44" stroke={INK} strokeWidth="1.400" opacity=".5" />
          </>
        );
      case 'longNight':
        return (
          <>
            <path d="M12 26 6 6l12 8 6-10 8 10 8-10 6 10 12-8-6 20z" fill={g('gold')} stroke={INK} strokeWidth="1.800" strokeLinejoin="round" />
            <path d="M32 18C20 18 12 26 12 36c0 7 3 11 7 14v8h26v-8c4-3 7-7 7-14 0-10-8-18-20-18z" fill="#6a2aa0" stroke={INK} strokeWidth="2" strokeLinejoin="round" />
            <path d="M12 36c0-8 5-15 14-17-6 4-8 10-8 18z" fill="#c05be8" opacity=".5" />
            <Eye x={24} y={36} r={4.500} color="#ff5cf0" />
            <Eye x={40} y={36} r={4.500} color="#ff5cf0" />
            <path d="M22 50c6 4 14 4 20 0v6H22z" fill={INK} />
            <path d="M26 51v5M32 52v5M38 51v5" stroke="#efe3ff" strokeWidth="2" />
            {[[16, 10], [32, 7], [48, 10]].map(([x, y]) => <circle key={x} cx={x} cy={y} r="2" fill="#ff5cf0" stroke={INK} strokeWidth=".8" />)}
          </>
        );
    }
  })();
  return <Svg {...p}>{face}</Svg>;
}
