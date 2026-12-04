import { useEffect, useState } from 'react';
import { useSession } from '@/hooks/useSession';
import { t } from '@/i18n';

/** Short centre-screen message for wave cleared / tower fell. Driven by engine events. */
export function Banner() {
  const session = useSession();
  const [message, setMessage] = useState<string | null>(null);
  useEffect(() => {
    let timer: ReturnType<typeof setTimeout> | undefined;
    const show = (text: string) => {
      setMessage(text);
      clearTimeout(timer);
      timer = setTimeout(() => setMessage(null), 1800);
    };
    const off = session.subscribeEvents((e) => {
      if (e.type === 'waveCleared') show(t('banner.cleared', { wave: e.wave }));
      if (e.type === 'towerFell') show(t('banner.fell'));
    });
    return () => {
      off();
      clearTimeout(timer);
    };
  }, [session]);
  if (!message) return null;
  return (
    <div className="pointer-events-none absolute inset-x-0 top-1/3 z-10 flex justify-center px-6" role="status">
      <div className="rounded-2xl bg-black/60 px-5 py-3 text-center text-base font-semibold text-amber-100 backdrop-blur-sm">{message}</div>
    </div>
  );
}
