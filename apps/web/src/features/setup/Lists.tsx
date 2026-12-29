import { type Mistake, readTable, type School, writeTable } from '@timetable/engine';
import { useState } from 'react';
import { mistakeText } from '../../lib/words.ts';
import type { Page } from '../school/SchoolPage.tsx';
import AwayTimes from './AwayTimes.tsx';
import styles from './Lists.module.css';
import Week from './Week.tsx';

const HINT = `7A\tMathematics\tAmna Tariq\t6
7A\tScience\tOmar Farooq\t5\t1\tLaboratory
7A + 7B\tSports\tRosa Marin\t2`;

interface Props extends Page {
  next: string;
  onSave: () => void;
  onRemove: () => void;
}

/** All that has to be known before there can be a timetable. */
export default function Lists({ board, change, next, onSave, onRemove }: Props) {
  const { school } = board;
  const [text, setText] = useState(() => (school.courses.length ? writeTable(school) : ''));
  const [mistakes, setMistakes] = useState<Mistake[]>([]);
  const [used, setUsed] = useState(false);
  const [sure, setSure] = useState(false);

  const use = () => {
    const { lists, mistakes: found } = readTable(text, school);
    setMistakes(found);
    setUsed(true);
    change({ school: { ...school, ...lists } });
  };
  const setSchool = (what: Partial<School>) => change({ school: { ...school, ...what } });

  return (
    <div className={styles.lists}>
      <section>
        <h2>1. The week</h2>
        <Week school={school} onChange={setSchool} />
      </section>
      <section>
        <h2>2. Who teaches what</h2>
        <p id="how">
          One line for each subject of a class: class, subject, teacher, periods a week. If needed,
          also the number of double lessons and a shared room. Copy the columns from a spreadsheet
          and paste them here.
        </p>
        <textarea
          aria-label="Who teaches what"
          aria-describedby="how"
          spellCheck={false}
          rows={12}
          value={text}
          placeholder={HINT}
          onChange={({ target }) => {
            setText(target.value);
            setUsed(false);
          }}
        />
        <div className={styles.ways}>
          <button type="button" className="button" disabled={!text.trim()} onClick={use}>
            Use this list
          </button>
          {used && (
            <p role="status">
              {school.courses.length} lines, {school.classes.length} classes,{' '}
              {school.teachers.length} teachers. <a href={next}>Go to the board</a>
            </p>
          )}
        </div>
        {used && mistakes.length > 0 && (
          <div role="alert" className={styles.mistakes}>
            <h3>These lines were left out:</h3>
            <ul>
              {mistakes.map((one) => (
                <li key={one.line}>{mistakeText(one)}</li>
              ))}
            </ul>
          </div>
        )}
      </section>
      {school.teachers.length > 0 && (
        <section>
          <h2>3. When teachers are not in school</h2>
          <AwayTimes school={school} onChange={(teachers) => setSchool({ teachers })} />
        </section>
      )}
      <section>
        <h2>Keep it</h2>
        <p>
          This school is only in this browser. Save it as a file to have a copy, or to go on with it
          on another computer.
        </p>
        <div className={styles.ways}>
          <button type="button" className="button quiet" onClick={onSave}>
            Save as a file
          </button>
          {sure ? (
            <>
              <button type="button" className="button" onClick={onRemove}>
                Yes, delete it for good
              </button>
              <button type="button" className="button quiet" onClick={() => setSure(false)}>
                No
              </button>
            </>
          ) : (
            <button type="button" className="button quiet" onClick={() => setSure(true)}>
              Delete this school
            </button>
          )}
        </div>
      </section>
    </div>
  );
}
