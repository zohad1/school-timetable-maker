import { type School, solve } from '@timetable/engine';
import { schoolOf } from '@timetable/engine/example';
import { type ChangeEvent, useEffect, useState } from 'react';
import { addSchool, listSchools, type Saved } from '../../lib/store.ts';
import styles from './Home.module.css';

/** The heading as cards on the board. */
const CARDS = [
  ['Mathematics', 1, 1, 1],
  ['Art', 6, 3, 1],
  ['English', 2, 4, 1],
  ['Sports', 4, 1, 2],
  ['Science', 5, 2, 2],
  ['History', 3, 4, 2],
  ['Music', 7, 2, 3],
  ['Biology', 8, 3, 3],
] as const;

const empty: School = {
  name: 'My school',
  days: ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday'].map((name) => ({
    name,
    periods: 8,
  })),
  breaks: [4],
  teachers: [],
  classes: [],
  rooms: [],
  courses: [],
};

/** Looks if a file is one that this page made. */
function readBackup(text: string): Pick<Saved, 'school' | 'lessons'> | null {
  try {
    const { school, lessons } = JSON.parse(text);
    const lists = [school.days, school.breaks, school.teachers, school.classes, school.rooms];
    const fine = [...lists, school.courses, lessons].every(Array.isArray);
    return fine && typeof school.name === 'string' ? { school, lessons } : null;
  } catch {
    return null;
  }
}

export default function Home() {
  const [schools, setSchools] = useState<Saved[]>([]);
  const [failed, setFailed] = useState(false);
  useEffect(() => {
    listSchools().then(setSchools, () => undefined);
  }, []);

  const begin = async (school: School, tab: string, lessons: Saved['lessons'] = []) => {
    location.hash = `#/${await addSchool(school, lessons)}/${tab}`;
  };
  const example = () => {
    const school = schoolOf(3, 12);
    return begin(school, 'board', solve(school, [], 400_000).lessons);
  };
  const open = async ({ target }: ChangeEvent<HTMLInputElement>) => {
    const text = await target.files?.[0]?.text();
    target.value = '';
    const backup = text === undefined ? null : readBackup(text);
    setFailed(!backup);
    if (backup) await begin(backup.school, 'board', backup.lessons);
  };

  return (
    <main className={styles.home}>
      <section className={styles.top}>
        <div className={styles.text}>
          <p className={styles.name}>School Timetable Maker</p>
          <h1>A week for the whole school, in seconds.</h1>
          <p>
            Paste the list of who teaches what. You get a timetable for each class and each teacher,
            without a clash. Move cards by hand, and find who covers when somebody is ill.
          </p>
          <div className={styles.ways}>
            <button type="button" className="button" onClick={() => void begin(empty, 'lists')}>
              Start with your school
            </button>
            <button type="button" className="button quiet" onClick={() => void example()}>
              Look at an example
            </button>
          </div>
        </div>
        <div className={styles.board} aria-hidden="true">
          {CARDS.map(([subject, colour, column, row]) => (
            <span
              key={subject}
              style={{ gridArea: `${row} / ${column}`, background: `var(--card-${colour})` }}
            >
              {subject}
            </span>
          ))}
        </div>
      </section>
      {schools.length > 0 && (
        <section>
          <h2>Your schools</h2>
          <ul className={styles.schools}>
            {schools.map(({ id, school, changed }) => (
              <li key={id}>
                <a href={`#/${id}/board`}>
                  <strong>{school.name}</strong>
                  <span>
                    {school.classes.length} classes, changed{' '}
                    {new Date(changed).toLocaleDateString(undefined, { dateStyle: 'medium' })}
                  </span>
                </a>
              </li>
            ))}
          </ul>
        </section>
      )}
      <footer className={styles.foot}>
        <p>No account. The names of teachers and classes stay in this browser.</p>
        <label className={styles.file}>
          Open a saved file
          <input type="file" accept=".json" className="hidden" onChange={(e) => void open(e)} />
        </label>
        {failed && <p role="alert">This file was not made here, or it is damaged.</p>}
      </footer>
    </main>
  );
}
