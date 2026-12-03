import { useEffect, useRef, useState } from 'react';
import { Heart, MapPin, MessageCircle, CalendarClock, Pill, Sparkles } from 'lucide-react';
import { useAppData } from '../hooks/useAppData';
import { unreadFromFamily } from '../services/messages';
import { useUI } from '../hooks/useUI';
import { useNow } from '../hooks/useNow';
import { clock, longDate, partOfDay, hmToLabel, relativeDay } from '../services/time';
import { nextDose, orderProcedures } from '../services/care';
import { MediaImage, DemoTag } from '../components/Media';
import { Sheet } from '../components/Sheet';
import { WeatherArt } from '../components/WeatherArt';
import { ClockDigits } from '../components/ClockDigits';

const GREETING = { madrugada: 'Hola', mañana: 'Buenos días', tarde: 'Buenas tardes', noche: 'Buenas noches' } as const;

function Greeting() {
  const { data } = useAppData();
  const now = useNow();
  const { weekday, day } = longDate(now);
  const { time, period } = clock(now);
  return (
    <section className="home-hello" aria-label="Saludo, fecha y hora">
      <h1 className="hello">
        {GREETING[partOfDay(now.getHours())]},{data.userName && <span className="hello-name"> {data.userName}</span>}
      </h1>
      <p className="hello-date">
        hoy es {weekday},<br />
        {day}.
      </p>
      <p className="clock num" aria-live="off">
        <time dateTime={now.toISOString()}>
          <ClockDigits time={time} />
        </time>
        <span className="clock-period">{period}</span>
      </p>
    </section>
  );
}

const WHISPER_EVERY_MS = 40_000;

/** Short, warm lines for each part of the day. */
const ENCOURAGEMENT: Record<ReturnType<typeof partOfDay>, string[]> = {
  madrugada: ['Es de madrugada. Está bien volver a dormir.', 'Todo está tranquilo. Tu equipo está cerca.', 'Respira despacio. Aquí estás a salvo.'],
  mañana: ['Un nuevo día empieza. Vas a tu ritmo.', 'Cada día es un paso más.', 'Hoy también hay personas pensando en ti.', 'Respira hondo y suelta el aire despacio.'],
  tarde: ['Buen momento para escuchar música suave.', 'Descansar también es avanzar.', 'Tu familia está contigo, aunque no la veas.', 'Lo estás haciendo muy bien.'],
  noche: ['Ya es de noche. Es hora de descansar.', 'Hoy hiciste suficiente. Puedes descansar.', 'Cierra los ojos un momento y respira.', 'Mañana será otro día.'],
};

/**
 * A line under the clock that changes every so often with a slow fade: a warm phrase for the time
 * of day, alternating with the latest words from the family. Inicio never looks quite the same.
 */
function Whisper() {
  const { data } = useAppData();
  const now = useNow();
  const [turn, setTurn] = useState(0);
  useEffect(() => {
    const id = window.setInterval(() => document.visibilityState === 'visible' && setTurn((t) => t + 1), WHISPER_EVERY_MS);
    return () => window.clearInterval(id);
  }, []);
  const phrases = ENCOURAGEMENT[partOfDay(now.getHours())];
  const family = data.messages
    .filter((m) => m.from === 'contacto' && m.kind === 'texto' && m.text.trim())
    .sort((a, b) => b.createdAt - a.createdAt)
    .slice(0, 5)
    .map((m) => ({ id: m.id, text: m.text, who: data.contacts.find((c) => c.id === m.contactId)?.name }))
    .filter((m) => m.who);
  // Odd turns show family words (when there are any); even turns show a phrase.
  const fromFamily = turn % 2 === 1 && family.length > 0;
  const line = fromFamily ? family[Math.floor(turn / 2) % family.length] : { id: `f-${turn}`, text: phrases[Math.floor(turn / 2) % phrases.length], who: undefined };
  return (
    <p className="whisper" key={line.id + turn} aria-live="off">
      {line.who ? (
        <>
          <Heart size={18} strokeWidth={2} aria-hidden="true" className="whisper-icon" />
          <span>
            <strong>{line.who}:</strong> {line.text}
          </span>
        </>
      ) : (
        <>
          <Sparkles size={18} strokeWidth={1.8} aria-hidden="true" className="whisper-icon" />
          <span>{line.text}</span>
        </>
      )}
    </p>
  );
}

function NextUp() {
  const { data } = useAppData();
  const { go } = useUI();
  const now = useNow();
  const dose = nextDose(data.treatments, now);
  const proc = orderProcedures(data.procedures).pending.find((p) => new Date(p.date).getTime() >= now.getTime());
  return (
    <div className="quick-row">
      {proc && (
        <button className="chip" onClick={() => go('cuidado', 'procedimientos')}>
          <CalendarClock strokeWidth={1.75} />
          <span>
            <small>Próximo{proc.demo && ' · ejemplo'}</small>
            {proc.name} · {relativeDay(new Date(proc.date), now).toLowerCase()} {hmToLabel(proc.date.slice(11, 16))}
          </span>
        </button>
      )}
      {dose && !proc && (
        <button className="chip" onClick={() => go('cuidado', 'tratamiento')}>
          <Pill strokeWidth={1.75} />
          <span>
            <small>Tratamiento{dose.treatments.some((t) => t.demo) && ' · ejemplo'}</small>
            {dose.treatments.map((t) => t.name).join(' y ')} · {hmToLabel(dose.time)}
          </span>
        </button>
      )}
    </div>
  );
}

const PHOTO_EVERY_MS = 25_000;

