import { useId, type ReactNode } from 'react';
import type { EnemyKind, SkillId, UpgradeId, WatchmanKind } from '@/types/game';

/** Props shared by every icon. */
export interface IconProps {
  readonly size?: number;
  readonly className?: string;
}

/** SVG frame (32x32 grid) with a per-instance id prefix so gradients never collide. */
function Svg({ size = 28, className, children }: IconProps & { children: (uid: string) => ReactNode }) {
  const uid = useId().replace(/[^a-zA-Z0-9]/g, '');
  return (
    <svg viewBox="0 0 32 32" width={size} height={size} className={className} aria-hidden="true" focusable="false">
      {children(uid)}
    </svg>
  );
}

/** A two-stop vertical gradient definition. */
function Grad({ id, from, to }: { id: string; from: string; to: string }) {
  return (
    <linearGradient id={id} x1="0" y1="0" x2="0" y2="1">
      <stop offset="0" stopColor={from} />
      <stop offset="1" stopColor={to} />
    </linearGradient>
  );
}

const INK = '#1b1424';

/** Gold coin. */
export function CoinIcon(p: IconProps) {
  return (
    <Svg {...p}>
      {(u) => (
        <>
          <defs><Grad id={`${u}c`} from="#ffe58a" to="#d9922b" /></defs>
          <circle cx="16" cy="16" r="13" fill={INK} />
          <circle cx="16" cy="16" r="11.5" fill={`url(#${u}c)`} />
          <circle cx="16" cy="16" r="8" fill="none" stroke="#a9651a" strokeWidth="1.6" />
          <path d="M16 11v10M13.4 13.4c0-1.6 5.2-1.6 5.2 0s-5.2 1.6-5.2 3.2 5.2 1.6 5.2 0" fill="none" stroke="#a9651a" strokeWidth="1.5" strokeLinecap="round" />
          <path d="M8.5 11.5a9 9 0 0 1 6-4.4" fill="none" stroke="#fff6cf" strokeWidth="1.6" strokeLinecap="round" opacity=".85" />
        </>
      )}
    </Svg>
  );
}

/** Padlock for locked cards. */
export function LockIcon(p: IconProps) {
  return (
    <Svg {...p}>
      {() => (
        <>
          <path d="M10.5 14v-3.5a5.5 5.5 0 0 1 11 0V14" fill="none" stroke="#9aa0b8" strokeWidth="3" strokeLinecap="round" />
          <rect x="6.5" y="13.5" width="19" height="14" rx="3.5" fill="#6b7190" stroke={INK} strokeWidth="1.5" />
          <circle cx="16" cy="20" r="2.2" fill={INK} />
          <rect x="15.1" y="20" width="1.8" height="4" rx=".9" fill={INK} />
          <rect x="8" y="15" width="16" height="2.2" rx="1" fill="#fff" opacity=".18" />
        </>
      )}
    </Svg>
  );
}

/** Check mark in a green disc. */
export function CheckIcon(p: IconProps) {
  return (
    <Svg {...p}>
      {() => (
        <>
          <circle cx="16" cy="16" r="13" fill="#2fbf71" stroke={INK} strokeWidth="1.5" />
          <path d="M9.5 16.5l4.2 4.2 8.8-9" fill="none" stroke="#fff" strokeWidth="3.2" strokeLinecap="round" strokeLinejoin="round" />
        </>
      )}
    </Svg>
  );
}

