import type { ReactNode } from 'react';
import { useNavigate } from 'react-router';
import { ROUTES } from '@/app/routes';
import { t } from '@/i18n';
import { playClick } from '@/services/menuAudio';
import { MenuBackground } from './MenuBackground';

/** Shared frame for the menu sub-screens: the night backdrop, a back button and a scrolling card column. */
export function MenuScreen({ title, children, testId }: { title: ReactNode; children: ReactNode; testId: string }) {
  const navigate = useNavigate();
  return (
    <main className="relative mx-auto h-dvh w-full max-w-[480px] overflow-hidden bg-[#05040a] select-none" data-testid={testId}>
      <MenuBackground />
      <div className="absolute inset-0 bg-black/45" />
      <div className="relative z-10 flex h-full flex-col px-4 pb-[max(1rem,env(safe-area-inset-bottom))] pt-[max(1rem,env(safe-area-inset-top))]">
        <header className="mb-3 flex items-center gap-3">
          <button
            type="button"
            data-testid="menu-back"
            aria-label={t('menu.back')}
            onClick={() => {
              playClick();
              navigate(ROUTES.menu);
            }}
            className="grid h-11 w-11 place-items-center rounded-full bg-white/10 text-slate-100 backdrop-blur-sm active:scale-90"
          >
            <svg width="22" height="22" viewBox="0 0 24 24" aria-hidden="true"><path d="M15 5l-7 7 7 7" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" /></svg>
          </button>
          <h1 className="text-xl font-extrabold tracking-wide text-amber-100" style={{ fontFamily: "Georgia, 'Times New Roman', serif" }}>{title}</h1>
        </header>
        <div className="animate-fade-up flex min-h-0 flex-1 flex-col gap-3 overflow-y-auto pb-2">{children}</div>
      </div>
    </main>
  );
}
