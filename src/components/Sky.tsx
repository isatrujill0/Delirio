import type { PartOfDay } from '../services/time';

const PARTS: PartOfDay[] = ['madrugada', 'mañana', 'tarde', 'noche'];

/** Fixed star field: same positions on every render, spread over the upper part of the screen. */
const STARS = (() => {
  let seed = 7;
  const rnd = () => {
    seed = (seed * 16807) % 2147483647;
    return seed / 2147483647;
  };
  return Array.from({ length: 46 }, (_, i) => ({
    x: rnd() * 100,
    y: rnd() * 62,
    r: rnd() < 0.18 ? 1.6 : rnd() < 0.5 ? 1.1 : 0.75,
    group: i % 3,
  }));
})();

/**
 * The sky behind the whole device follows the time of day: a warm dawn in the morning, a rosy
 * lavender afternoon, a deeper night with stars. Layers cross-fade slowly when the part of the day
 * changes, so the patient can feel the hour without reading it.
 */
export function Sky({ part }: { part: PartOfDay }) {
  const starry = part === 'noche' || part === 'madrugada';
  return (
    <div className="sky" data-part={part} aria-hidden="true">
      {PARTS.map((p) => (
        <div key={p} className={`sky-layer sky-${p === 'mañana' ? 'manana' : p}`} data-on={p === part} />
      ))}
      <div className="aurora">
        <i className="aurora-a" />
        <i className="aurora-b" />
        <i className="aurora-c" />
      </div>
      <div className="sky-glow" />
      <svg className="sky-stars" data-on={starry} viewBox="0 0 100 100" preserveAspectRatio="none">
        {[0, 1, 2].map((g) => (
          <g key={g} className={`stars-${g}`}>
            {STARS.filter((s) => s.group === g).map((s, i) => (
              <ellipse key={i} cx={s.x} cy={s.y} rx={s.r * 0.09} ry={s.r * 0.14} />
            ))}
          </g>
        ))}
      </svg>
    </div>
  );
}