/** Rolled scroll with ruled lines, for the task list. */
export function ScrollIcon(p: IconProps) {
  return (
    <Svg {...p}>
      {(u) => (
        <>
          <defs><Grad id={`${u}p`} from="#f6e6bd" to="#d9b877" /></defs>
          <path d="M9 5h16a3 3 0 0 1 3 3v1H12V8a3 3 0 0 0-3-3z" fill="#c9a25e" stroke={INK} strokeWidth="1.5" />
          <path d="M9 5a3 3 0 0 0-3 3v16a3 3 0 0 0 3 3h14a3 3 0 0 0 3-3V9H12V8a3 3 0 0 0-3-3z" fill={`url(#${u}p)`} stroke={INK} strokeWidth="1.5" />
          <path d="M12 14h10M12 18h10M12 22h6" stroke="#8a6a3a" strokeWidth="1.8" strokeLinecap="round" />
          <path d="M8.5 12.5l1.8 1.8 3-3" fill="none" stroke="#2fbf71" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" transform="translate(-1 6)" />
        </>
      )}
    </Svg>
  );
}

/** Speaker with sound waves, or crossed out when muted. */
export function SoundIcon({ muted, ...p }: IconProps & { muted?: boolean }) {
  return (
    <Svg {...p}>
      {() => (
        <>
          <path d="M5 12h5l7-5.5v19L10 20H5z" fill="#e6e9f5" stroke={INK} strokeWidth="1.5" strokeLinejoin="round" />
          {muted ? (
            <path d="M21 12l7 8M28 12l-7 8" stroke="#ff6b6b" strokeWidth="2.6" strokeLinecap="round" />
          ) : (
            <path d="M21 11.5a6.5 6.5 0 0 1 0 9M24.5 8a11 11 0 0 1 0 16" fill="none" stroke="#ffd27a" strokeWidth="2.4" strokeLinecap="round" />
          )}
        </>
      )}
    </Svg>
  );
}

/** Crescent moon for the wave counter. */
export function MoonIcon(p: IconProps) {
  return (
    <Svg {...p}>
      {(u) => (
        <>
          <defs><Grad id={`${u}m`} from="#fff6d6" to="#e0c377" /></defs>
          <path d="M22.5 5.5a11.5 11.5 0 1 0 4 19.8A9.5 9.5 0 0 1 22.5 5.5z" fill={`url(#${u}m)`} stroke={INK} strokeWidth="1.5" strokeLinejoin="round" />
          <circle cx="12" cy="16" r="1.5" fill="#cfae5e" /><circle cx="15.5" cy="22" r="1.1" fill="#cfae5e" />
        </>
      )}
    </Svg>
  );
}

/** Skull for boss waves. */
export function SkullIcon(p: IconProps) {
  return (
    <Svg {...p}>
      {() => (
        <>
          <path d="M16 4c-6 0-10 4-10 9.5 0 3.2 1.4 5.2 3.5 6.6V25h13v-4.9c2.1-1.4 3.5-3.4 3.5-6.6C26 8 22 4 16 4z" fill="#ece7f6" stroke={INK} strokeWidth="1.5" strokeLinejoin="round" />
          <ellipse cx="11.5" cy="14" rx="3" ry="3.4" fill={INK} /><ellipse cx="20.5" cy="14" rx="3" ry="3.4" fill={INK} />
          <path d="M16 17.5l-1.6 3h3.2z" fill={INK} />
          <path d="M12.5 25v-3M16 25v-3M19.5 25v-3" stroke={INK} strokeWidth="1.4" />
          <circle cx="11.5" cy="14" r="1.2" fill="#ff5c5c" /><circle cx="20.5" cy="14" r="1.2" fill="#ff5c5c" />
        </>
      )}
    </Svg>
  );
}

/** Stone tower with a lit lantern: the tower's health bar icon. */
export function TowerIcon(p: IconProps) {
  return (
    <Svg {...p}>
      {(u) => (
        <>
          <defs><Grad id={`${u}t`} from="#8a82b0" to="#4a4470" /></defs>
          <path d="M9 28V12h-2V6h4v2h2V6h4v2h2V6h4v6h-2v16z" fill={`url(#${u}t)`} stroke={INK} strokeWidth="1.5" strokeLinejoin="round" />
          <path d="M13 28v-6a3 3 0 0 1 6 0v6z" fill={INK} />
          <path d="M16 12.5c2 1.6 2.6 3 2.6 4.2a2.6 2.6 0 0 1-5.2 0c0-1.2.6-2.6 2.6-4.2z" fill="#ffc766" stroke="#c9741a" strokeWidth=".8" />
        </>
      )}
    </Svg>
  );
}