/** Family photos take turns on the home card, cross-fading slowly; a new message makes the card glow. */
function FamilyCard() {
  const { data } = useAppData();
  const photos = data.photos.filter((p) => p.src);
  const [turn, setTurn] = useState(0);
  const count = photos.length;
  useEffect(() => {
    if (count < 2) return;
    const id = window.setInterval(() => {
      if (document.visibilityState !== 'visible') return;
      setTurn((t) => t + 1);
    }, PHOTO_EVERY_MS);
    return () => window.clearInterval(id);
  }, [count]);
  const current = count ? photos[turn % count] : undefined;
  // The photo that was showing stays underneath while the new one fades in over it.
  const previous = turn > 0 && count > 1 ? photos[(turn - 1) % count] : undefined;

  // A notice only: the card is not tappable. Messages are opened from Mi gente.
  const unread = unreadFromFamily(data.messages).sort((x, y) => y.createdAt - x.createdAt);
  const names = [...new Set(unread.map((m) => data.contacts.find((c) => c.id === m.contactId)?.name).filter(Boolean))] as string[];
  const notice =
    unread.length === 0 ? null : names.length === 1 ? `${unread.length === 1 ? 'Mensaje nuevo' : `${unread.length} mensajes nuevos`} de ${names[0]}` : `Mensajes nuevos de ${names.slice(0, -1).join(', ')} y ${names[names.length - 1]}`;

  // Glow for a few seconds when a new family message arrives while the screen is open.
  const [glow, setGlow] = useState(false);
  const lastUnread = useRef(unread.length);
  useEffect(() => {
    const grew = unread.length > lastUnread.current;
    lastUnread.current = unread.length;
    if (!grew) return;
    setGlow(true);
    const id = window.setTimeout(() => setGlow(false), 4500);
    return () => window.clearTimeout(id);
  }, [unread.length]);

  return (
    <div className="home-right">
      <article className={`family-card${glow ? ' family-card-glow' : ''}`} aria-label="Tu familia">
        {/* Kept in album order (never moved in the DOM) so the slow zoom of the outgoing photo does not restart. */}
        {photos
          .filter((p) => p === current || p === previous)
          .map((p) => (
            <MediaImage
              key={p.id}
              src={p.src}
              alt={p === current ? (p.caption ? `Foto: ${p.caption}` : 'Foto de tu familia') : ''}
              className={`family-photo family-photo-in kenburns${p === current ? ' is-current' : ''}`}
            />
          ))}
        {!current && <MediaImage src={undefined} alt="Foto de tu familia" className="family-photo" />}
        <span className="family-label">
          <Heart size={16} strokeWidth={2} aria-hidden="true" /> {current === photos[0] || !current?.caption ? 'Tu familia' : current.caption}
        </span>
      </article>
      {notice && (
        <p className={`family-notice glass${glow ? ' family-notice-new' : ''}`}>
          <span className="family-notice-icon" aria-hidden="true">
            <MessageCircle size={24} strokeWidth={1.8} />
          </span>
          <span>
            <strong>{notice}</strong>
            <small>Ábrelos en Mi gente</small>
          </span>
        </p>
      )}
    </div>
  );
}

export function HomePage() {
  const { data } = useAppData();
  const { go, openPanel } = useUI();
  const [info, setInfo] = useState<'lugar' | 'clima' | null>(null);
  const w = data.weather;

  return (
    <div className="page home">
      <div className="home-left">
        <Greeting />
        <Whisper />
        <NextUp />
      </div>
      <FamilyCard />
      <div className="home-tiles">
        <button className="tile" onClick={() => setInfo('lugar')}>
          <MapPin strokeWidth={1.6} className="tile-icon" />
          <span>{data.location}</span>
        </button>
        <button className="tile" onClick={() => go('cuidado')}>
          <Heart strokeWidth={1.6} className="tile-icon" />
          <span>Estás recibiendo atención y cuidado.</span>
          <span className="pulse-dot" aria-hidden="true" />
        </button>
        <button className="tile tile-weather" onClick={() => setInfo('clima')} aria-label={`Clima de ejemplo: ${w.city}, ${w.tempC} grados, ${w.condition}`}>
          <WeatherArt condition={w.condition} />
          <span className="weather-text">
            <strong>{w.city}</strong>
            <span className="weather-temp num">
              {w.tempC}
              <small>°C</small>
            </span>
            <small>{w.condition}</small>
          </span>
          <DemoTag label="Ejemplo" />
        </button>
      </div>

      {info === 'lugar' && (
        <Sheet title="Dónde estás" onClose={() => setInfo(null)}>
          <div className="info-sheet">
            <MapPin size={44} strokeWidth={1.5} />
            <p className="lead">{data.location}</p>
            <p>Estás en una unidad de cuidados donde un equipo de salud te acompaña día y noche. Si te sientes confundido, puedes volver a esta pantalla en cualquier momento.</p>
            <button className="btn btn-ghost" onClick={() => { setInfo(null); openPanel('ajustes'); }}>
              Cambiar este texto en Configuración
            </button>
          </div>
        </Sheet>
      )}
      {info === 'clima' && (
        <Sheet title="Clima" onClose={() => setInfo(null)}>
          <div className="info-sheet">
            <WeatherArt condition={w.condition} />
            <p className="lead">
              {w.city}: {w.tempC} °C, {w.condition.toLowerCase()}.
            </p>
            <p>
              <strong>Este es un dato de ejemplo, no un pronóstico real.</strong> SYNK no está conectado a un servicio meteorológico. Tu familia puede actualizarlo desde Configuración.
            </p>
            <button className="btn btn-ghost" onClick={() => { setInfo(null); openPanel('ajustes'); }}>
              Editar el clima
            </button>
          </div>
        </Sheet>
      )}
    </div>
  );
}
