import { type School, type Slot, slotOf } from '@timetable/engine';
import { useState } from 'react';
import { timeName } from '../../lib/words.ts';
import styles from './Lists.module.css';

/** Periods in which a teacher cannot teach, for teachers who come on some days only. */
export default function AwayTimes({
  school,
  onChange,
}: {
  school: School;
  onChange: (teachers: School['teachers']) => void;
}) {
  const { teachers, days } = school;
  const [chosen, setChosen] = useState('');
  const teacher = teachers.find(({ id }) => id === chosen) ?? teachers[0];
  if (!teacher) return null;
  const { id, name, away } = teacher;
  const set = (slots: readonly Slot[], gone: boolean) => {
    const rest = away.filter((slot) => !slots.includes(slot));
    const next = gone ? [...rest, ...slots].sort((a, b) => a - b) : rest;
    onChange(teachers.map((one) => (one.id === id ? { ...one, away: next } : one)));
  };
  const rows = Math.max(...days.map(({ periods }) => periods));
  const others = teachers.filter((one) => one.away.length && one.id !== id);
  return (
    <>
      <label className={styles.teacher}>
        Teacher
        <select value={id} onChange={({ target }) => setChosen(target.value)}>
          {teachers.map((one) => (
            <option key={one.id} value={one.id}>
              {one.name}
              {one.away.length ? ` (${one.away.length} away)` : ''}
            </option>
          ))}
        </select>
      </label>
      <p id="away">Tap a period in which {name} is not in school, or the name of a whole day.</p>
      <div className={styles.scroll}>
        <table className={styles.away} aria-describedby="away">
          <thead>
            <tr>
              <td />
              {days.map((day, d) => {
                const all = Array.from({ length: day.periods }, (_, p) => slotOf(d, p));
                const gone = all.every((slot) => away.includes(slot));
                return (
                  <th key={day.name} scope="col">
                    <button type="button" aria-pressed={gone} onClick={() => set(all, !gone)}>
                      {day.name}
                    </button>
                  </th>
                );
              })}
            </tr>
          </thead>
          <tbody>
            {Array.from({ length: rows }, (_, p) => (
              <tr key={slotOf(0, p)}>
                <th scope="row">{p + 1}</th>
                {days.map((day, d) => {
                  if (p >= day.periods) return <td key={day.name} />;
                  const slot = slotOf(d, p);
                  const gone = away.includes(slot);
                  return (
                    <td key={day.name}>
                      <button
                        type="button"
                        aria-pressed={gone}
                        aria-label={`${gone ? 'Away' : 'Here'} on ${timeName(school, slot)}`}
                        onClick={() => set([slot], !gone)}
                      >
                        {gone ? 'Away' : 'Here'}
                      </button>
                    </td>
                  );
                })}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {others.length > 0 && <p>Also away at times: {others.map((one) => one.name).join(', ')}.</p>}
    </>
  );
}
