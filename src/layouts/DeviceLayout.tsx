import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { CircleAlert, CircleCheck, Info, X } from 'lucide-react';
import { ControlDock, NavRail, TopBar } from './DeviceChrome';
import { Petals } from '../components/Brand';
import { Sky } from '../components/Sky';
import { RestMode } from '../components/RestMode';
import { Fireflies } from '../components/Fireflies';
import { NotificationCenter } from '../components/NotificationCenter';
import { SettingsPanel } from '../pages/SettingsPanel';
import { useAppData } from '../hooks/useAppData';
import { useUI } from '../hooks/useUI';
import { useNow } from '../hooks/useNow';
import { audioEngine } from '../services/audioEngine';
import { deriveNotifications } from '../services/notifications';
import { partOfDay, type PartOfDay } from '../services/time';

/** `?cielo=noche` (or madrugada, mañana, tarde) previews one sky without waiting for that hour. */
const SKY_PREVIEW = (() => {
  const v = new URLSearchParams(window.location.search).get('cielo')?.replace('manana', 'mañana');
  return (['madrugada', 'mañana', 'tarde', 'noche'] as const).find((p) => p === v) as PartOfDay | undefined;
})();

const REST_AFTER_MS = 3 * 60_000;

/** Something the patient is watching or listening to that rest mode must not cover. */
function busy(): boolean {
  if (document.querySelector('[role="dialog"]')) return true; // a sheet, a game, a call, the settings
  if ([...document.querySelectorAll('video')].some((v) => !v.paused)) return true;
  return 'speechSynthesis' in window && window.speechSynthesis.speaking;
}

/** A soft violet ring where the screen was touched, confirming the touch. */
function TouchHalos({ sound }: { sound: boolean }) {
  const [halos, setHalos] = useState<{ id: number; x: number; y: number }[]>([]);
  const next = useRef(1);
  useEffect(() => {
    const onDown = (e: PointerEvent) => {
      const target = e.target as Element | null;
      const control = target?.closest?.('button:not(:disabled), [role="switch"], a[href], .chip, .tile');
      if (sound && control) audioEngine.tap();
      const motion = document.documentElement.dataset.motion !== 'reduce' && !window.matchMedia('(prefers-reduced-motion: reduce)').matches;
      if (!motion || !control) return;
      const id = next.current++;
      setHalos((h) => [...h.slice(-3), { id, x: e.clientX, y: e.clientY }]);
      window.setTimeout(() => setHalos((h) => h.filter((x) => x.id !== id)), 700);
    };
    window.addEventListener('pointerdown', onDown, { capture: true, passive: true });
    return () => window.removeEventListener('pointerdown', onDown, { capture: true });
  }, [sound]);
  return (
    <>
      {halos.map((h) => (
        <span key={h.id} className="touch-halo" style={{ left: h.x, top: h.y }} aria-hidden="true" />
      ))}
    </>
  );
}

const STORAGE_MSG = {
  quota: 'No hay espacio para guardar los cambios en este dispositivo. Pide ayuda para liberar espacio.',
  unavailable: 'No se pueden guardar los cambios en este navegador (¿modo privado?).',
  corrupt: 'Los datos guardados estaban dañados: se guardó una copia y se cargaron los datos de demostración.',
};

/**
 * The section on screen. `is-entering` lasts just long enough for the staggered entrance, so
 * anything opened later inside the page (a sheet, a game) is not caught by that animation.
 */
function Stage({ children }: { children: ReactNode }) {
  const [entering, setEntering] = useState(true);
  useEffect(() => {
    const id = window.setTimeout(() => setEntering(false), 1400);
    return () => window.clearTimeout(id);
  }, []);
  return <main className={`stage${entering ? ' is-entering' : ''}`}>{children}</main>;
}

export function DeviceLayout({ children }: { children: ReactNode }) {
  const { data, storageError, storageErrorCount } = useAppData();
  const { section, sub, panel, openPanel, toasts, dismissToast, toast, resting, setResting } = useUI();
  const now = useNow();
  const { prefs } = data;

  // Device-level preferences
  useEffect(() => audioEngine.setVolume(prefs.volume, prefs.muted), [prefs.volume, prefs.muted]);
  useEffect(() => {
    document.documentElement.dataset.text = prefs.textSize;
    document.documentElement.dataset.motion = prefs.reduceMotion ? 'reduce' : 'auto';
  }, [prefs.textSize, prefs.reduceMotion]);

  // Rest mode after a few minutes without touches (only when nothing else is open or playing).
  useEffect(() => {
    if (!prefs.restMode || resting) return;
    let last = Date.now();
    const touched = () => (last = Date.now());
    const opts = { capture: true, passive: true } as const;
    window.addEventListener('pointerdown', touched, opts);
    window.addEventListener('keydown', touched, opts);
    const id = window.setInterval(() => {
      if (document.visibilityState !== 'visible') return;
      if (Date.now() - last < REST_AFTER_MS) return;
      if (busy()) return void (last = Date.now());
      setResting(true);
    }, 5000);
    return () => {
      window.clearInterval(id);
      window.removeEventListener('pointerdown', touched, opts);
      window.removeEventListener('keydown', touched, opts);
    };
  }, [prefs.restMode, resting, setResting]);

  const notifications = useMemo(() => deriveNotifications(data, now), [data, now]);

  // Announce notifications that appear while the device is on (not the ones present at start-up).
  const seen = useRef<Set<string> | null>(null);
  useEffect(() => {
    if (!seen.current) {
      seen.current = new Set(notifications.map((n) => n.id));
      return;
    }
    const fresh = notifications.filter((n) => !seen.current!.has(n.id));
    fresh.forEach((n) => seen.current!.add(n.id));
    if (fresh.length) {
      toast(fresh[0].title);
      if (prefs.notifications.sound) audioEngine.chime();
    }
  }, [notifications, toast, prefs.notifications.sound]);

  useEffect(() => {
    // Every failed save is announced, not only the first one of each kind.
    if (storageError) toast(STORAGE_MSG[storageError], 'error');
  }, [storageError, storageErrorCount, toast]);

  return (
    <div className={`device${resting ? ' is-resting' : ''}`}>
      <Sky part={SKY_PREVIEW ?? partOfDay(now.getHours())} />
      <Petals />
      <TopBar unread={notifications.length} />
      <NavRail />
      <Stage key={`${section}:${sub ?? ''}`}>{children}</Stage>
      <ControlDock />

      <div className="toasts" role="status" aria-live="polite">
        {toasts.map((t) => (
          <div key={t.id} className={`toast toast-${t.tone}`}>
            {t.tone === 'error' ? <CircleAlert size={22} /> : t.tone === 'ok' ? <CircleCheck size={22} /> : <Info size={22} />}
            <span>{t.text}</span>
            <button className="toast-x" onClick={() => dismissToast(t.id)} aria-label="Cerrar aviso">
              <X size={18} />
            </button>
          </div>
        ))}
      </div>

      <Fireflies />
      <TouchHalos sound={prefs.touchSound} />
      {resting && <RestMode onWake={() => setResting(false)} />}

      {panel === 'notificaciones' && <NotificationCenter items={notifications} onClose={() => openPanel(null)} />}
      {panel === 'ajustes' && <SettingsPanel onClose={() => openPanel(null)} />}
    </div>
  );
}
