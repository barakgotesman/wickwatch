import { useId } from 'react';
import { t } from '@/i18n';

/** Game logo: a flickering wick flame in a ring above the gold WICKWATCH wordmark and tagline. Code-drawn SVG. */
export function Logo() {
  const uid = useId().replace(/[^a-zA-Z0-9]/g, '');
  return (
    <div className="flex flex-col items-center" role="img" aria-label={t('app.title')}>
      <svg viewBox="0 0 120 120" width="112" height="112" aria-hidden="true" className="drop-shadow-[0_0_24px_rgba(255,170,60,0.7)]">
        <defs>
          <radialGradient id={`${uid}g`} cx="50%" cy="55%" r="50%">
            <stop offset="0" stopColor="#ffd98a" stopOpacity=".55" />
            <stop offset="1" stopColor="#ff9a3d" stopOpacity="0" />
          </radialGradient>
          <linearGradient id={`${uid}f`} x1="0" y1="0" x2="0" y2="1">
            <stop offset="0" stopColor="#fff6c8" />
            <stop offset=".55" stopColor="#ffb83d" />
            <stop offset="1" stopColor="#e8421c" />
          </linearGradient>
          <linearGradient id={`${uid}r`} x1="0" y1="0" x2="0" y2="1">
            <stop offset="0" stopColor="#ffe9a8" />
            <stop offset="1" stopColor="#b8842a" />
          </linearGradient>
        </defs>
        <circle cx="60" cy="62" r="56" fill={`url(#${uid}g)`} />
        <circle cx="60" cy="62" r="44" fill="#120b25" stroke={`url(#${uid}r)`} strokeWidth="4" />
        <circle cx="60" cy="62" r="38" fill="none" stroke="#ffe9a8" strokeWidth=".8" opacity=".35" strokeDasharray="2 4" />
        {/* tower silhouette */}
        <path d="M44 100V76h-3v-8h6v3h5v-3h8v3h5v-3h6v8h-3v24z" fill="#3a2f5a" stroke="#0d0a16" strokeWidth="1.5" strokeLinejoin="round" />
        <path d="M54 100V90a6 6 0 0 1 12 0v10z" fill="#0d0a16" />
        {/* wick and flame */}
        <rect x="58.800" y="52" width="2.400" height="14" rx="1" fill="#e8dcc0" />
        <g className="origin-[60px_52px] animate-[flame-flicker_1.3s_ease-in-out_infinite]">
          <path d="M60 18c10 9 15 19 15 28a15 15 0 0 1-30 0c0-6 3-11 7-16 1 4 3 6 5 7-1-8 0-14 3-19z" fill={`url(#${uid}f)`} stroke="#0d0a16" strokeWidth="2" strokeLinejoin="round" />
          <path d="M60 33c6 5 8 10 8 14a8 8 0 0 1-16 0c0-4 2-9 8-14z" fill="#fff6c8" />
        </g>
      </svg>
      <div className="relative -mt-1 select-none text-center">
        <div
          className="bg-gradient-to-b from-[#fff2c0] via-[#ffc760] to-[#c4741f] bg-clip-text text-[44px] font-black leading-none tracking-[0.12em] text-transparent [filter:drop-shadow(0_3px_0_#3a1d08)_drop-shadow(0_0_16px_rgba(255,160,50,0.55))]"
          style={{ fontFamily: "Georgia, 'Times New Roman', serif" }}
        >
          WICKWATCH
        </div>
        <div className="mt-2 text-[12px] font-semibold uppercase tracking-[0.28em] text-amber-100/80">{t('menu.tagline')}</div>
      </div>
    </div>
  );
}