// ------------------------------------------------------------------ skills

/** Falling flares with fiery trails. */
function FlareRain(p: IconProps) {
  return (
    <Svg {...p}>
      {(u) => (
        <>
          <defs><Grad id={`${u}f`} from="#fff3b0" to="#ff7a2f" /></defs>
          {([{ x: 9, y: 5 }, { x: 18, y: 9 }, { x: 25, y: 3 }] as const).map(({ x, y }, i) => (
            <g key={i} transform={`translate(${x} ${y + i * 2})`}>
              <path d="M0 0l-3.4 -7.5M0 0l1.6 -8" stroke="#ff9a3d" strokeWidth="2" strokeLinecap="round" opacity=".55" />
              <path d="M0 -2c3 2.4 4 4.6 4 6.6a4 4 0 0 1-8 0c0-2 1-4.2 4-6.6z" transform="translate(0 5)" fill={`url(#${u}f)`} stroke={INK} strokeWidth="1.3" />
            </g>
          ))}
          <path d="M5 27l22-1" stroke="#ff9a3d" strokeWidth="2" strokeLinecap="round" opacity=".5" />
        </>
      )}
    </Svg>
  );
}

/** Lightning bolt with speed lines: Second Wind. */
function SecondWind(p: IconProps) {
  return (
    <Svg {...p}>
      {(u) => (
        <>
          <defs><Grad id={`${u}w`} from="#fff3a8" to="#ffb21f" /></defs>
          <path d="M3 10h8M2 16h6M4 22h7" stroke="#ffd27a" strokeWidth="2.2" strokeLinecap="round" opacity=".7" />
          <path d="M19 2L8 18h7l-3 12 13-17h-8l4-11z" fill={`url(#${u}w)`} stroke={INK} strokeWidth="1.6" strokeLinejoin="round" />
        </>
      )}
    </Svg>
  );
}

/** Snowflake: Stillfrost. */
function Stillfrost(p: IconProps) {
  return (
    <Svg {...p}>
      {() => (
        <g stroke="#bfe6ff" strokeWidth="2.4" strokeLinecap="round" fill="none">
          <path d="M16 3v26M4.8 9.5l22.4 13M4.8 22.5l22.4-13" stroke={INK} strokeWidth="4.6" />
          <path d="M16 3v26M4.8 9.5l22.4 13M4.8 22.5l22.4-13" />
          <path d="M12.5 5.5L16 9l3.5-3.5M12.5 26.5L16 23l3.5 3.5" strokeWidth="1.8" />
          <path d="M6 13.5l5-.8-.8-5M26 18.5l-5 .8.8 5M6 18.5l5 .8-.8 5M26 13.5l-5-.8.8-5" strokeWidth="1.8" />
          <circle cx="16" cy="16" r="2.4" fill="#eaf7ff" stroke="none" />
        </g>
      )}
    </Svg>
  );
}

/** Barrel with a lit fuse: Powder Keg. */
function PowderKeg(p: IconProps) {
  return (
    <Svg {...p}>
      {(u) => (
        <>
          <defs><Grad id={`${u}b`} from="#a8743e" to="#5e3a1e" /></defs>
          <path d="M8 11c-2 3-2 11 0 15 4 2.6 12 2.6 16 0 2-4 2-12 0-15-4-2-12-2-16 0z" fill={`url(#${u}b)`} stroke={INK} strokeWidth="1.5" />
          <path d="M7.4 15.5c5 2 12.2 2 17.2 0M7.2 22c5.2 2 12.4 2 17.6 0" fill="none" stroke="#2b2b3a" strokeWidth="2.2" />
          <path d="M11 12.5v12" stroke="#d9a468" strokeWidth="1.4" opacity=".5" />
          <path d="M16 9.5c0-3 3-3 3-6" fill="none" stroke="#d8cdb2" strokeWidth="1.8" strokeLinecap="round" />
          <path d="M19.4 .8l1 2.3 2.4.3-1.8 1.6.5 2.4-2.1-1.2-2.1 1.2.5-2.4-1.8-1.6 2.4-.3z" fill="#ffd34d" stroke="#ff7a2f" strokeWidth=".8" transform="translate(-1 1.5)" />
        </>
      )}
    </Svg>
  );
}

