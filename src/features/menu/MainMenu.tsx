import { useEffect, type ReactNode } from 'react';
import { useNavigate } from 'react-router';
import { ROUTES } from '@/app/routes';
import { MoonIcon } from '@/components/icons';
import { useSessionSelector } from '@/hooks/useSession';
import { t } from '@/i18n';
import { music } from '@/services/music';
import { playClick } from '@/services/menuAudio';
import { Logo } from './Logo';
import { MenuBackground } from './MenuBackground';

/** A wide menu button with an icon; `primary` is the gold call to action. */
function MenuButton({ icon, label, onClick, primary = false, testId, badge }: { icon: ReactNode; label: string; onClick: () => void; primary?: boolean; testId: string; badge?: ReactNode }) {
  return (
    <button
      type="button"
      data-testid={testId}
      onClick={() => {
        playClick();
        onClick();
      }}
      className={`relative flex w-full items-center justify-center gap-3 overflow-hidden rounded-2xl border-2 py-3.5 text-lg font-extrabold tracking-wide transition active:scale-95 ${
        primary
          ? 'animate-skill-ready border-amber-200 bg-gradient-to-b from-amber-300 to-amber-500 text-[#2b1c05] [--glow:#fbbf24]'
          : 'border-white/20 bg-white/10 text-slate-100 backdrop-blur-sm hover:bg-white/15'
      }`}
    >
      {primary && <span className="animate-shimmer pointer-events-none absolute inset-y-0 -left-1/3 w-1/4 skew-x-[-20deg] bg-white/40 blur-sm" />}
      {icon}
      <span>{label}</span>
      {badge}
    </button>
  );
}

const PlayGlyph = () => (
  <svg width="22" height="22" viewBox="0 0 24 24" aria-hidden="true"><path d="M7 4l14 8-14 8z" fill="currentColor" stroke="currentColor" strokeWidth="2" strokeLinejoin="round" /></svg>
);
const BookGlyph = () => (
  <svg width="24" height="24" viewBox="0 0 24 24" aria-hidden="true"><path d="M4 5.500C4 4.700 4.700 4 5.500 4H11v15H5.500A1.500 1.500 0 0 0 4 20.500zM20 5.500C20 4.700 19.300 4 18.500 4H13v15h5.500a1.500 1.500 0 0 1 1.500 1.500z" fill="none" stroke="currentColor" strokeWidth="2" strokeLinejoin="round" /></svg>
);
const GearGlyph = () => (
  <svg width="24" height="24" viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="3.200" fill="none" stroke="currentColor" strokeWidth="2" /><path d="M12 2.500v3M12 18.500v3M2.500 12h3M18.500 12h3M5.300 5.300l2.100 2.100M16.600 16.600l2.100 2.100M18.700 5.300l-2.100 2.100M7.400 16.600l-2.100 2.100" stroke="currentColor" strokeWidth="2.400" strokeLinecap="round" /></svg>
);

/** The main menu: animated night scene, logo and three buttons. Continues the saved run when there is one. */
export function MainMenu() {
  const navigate = useNavigate();
  useEffect(() => music.setTrack('music_night'), []); // back from a boss fight: return to the calm theme
  const bestWave = useSessionSelector((s) => s.bestWave);
  const hasProgress = useSessionSelector((s) => s.bestWave > 1 || s.kills > 0);
  return (
    <main className="relative mx-auto h-dvh w-full max-w-[480px] overflow-hidden bg-[#05040a] select-none" data-testid="main-menu">
      <MenuBackground />
      <div className="relative z-10 flex h-full flex-col items-center justify-between px-6 pb-[max(1.5rem,env(safe-area-inset-bottom))] pt-[max(3rem,env(safe-area-inset-top))]">
        <div className="animate-logo-float">
          <Logo />
        </div>
        <nav className="animate-fade-up flex w-full max-w-[320px] flex-col gap-3" aria-label={t('menu.nav')}>
          <MenuButton
            primary
            testId="menu-play"
            icon={<PlayGlyph />}
            label={t(hasProgress ? 'menu.continue' : 'menu.play')}
            onClick={() => navigate(ROUTES.play)}
            badge={
              hasProgress ? (
                <span className="flex items-center gap-1 rounded-full bg-black/25 py-0.5 pl-1 pr-2.5 text-sm">
                  <MoonIcon size={18} />
                  {bestWave}
                </span>
              ) : undefined
            }
          />
          <MenuButton testId="menu-howto" icon={<BookGlyph />} label={t('menu.howto')} onClick={() => navigate(ROUTES.howto)} />
          <MenuButton testId="menu-settings" icon={<GearGlyph />} label={t('menu.settings')} onClick={() => navigate(ROUTES.settings)} />
          <p className="mt-1 text-center text-[11px] text-slate-400/80">{t('menu.footer')}</p>
        </nav>
      </div>
    </main>
  );
}
