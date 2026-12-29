import type { Board } from '@timetable/engine';
import { useState } from 'react';
import { Grid, type Who } from '../board/Grid.tsx';
import styles from './Print.module.css';

const KINDS = { class: 'Each class', teacher: 'Each teacher', room: 'Each room' } as const;

/** One page for each class, teacher or room. */
export default function Print({ board }: { board: Board }) {
  const { school } = board;
  const [kind, setKind] = useState<Who['kind']>('class');
  const all = { class: school.classes, teacher: school.teachers, room: school.rooms };
  return (
    <section className={styles.print}>
      <div className={styles.ask}>
        <label>
          A page for
          <select value={kind} onChange={({ target }) => setKind(target.value as Who['kind'])}>
            {(Object.keys(KINDS) as Who['kind'][]).map((one) => (
              <option key={one} value={one} disabled={!all[one].length}>
                {KINDS[one]}
              </option>
            ))}
          </select>
        </label>
        <button
          type="button"
          className="button"
          disabled={!all[kind].length}
          onClick={() => print()}
        >
          Print {all[kind].length} pages, or save as PDF
        </button>
      </div>
      {all[kind].map(({ id, name }) => (
        <article key={id} className={styles.page}>
          <h2>{name}</h2>
          <p>{school.name}</p>
          <Grid board={board} who={{ kind, id }} />
        </article>
      ))}
    </section>
  );
}
