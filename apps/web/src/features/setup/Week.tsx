import type { School } from '@timetable/engine';
import styles from './Lists.module.css';

const MOST = 12;
const NAMES = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'];

/** Which days have school, how long they are, and after which periods there is a break. */
export default function Week({
  school,
  onChange,
}: {
  school: School;
  onChange: (what: Pick<School, 'days' | 'breaks'>) => void;
}) {
  const { days, breaks } = school;
  // Days keep their order. A day that is added comes to its place in the week.
  const set = (name: string, periods: number) => {
    const known = new Map(days.map((day) => [day.name, day]));
    if (periods) known.set(name, { name, periods });
    else known.delete(name);
    const next = NAMES.flatMap((one) => {
      const day = known.get(one);
      return day ? [day] : [];
    });
    if (next.length) onChange({ days: next, breaks });
  };
  const longest = Math.max(...days.map(({ periods }) => periods));
  const turn = (period: number) =>
    onChange({
      days,
      breaks: breaks.includes(period)
        ? breaks.filter((one) => one !== period)
        : [...breaks, period].sort((a, b) => a - b),
    });
  return (
    <>
      <div className={styles.week}>
        {NAMES.map((name) => (
          <label key={name}>
            {name}
            <select
              value={days.find((day) => day.name === name)?.periods ?? 0}
              onChange={({ target }) => set(name, Number(target.value))}
            >
              <option value={0}>No school</option>
              {Array.from({ length: MOST }, (_, i) => (
                <option key={`${i + 1}`} value={i + 1}>
                  {i + 1} {i ? 'periods' : 'period'}
                </option>
              ))}
            </select>
          </label>
        ))}
      </div>
      <fieldset className={styles.breaks}>
        <legend>A long break after period</legend>
        {Array.from({ length: Math.max(0, longest - 1) }, (_, i) => i + 1).map((period) => (
          <label key={period}>
            <input
              type="checkbox"
              checked={breaks.includes(period)}
              onChange={() => turn(period)}
            />
            {period}
          </label>
        ))}
      </fieldset>
    </>
  );
}
