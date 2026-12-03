/**
 * "7:51" with a colon that breathes slowly and digits that fade in when the minute changes,
 * instead of jumping. The text read by screen readers is unchanged.
 */
export function ClockDigits({ time }: { time: string }) {
  const [h, m] = time.split(':');
  return (
    <span className="clock-digits" key={time}>
      {h}
      <span className="clock-colon">:</span>
      {m}
    </span>
  );
}
