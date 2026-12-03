/** Fixed set of soft lights: same positions on every render. */
const LIGHTS = (() => {
  let seed = 11;
  const rnd = () => {
    seed = (seed * 16807) % 2147483647;
    return seed / 2147483647;
  };
  return Array.from({ length: 16 }, () => ({
    left: 3 + rnd() * 94,
    size: 4 + rnd() * 6,
    rise: 22 + rnd() * 16, // seconds to cross the screen
    sway: 5 + rnd() * 4, // seconds per side-to-side swing
    delay: -rnd() * 38,
    glow: 0.45 + rnd() * 0.4,
  }));
})();

/**
 * A few small lights rising slowly over the whole screen, like fireflies: the screen is never
 * quite still. Few, slow and faint, so they never pull attention from the content.
 */
export function Fireflies() {
  return (
    <div className="fireflies" aria-hidden="true">
      {LIGHTS.map((l, i) => (
        <span
          key={i}
          className="firefly"
          style={{
            left: `${l.left}%`,
            animationDuration: `${l.rise}s`,
            animationDelay: `${l.delay}s`,
            ['--size' as string]: `${l.size}px`,
            ['--glow' as string]: l.glow,
            ['--sway' as string]: `${l.sway}s`,
          }}
        >
          <i />
        </span>
      ))}
    </div>
  );
}
