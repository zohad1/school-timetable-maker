import { type Board, type Lesson, periodOf, type School } from '@timetable/engine';
import { useMemo, useState } from 'react';
import { classNames, roomName, teacherName } from '../../lib/words.ts';
import styles from './Cover.module.css';

const KNOWS = {
  subject: 'teaches this subject',
  class: 'knows the class',
  nothing: 'free then',
} as const;
const SHOWN = 6;

/** Monday is the first day for dates, too, but Date begins with Sunday. */
const today = ({ days }: School) => {
  const name = new Date().toLocaleDateString('en', { weekday: 'long' });
  return Math.max(
    0,
    days.findIndex((day) => day.name === name),
  );
};
const periodText = ({ slot, length }: Lesson) => {
  const first = periodOf(slot as number) + 1;
  return length === 2 ? `Periods ${first} and ${first + 1}` : `Period ${first}`;
};

/** Who stands in for a teacher who is not there today. */
export default function Cover({ board }: { board: Board }) {
  const { school } = board;
  const [ill, setIll] = useState('');
  const [day, setDay] = useState(() => today(school));
  const [chosen, setChosen] = useState<Record<string, string>>({});
  const [copied, setCopied] = useState(false);
  const covers = useMemo(() => (ill ? board.coversFor(ill, day) : []), [board, ill, day]);

  /** The best one who is not already standing in at the same time. */
  const plan = useMemo(() => {
    const busy = new Set<string>();
    return covers.map(({ lesson, teachers }) => {
      const its = Array.from({ length: lesson.length }, (_, k) => (lesson.slot as number) + k);
      const free = teachers.filter(({ id }) => !its.some((slot) => busy.has(`${id} ${slot}`)));
      // Not always the same one, if there are others who fit as well.
      const often = (id: string) => [...busy].filter((key) => key.startsWith(`${id} `)).length;
      const best = [...free].sort((a, b) => often(a.id) - often(b.id))[0];
      const wanted = chosen[lesson.id];
      const id = free.some((one) => one.id === wanted) ? wanted : best?.id;
      if (id) for (const slot of its) busy.add(`${id} ${slot}`);
      return { lesson, free, id };
    });
  }, [covers, chosen]);

  const text = [
    `${school.days[day]?.name}: ${teacherName(school, ill)} is not here.`,
    ...plan.map(({ lesson, id }) => {
      const { subject, classes, room } = board.courseOf(lesson);
      const where = room ? `, ${roomName(school, room)}` : '';
      const who = id ? teacherName(school, id) : 'nobody is free';
      return `${periodText(lesson)}, ${classNames(school, classes)}, ${subject}${where}: ${who}`;
    }),
  ].join('\n');
  const share = async () => {
    try {
      if (navigator.share) return await navigator.share({ text });
      await navigator.clipboard.writeText(text);
      setCopied(true);
    } catch {
      // Closed without sharing.
    }
  };
  const restart = () => {
    setChosen({});
    setCopied(false);
  };

  if (!board.lessons.some(({ slot }) => slot !== null)) {
    return (
      <section className={styles.cover}>
        <h2>There is no timetable yet.</h2>
        <p>Make one on the board first. Then this page knows who is free.</p>
      </section>
    );
  }
  return (
    <section className={styles.cover}>
      <h2>Who is not here?</h2>
      <div className={styles.ask}>
        <label>
          Teacher
          <select
            value={ill}
            onChange={({ target }) => {
              setIll(target.value);
              restart();
            }}
          >
            <option value="">Choose</option>
            {school.teachers.map(({ id, name }) => (
              <option key={id} value={id}>
                {name}
              </option>
            ))}
          </select>
        </label>
        <label>
          Day
          <select
            value={day}
            onChange={({ target }) => {
              setDay(Number(target.value));
              restart();
            }}
          >
            {school.days.map(({ name }, i) => (
              <option key={name} value={i}>
                {name}
              </option>
            ))}
          </select>
        </label>
      </div>
      {ill && !plan.length && (
        <p>
          {teacherName(school, ill)} has no lessons on {school.days[day]?.name}.
        </p>
      )}
      {plan.length > 0 && (
        <>
          <ol className={styles.plan}>
            {plan.map(({ lesson, free, id }) => {
              const { subject, classes } = board.courseOf(lesson);
              return (
                <li key={lesson.id}>
                  <h3>
                    {periodText(lesson)}: {subject}, {classNames(school, classes)}
                  </h3>
                  {free.length ? (
                    <fieldset>
                      <legend className="hidden">Who takes {periodText(lesson)}?</legend>
                      {[...free]
                        .sort((a, b) => Number(b.id === id) - Number(a.id === id))
                        .slice(0, SHOWN)
                        .map(({ id: one, knows, lessons }) => (
                          <label key={one}>
                            <input
                              type="radio"
                              name={lesson.id}
                              checked={one === id}
                              onChange={() => {
                                setChosen({ ...chosen, [lesson.id]: one });
                                setCopied(false);
                              }}
                            />
                            <span>
                              <strong>{teacherName(school, one)}</strong> {KNOWS[knows]},{' '}
                              {lessons ? `${lessons} own that day` : 'no own lessons that day'}
                            </span>
                          </label>
                        ))}
                    </fieldset>
                  ) : (
                    <p>Nobody is free then. Two classes have to go together.</p>
                  )}
                </li>
              );
            })}
          </ol>
          <div className={styles.send}>
            <pre>{text}</pre>
            <button type="button" className="button" onClick={() => void share()}>
              {copied ? 'Copied' : 'Send it to the teachers'}
            </button>
          </div>
        </>
      )}
    </section>
  );
}
