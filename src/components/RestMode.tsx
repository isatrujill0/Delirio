import { useEffect, useState } from 'react';
import { Heart } from 'lucide-react';
import { useAppData } from '../hooks/useAppData';
import { useNow } from '../hooks/useNow';
import { clock, longDate, partOfDay } from '../services/time';
import { MediaImage } from './Media';
import { ClockDigits } from './ClockDigits';

const TURN_MS = 20_000;
const GREETING = { madrugada: 'Hola', mañana: 'Buenos días', tarde: 'Buenas tardes', noche: 'Buenas noches' } as const;

/**
 * Rest mode, like a bedside photo frame: the time, the day, the family's photos taking turns and
 * their latest words. Any touch brings back the screen the patient was on; the call bell stays on top.
 */
export function RestMode({ onWake }: { onWake: () => void }) {
  const { data } = useAppData();
  const now = useNow();
  const part = partOfDay(now.getHours());
  const { time, period } = clock(now);
  const { weekday, day } = longDate(now);

  const photos = data.photos.filter((p) => p.src);
  const messages = data.messages
    .filter((m) => m.from === 'contacto' && m.text.trim())
    .sort((a, b) => b.createdAt - a.createdAt)
    .slice(0, 6);

  // Touching the call bell (above this screen) or pressing a key also wakes the screen.
  useEffect(() => {
    const outside = (e: PointerEvent) => !(e.target as Element).closest?.('.rest') && onWake();
    const key = () => onWake();
    window.addEventListener('pointerdown', outside, true);
    window.addEventListener('keydown', key, true);
    return () => {
      window.removeEventListener('pointerdown', outside, true);
      window.removeEventListener('keydown', key, true);
    };
  }, [onWake]);

  const [turn, setTurn] = useState(0);
  useEffect(() => {
    const id = window.setInterval(() => setTurn((t) => t + 1), TURN_MS);
    return () => window.clearInterval(id);
  }, []);
  const count = photos.length;
  const current = count ? photos[turn % count] : undefined;
  const previous = turn > 0 && count > 1 ? photos[(turn - 1) % count] : undefined;
  const msg = messages.length ? messages[turn % messages.length] : undefined;
  const author = msg && data.contacts.find((c) => c.id === msg.contactId)?.name;

  return (
    <div className="rest" data-part={part} role="dialog" aria-modal="true" aria-label="Modo reposo. Toca la pantalla para volver." onClick={onWake}>
      <div className="rest-photos" aria-hidden="true">
        {photos
          .filter((p) => p === current || p === previous)
          .map((p) => (
            <MediaImage key={p.id} src={p.src} alt="" className={`rest-photo${p === current ? ' is-current' : ''}`} />
          ))}
      </div>

      <div className="rest-info">
        <p className="rest-hello">
          {GREETING[part]}
          {data.userName && `, ${data.userName}`}
        </p>
        <p className="rest-clock num">
          <time dateTime={now.toISOString()}>
            <ClockDigits time={time} />
          </time>
          <span className="rest-period">{period}</span>
        </p>
        <p className="rest-date">
          {weekday}, {day}
        </p>
      </div>

      {msg && author && (
        <figure className="rest-msg" key={msg.id}>
          <blockquote>{msg.text}</blockquote>
          <figcaption>
            <Heart size={16} strokeWidth={2} aria-hidden="true" /> {author}
          </figcaption>
        </figure>
      )}

      <button className="rest-hint" onClick={onWake} autoFocus>
        Toca la pantalla para volver
      </button>
    </div>
  );
}
