import { type Lesson, moved, type Place, problemsOf, type Step } from '@timetable/engine';
import { useMemo, useState } from 'react';
import { lessonName, problemText, timeName } from '../../lib/words.ts';
import type { Page } from '../school/SchoolPage.tsx';
import styles from './Board.module.css';
import { Card, Grid, isOf, Overview, type Who } from './Grid.tsx';
import { useSolver } from './useSolver.ts';

export default function BoardView({ board, change }: Page) {
  const { school } = board;
  const lessons = board.lessons as Lesson[];
  const [chosen, setChosen] = useState('all');
  const [picked, setPicked] = useState<string | null>(null);
  /** The others that had to change with the last card. */
  const [changed, setChanged] = useState<readonly Step[]>([]);
  const { news, start, enough } = useSolver((next) => change({ lessons: next }));

  const problems = useMemo(() => problemsOf(school), [school]);
  const mistakes = useMemo(
    () => (problems.some(({ kind }) => kind === 'missing') ? new Map() : board.mistakes),
    [board, problems],
  );
  const all = [school.classes, school.teachers, school.rooms];
  const kinds = ['class', 'teacher', 'room'] as const;
  const [kind, ...rest] = chosen.split(' ');
  const id = rest.join(' ');
  const known = all[kinds.indexOf(kind as Who['kind'])]?.some((one) => one.id === id);
  const who: Who | null = known ? { kind: kind as Who['kind'], id } : null;

  const hand = lessons.find((one) => one.id === picked) ?? null;
  const places = useMemo(
    () =>
      hand ? new Map(board.placesFor(hand.id).map((place) => [place.slot, place])) : undefined,
    [board, hand],
  );
  const waiting = lessons.filter(({ slot }) => slot === null);
  const placed = lessons.length - waiting.length;

  const show = (next: string) => {
    setChosen(next);
    setChanged([]);
    setPicked(null);
  };
  /** A card from the tray is shown on the board of its class, because it has to go there. */
  const pick = (next: string) => {
    const lesson = lessons.find((one) => one.id === next) as Lesson;
    if (!who || !isOf(board, lesson, who)) {
      setChosen(`class ${board.courseOf(lesson).classes[0]}`);
    }
    setPicked(next === picked ? null : next);
    setChanged([]);
  };
  const put = ({ slot, swap }: Place) => {
    if (!hand) return;
    change({ lessons: moved(lessons, hand.id, slot, swap) });
    setChanged(swap);
    setPicked(null);
  };
  const edit = (what: Partial<Lesson>) => {
    change({ lessons: lessons.map((one) => (one.id === picked ? { ...one, ...what } : one)) });
  };

  if (!school.courses.length) {
    return (
      <section className={styles.empty}>
        <h2>There are no lessons yet.</h2>
        <p>First say who teaches what. You can paste it from a spreadsheet.</p>
        <a href={location.hash.replace('board', 'lists')} className="button">
          Go to the lists
        </a>
      </section>
    );
  }
  const blocked = problems.some(({ kind: one }) => one === 'missing');
  return (
    <section className={styles.view} aria-label="Board">
      <div className={styles.bar}>
        <label className={styles.who}>
          Show
          <select value={who ? chosen : 'all'} onChange={({ target }) => show(target.value)}>
            <option value="all">All classes</option>
            {(['Classes', 'Teachers', 'Rooms'] as const).map(
              (label, i) =>
                (all[i]?.length ?? 0) > 0 && (
                  <optgroup key={label} label={label}>
                    {all[i]?.map((one) => (
                      <option key={one.id} value={`${kinds[i]} ${one.id}`}>
                        {one.name}
                      </option>
                    ))}
                  </optgroup>
                ),
            )}
          </select>
        </label>
        {news ? (
          <div className={styles.work}>
            <progress value={news.share} aria-label="Looking for a timetable" />
            <p>
              {news.clashes > 0
                ? `${news.clashes} clashes left`
                : 'No clash. Now fewer free periods.'}
              {news.attempt > 1 && ` Try ${news.attempt}.`}
            </p>
            <button type="button" className="button quiet" onClick={enough}>
              Good enough
            </button>
          </div>
        ) : (
          <button
            type="button"
            className="button"
            disabled={blocked}
            onClick={() => {
              setPicked(null);
              setChanged([]);
              start(school, lessons);
            }}
          >
            {placed ? 'Make it again' : 'Make the timetable'}
          </button>
        )}
      </div>
      {problems.length > 0 && (
        <div role="alert" className={styles.problems}>
          <h3>This cannot work for everybody:</h3>
          <ul>
            {problems.map((one) => (
              <li key={JSON.stringify(one)}>{problemText(school, one)}</li>
            ))}
          </ul>
        </div>
      )}
      {mistakes.size > 0 && (
        <p role="alert" className={styles.problems}>
          {mistakes.size} cards clash:{' '}
          {[...mistakes.keys()]
            .slice(0, 4)
            .map((one) => {
              const lesson = lessons.find((it) => it.id === one) as Lesson;
              return `${lessonName(board, lesson)}, ${timeName(school, lesson.slot as number)}`;
            })
            .join('; ')}
          .
        </p>
      )}
      {hand && (
        <div className={styles.hand}>
          <p aria-live="polite">
            <strong>{lessonName(board, hand)}</strong>{' '}
            {hand.slot === null ? 'has no place.' : `is on ${timeName(school, hand.slot)}.`} Choose
            a new place.
          </p>
          {hand.slot !== null && (
            <>
              <button type="button" onClick={() => edit({ fixed: !hand.fixed })}>
                {hand.fixed ? 'Unpin' : 'Pin it here'}
              </button>
              <button type="button" onClick={() => edit({ slot: null, fixed: false })}>
                Take it off
              </button>
            </>
          )}
          <button type="button" onClick={() => setPicked(null)}>
            Close
          </button>
        </div>
      )}
      {changed.length > 0 && !hand && (
        <div role="status" className={styles.changed}>
          <p>To make room, these changed as well:</p>
          <ul>
            {changed.map(({ id: one, slot }) => {
              const lesson = lessons.find((it) => it.id === one);
              return (
                <li key={one}>
                  {lesson && lessonName(board, lesson)}: now {timeName(school, slot)}
                </li>
              );
            })}
          </ul>
          <button type="button" className="button quiet" onClick={() => setChanged([])}>
            Fine
          </button>
        </div>
      )}
      <div className={styles.frame}>
        {who ? (
          <Grid
            board={board}
            who={who}
            mistakes={new Set(mistakes.keys())}
            picked={picked}
            {...(places && { places })}
            onPick={pick}
            onPlace={put}
          />
        ) : (
          <Overview board={board} onOpen={(one) => show(`class ${one}`)} />
        )}
      </div>
      {hand && places && ![...places.values()].some(({ can }) => can !== 'no') && (
        <p className={styles.problems}>
          There is no other place for it in this week. In the free periods you can read why. Pin
          what has to stay, and make the timetable again.
        </p>
      )}
      {waiting.length > 0 && placed > 0 && (
        <div className={styles.tray}>
          <h3>{waiting.length} without a place</h3>
          <div>
            {waiting.map((lesson) => (
              <Card
                key={lesson.id}
                board={board}
                lesson={lesson}
                who="room"
                picked={picked === lesson.id}
                onPick={pick}
              />
            ))}
          </div>
        </div>
      )}
    </section>
  );
}