/** A row of flames on stone: Ember Wall. */
function EmberWall(p: IconProps) {
  return (
    <Svg {...p}>
      {(u) => (
        <>
          <defs><Grad id={`${u}e`} from="#ffe58a" to="#e8421c" /></defs>
          {[7.5, 16, 24.5].map((x, i) => (
            <path key={x} d={`M${x} ${i === 1 ? 3 : 7}c4 3.6 5 7 5 9.6a5 5 0 0 1-10 0c0-2.6 1-6 5-9.6z`} fill={`url(#${u}e)`} stroke={INK} strokeWidth="1.3" />
          ))}
          {[7.5, 16, 24.5].map((x) => (
            <path key={`i${x}`} d={`M${x} 15c1.6 1.6 2 2.8 2 3.8a2 2 0 0 1-4 0c0-1 .4-2.2 2-3.8z`} fill="#fff3b0" />
          ))}
          <rect x="3" y="21.5" width="26" height="7" rx="1.5" fill="#6a5f8e" stroke={INK} strokeWidth="1.5" />
          <path d="M11 21.5v7M19 21.5v7M24 21.5v7M7 21.5v7" stroke={INK} strokeWidth="1" opacity=".6" />
        </>
      )}
    </Svg>
  );
}

/** Sun rising over the horizon: Dawnbreak. */
function Dawnbreak(p: IconProps) {
  return (
    <Svg {...p}>
      {(u) => (
        <>
          <defs><Grad id={`${u}d`} from="#fff3a8" to="#ff9a3d" /></defs>
          <g stroke="#ffd34d" strokeWidth="2.4" strokeLinecap="round">
            <path d="M16 3v5M5.5 8l3.5 3.5M26.5 8L23 11.5M2.5 19h4M29.5 19h-4" />
          </g>
          <path d="M7 22a9 9 0 0 1 18 0z" fill={`url(#${u}d)`} stroke={INK} strokeWidth="1.5" strokeLinejoin="round" />
          <path d="M3 22h26" stroke={INK} strokeWidth="1.8" strokeLinecap="round" />
          <path d="M6 26.5h20M10 29.5h12" stroke="#ffd27a" strokeWidth="2" strokeLinecap="round" opacity=".6" />
        </>
      )}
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

// ---------------------------------------------------------------- upgrades

/** Flame upgrade icon. */
function FlameUp(p: IconProps) {
  return (
    <Svg {...p}>
      {(u) => (
        <>
          <defs><Grad id={`${u}f`} from="#ffe58a" to="#e8421c" /></defs>
          <path d="M16 2c6 5 9 10 9 15a9 9 0 0 1-18 0c0-3 1.4-5.4 3.6-7.6.2 2 1 3.2 2.2 3.8C12.2 9 13.6 5.2 16 2z" fill={`url(#${u}f)`} stroke={INK} strokeWidth="1.5" strokeLinejoin="round" />
          <path d="M16 15c3 2.6 4 4.6 4 6.4a4 4 0 0 1-8 0c0-1.8 1-3.8 4-6.4z" fill="#fff3b0" />
        </>
      )}
    </Svg>
  );
}

/** Stopwatch: Tempo. */
function TempoUp(p: IconProps) {
  return (
    <Svg {...p}>
      {(u) => (
        <>
          <defs><Grad id={`${u}s`} from="#e9f7ff" to="#9fc4de" /></defs>
          <rect x="13" y="2" width="6" height="3.4" rx="1" fill="#6b7190" stroke={INK} strokeWidth="1.2" />
          <path d="M25 8l2.4 2.4" stroke="#6b7190" strokeWidth="3" strokeLinecap="round" />
          <circle cx="16" cy="18" r="11.5" fill={`url(#${u}s)`} stroke={INK} strokeWidth="1.6" />
          <circle cx="16" cy="18" r="8.6" fill="#16203a" />
          <path d="M16 18V11.5M16 18l5 3" stroke="#ffd34d" strokeWidth="2.2" strokeLinecap="round" />
          <circle cx="16" cy="18" r="1.6" fill="#ffd34d" />
          <path d="M16 10.4v1.2M24.6 18h-1.2M16 26.6v-1.2M7.4 18h1.2" stroke="#8fd0ff" strokeWidth="1.4" strokeLinecap="round" />
        </>
      )}
    </Svg>
  );
}

/** Armoured tower block: Ironwork. */
function IronworkUp(p: IconProps) {
  return (
    <Svg {...p}>
      {(u) => (
        <>
          <defs><Grad id={`${u}i`} from="#b6bdd8" to="#6a7192" /></defs>
          <path d="M16 2.5l11 4v8.2c0 7-4.6 12-11 14.8C9.6 26.700 5 21.700 5 14.700V6.500z" fill={`url(#${u}i)`} stroke={INK} strokeWidth="1.6" strokeLinejoin="round" />
          <path d="M16 6l7.500 2.700v6c0 4.800-3 8.400-7.500 10.600C11.500 23.100 8.500 19.500 8.500 14.700v-6z" fill="#4d5478" />
          <path d="M12 21v-6h1.600v1.400h1.600V15h1.600v1.400h1.600V15h1.600v6z" fill="#e6e9f5" />
          <path d="M16 6v19" stroke="#fff" strokeWidth="1" opacity=".2" />
        </>
      )}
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

// ---------------------------------------------------------------- watchmen

/** Lantern on a hook: Lamplighter. */
function LanternUnit(p: IconProps) {
  return (
    <Svg {...p}>
      {(u) => (
        <>
          <defs><Grad id={`${u}l`} from="#ffe9a8" to="#f2a93b" /></defs>
          <circle cx="16" cy="17" r="12" fill="#ffc766" opacity=".18" />
          <path d="M12 6a4 4 0 0 1 8 0" fill="none" stroke="#7a5a3a" strokeWidth="2" strokeLinecap="round" />
          <path d="M10 8h12l1.600 3H8.400z" fill="#5a4a6a" stroke={INK} strokeWidth="1.4" strokeLinejoin="round" />
          <path d="M9 11h14l-1.400 14H10.400z" fill={`url(#${u}l)`} stroke={INK} strokeWidth="1.5" strokeLinejoin="round" />
          <path d="M16 11v14M12.500 11l.8 14M19.500 11l-.8 14" stroke="#7a5a3a" strokeWidth="1.2" />
          <path d="M16 14c2.200 1.800 2.800 3.200 2.800 4.400a2.800 2.800 0 0 1-5.600 0c0-1.200.6-2.600 2.800-4.400z" fill="#fff6d0" />
          <rect x="9" y="25" width="14" height="3.200" rx="1" fill="#5a4a6a" stroke={INK} strokeWidth="1.3" />
        </>
      )}
    </Svg>
  );
}

/** Brass handbell: Bellringer. */
function BellUnit(p: IconProps) {
  return (
    <Svg {...p}>
      {(u) => (
        <>
          <defs><Grad id={`${u}b`} from="#ffe58a" to="#b8842a" /></defs>
          <circle cx="16" cy="5.500" r="2.200" fill="#8a6a3a" stroke={INK} strokeWidth="1.2" />
          <path d="M16 7c-5 0-7.500 4-7.500 9 0 4-2 6-3.500 7.500h22c-1.500-1.500-3.500-3.500-3.500-7.500 0-5-2.500-9-7.500-9z" fill={`url(#${u}b)`} stroke={INK} strokeWidth="1.500" strokeLinejoin="round" />
          <path d="M11.500 11c-1.400 2-1.600 5-1.400 8" fill="none" stroke="#fff6cf" strokeWidth="1.800" strokeLinecap="round" opacity=".8" />
          <circle cx="16" cy="26.500" r="2.800" fill="#6a4a1a" stroke={INK} strokeWidth="1.300" />
        </>
      )}
    </Svg>
  );
}

/** Crosshair scope: Moth Hunter. */
function ScopeUnit(p: IconProps) {
  return (
    <Svg {...p}>
      {() => (
        <>
          <circle cx="16" cy="16" r="12" fill="#16203a" stroke={INK} strokeWidth="1.600" />
          <circle cx="16" cy="16" r="10" fill="none" stroke="#8fd0ff" strokeWidth="1.800" />
          <circle cx="16" cy="16" r="5" fill="none" stroke="#8fd0ff" strokeWidth="1.200" opacity=".7" />
          <path d="M16 2.500v8M16 21.500v8M2.500 16h8M21.500 16h8" stroke="#bfe6ff" strokeWidth="1.800" strokeLinecap="round" />
          <circle cx="16" cy="16" r="1.600" fill="#ff6b6b" />
          <path d="M8 9a10 10 0 0 1 5-3.400" fill="none" stroke="#fff" strokeWidth="1.600" strokeLinecap="round" opacity=".6" />
        </>
      )}
    </Svg>
  );
}

/** Oil flask: Tinker. */
function FlaskUnit(p: IconProps) {
  return (
    <Svg {...p}>
      {(u) => (
        <>
          <defs><Grad id={`${u}o`} from="#9bf0c0" to="#2fae78" /></defs>
          <rect x="12" y="2.500" width="8" height="4" rx="1.200" fill="#a8743e" stroke={INK} strokeWidth="1.300" />
          <path d="M13 6.500v6.500L5.500 25a3 3 0 0 0 2.600 4.500h15.800A3 3 0 0 0 26.500 25L19 13V6.500z" fill="#dff6ff" fillOpacity=".35" stroke={INK} strokeWidth="1.500" strokeLinejoin="round" />
          <path d="M9.200 21h13.600l3 4.500A2.200 2.200 0 0 1 24 28.500H8a2.200 2.200 0 0 1-1.800-3z" fill={`url(#${u}o)`} />
          <circle cx="13" cy="24.500" r="1.400" fill="#fff" opacity=".7" /><circle cx="18.500" cy="22.500" r=".9" fill="#fff" opacity=".7" />
          <path d="M14.500 8v4" stroke="#fff" strokeWidth="1.400" strokeLinecap="round" opacity=".7" />
        </>
      )}
    </Svg>
  );
}

/** Lit candle: Chandler. */
function CandleUnit(p: IconProps) {
  return (
    <Svg {...p}>
      {(u) => (
        <>
          <defs><Grad id={`${u}c`} from="#ffffff" to="#cfc8e6" /></defs>
          <circle cx="16" cy="8" r="9" fill="#8ff0a4" opacity=".2" />
          <path d="M16 1.500c2.800 2.400 3.600 4.200 3.600 5.800a3.600 3.600 0 0 1-7.200 0c0-1.600.8-3.400 3.600-5.800z" fill="#ffc766" stroke="#c9741a" strokeWidth="1" />
          <path d="M16 5c1.200 1 1.600 1.800 1.600 2.600a1.600 1.600 0 0 1-3.200 0c0-.8.400-1.600 1.600-2.600z" fill="#fff6d0" />
          <path d="M16 11.500v3" stroke={INK} strokeWidth="1.600" strokeLinecap="round" />
          <path d="M10 15h12v12.500a2 2 0 0 1-2 2h-8a2 2 0 0 1-2-2z" fill={`url(#${u}c)`} stroke={INK} strokeWidth="1.500" strokeLinejoin="round" />
          <path d="M10.500 17.500c1.800 2 3.200 2 4.200 0M16.500 17.500c1.600 1.800 3.400 1.800 5 0" fill="none" stroke="#bdb4d8" strokeWidth="1.400" />
          <rect x="6" y="27.500" width="20" height="2.600" rx="1.300" fill="#c8a24a" stroke={INK} strokeWidth="1.200" />
        </>
      )}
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

// ------------------------------------------------------------------ Hollow

/** Small portrait glyph for each Hollow kind (used by tasks). */
export function EnemyIcon({ kind, ...p }: IconProps & { kind: EnemyKind }) {
  return (
    <Svg {...p}>
      {() => {
        const body = { shambler: '#6a5ab0', skitter: '#9a4fb0', bulwark: '#5a78a8', gloamMoth: '#6e6ec0', snuffer: '#8a8aa6', mourner: '#3f8a96', longNight: '#7a2fb0' }[kind];
        const eye = { shambler: '#ffd27a', skitter: '#ff7aa8', bulwark: '#9ad8ff', gloamMoth: '#d8d8ff', snuffer: '#ffffff', mourner: '#8ffff0', longNight: '#ff5cf0' }[kind];
        return (
          <>
            {kind === 'gloamMoth' && (
              <>
                <path d="M16 15C9 6 3 8 3 14c0 6 6 9 13 5z" fill={body} stroke={INK} strokeWidth="1.4" />
                <path d="M16 15c7-9 13-7 13-1 0 6-6 9-13 5z" fill={body} stroke={INK} strokeWidth="1.4" />
              </>
            )}
            {kind === 'skitter' && <path d="M4 12l6 4M4 24l6-4M28 12l-6 4M28 24l-6-4M7 17l3 1M25 17l-3 1" stroke={INK} strokeWidth="2.4" strokeLinecap="round" />}
            {kind === 'bulwark' && <path d="M4 14c0-5 5-8 12-8s12 3 12 8v13H4z" fill="#4a5470" stroke={INK} strokeWidth="1.5" />}
            {kind === 'mourner' && <path d="M16 3L6 15l2 13h16l2-13z" fill="#244a52" stroke={INK} strokeWidth="1.5" strokeLinejoin="round" />}
            {kind === 'longNight' && <path d="M5 11l5 4 3-8 3 8 3-8 3 8 5-4-2 6H7z" fill="#c05be8" stroke={INK} strokeWidth="1.3" strokeLinejoin="round" />}
            <ellipse cx="16" cy="18" rx={kind === 'bulwark' ? 10 : 9} ry={kind === 'skitter' ? 6.500 : 9} fill={body} stroke={INK} strokeWidth="1.5" />
            <ellipse cx="12.500" cy="14.500" rx="3" ry="2" fill="#fff" opacity=".18" />
            {kind === 'snuffer' && <path d="M12 6c0-2 1-3 4-3s4 1 4 3" fill="none" stroke="#ffc766" strokeWidth="1.800" strokeLinecap="round" />}
            <circle cx="12.500" cy="17.500" r="2.400" fill={eye} /><circle cx="19.500" cy="17.500" r="2.400" fill={eye} />
            <circle cx="12.800" cy="17.500" r="1" fill={INK} /><circle cx="19.800" cy="17.500" r="1" fill={INK} />
            {kind !== 'mourner' && <path d="M12 23.500c2.200 1.600 5.800 1.600 8 0" fill="none" stroke={INK} strokeWidth="1.500" strokeLinecap="round" />}
          </>
        );
      }}
    </Svg>
  );
}
