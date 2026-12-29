import { type Board, dayOf, type Lesson, type Place, type Slot, slotOf } from '@timetable/engine';
import {
  classNames,
  colourOf,
  lessonName,
  reasonText,
  roomName,
  teacherName,
  timeName,
} from '../../lib/words.ts';
import styles from './Board.module.css';

export type Who = { kind: 'class' | 'teacher' | 'room'; id: string };

export const isOf = (board: Board, lesson: Lesson, { kind, id }: Who) => {
  const course = board.courseOf(lesson);
  if (kind === 'class') return course.classes.includes(id);
  return (kind === 'teacher' ? course.teacher : course.room) === id;
};

interface CardProps {
  board: Board;
  lesson: Lesson;
  who: Who['kind'];
  wrong?: boolean;
  picked?: boolean;
  onPick?: ((id: string) => void) | undefined;
}

/** What is not known from the heading of the page: a class sees its teacher, a teacher the class. */
export function Card({ board, lesson, who, wrong, picked, onPick }: CardProps) {
  const { school } = board;
  const { subject, teacher, classes, room } = board.courseOf(lesson);
  const small = [
    who === 'teacher' ? null : teacherName(school, teacher),
    who === 'class' && classes.length === 1 ? null : classNames(school, classes),
    room && who !== 'room' ? roomName(school, room) : null,
  ].filter(Boolean);
  const inside = (
    <>
      <strong>{subject}</strong>
      <span className={styles.body}>
        {small.map((text) => (
          <span key={text}>{text}</span>
        ))}
        {wrong && <b>Clash</b>}
        {lesson.fixed && <i>Pinned</i>}
      </span>
    </>
  );
  const props = {
    className: styles.card,
    style: { '--card': colourOf(school, subject) } as object,
  };
  if (!onPick) return <div {...props}>{inside}</div>;
  return (
    <button
      type="button"
      {...props}
      aria-pressed={picked}
      data-wrong={wrong || undefined}
      onClick={() => onPick(lesson.id)}
    >
      {inside}
    </button>
  );
}

interface GridProps {
  board: Board;
  who: Who;
  mistakes?: ReadonlySet<string>;
  /** The card in the hand, and where it could go. */
  picked?: string | null;
  places?: ReadonlyMap<Slot, Place>;
  onPick?: (id: string) => void;
  onPlace?: (place: Place) => void;
}

/** The week of a class, a teacher or a room. */
export function Grid({ board, who, mistakes, picked, places, onPick, onPlace }: GridProps) {
  const { school } = board;
  const rows = Math.max(...school.days.map(({ periods }) => periods));
  const away =
    who.kind === 'teacher' ? school.teachers.find(({ id }) => id === who.id)?.away : undefined;

  const spot = (place: Place, others: readonly Lesson[]) => {
    const time = timeName(school, place.slot);
    if (place.can === 'no') {
      const why = place.reasons.map((one) => reasonText(board, one)).join(' ');
      return others.length ? null : <span className={styles.no}>{why}</span>;
    }
    const [first, ...more] = place.swap;
    const other = first && board.lessons.find(({ id }) => id === first.id);
    const what = !other
      ? 'Put here'
      : more.length
        ? `Put here, ${place.swap.length} others change`
        : `Swap with ${lessonName(board, other)}`;
    return (
      <button
        type="button"
        className={styles.place}
        data-swap={place.can === 'swap' || undefined}
        aria-label={`${what}: ${time}`}
        onClick={() => onPlace?.(place)}
      >
        {what}
      </button>
    );
  };

  // With the keyboard, a wide table can only be moved if something in it can have the focus.
  const focus = onPick ? {} : { tabIndex: 0, role: 'group', 'aria-label': 'Week' };
  return (
    <div className={styles.scroll} {...focus}>
      <table className={styles.grid} style={{ '--rows': rows } as object}>
        <thead>
          <tr>
            <td />
            {school.days.map(({ name }) => (
              <th key={name} scope="col">
                {name}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {Array.from({ length: rows }, (_, period) => (
            <tr
              key={slotOf(0, period)}
              data-break={(school.breaks.includes(period) && period > 0) || undefined}
            >
              <th scope="row">{period + 1}</th>
              {school.days.map(({ name, periods }, day) => {
                if (period >= periods) return <td key={name} className={styles.over} />;
                const slot = slotOf(day, period);
                const lessons = board.at(slot).filter((one) => isOf(board, one, who));
                const place = places?.get(slot);
                return (
                  <td key={name} data-can={place?.can}>
                    {lessons.map((lesson) => (
                      <Card
                        key={lesson.id}
                        board={board}
                        lesson={lesson}
                        who={who.kind}
                        wrong={mistakes?.has(lesson.id) ?? false}
                        picked={picked === lesson.id}
                        onPick={onPick}
                      />
                    ))}
                    {place && spot(place, lessons)}
                    {!place && !lessons.length && away?.includes(slot) && (
                      <span className={styles.away}>Not in school</span>
                    )}
                  </td>
                );
              })}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

/** All classes at once. The names of the classes open their own week. */
export function Overview({ board, onOpen }: { board: Board; onOpen: (id: string) => void }) {
  const { school } = board;
  const slots = school.days.flatMap(({ periods }, day) =>
    Array.from({ length: periods }, (_, period) => slotOf(day, period)),
  );
  return (
    <div className={styles.scroll}>
      <table className={styles.all}>
        <thead>
          <tr>
            <td />
            {school.days.map(({ name, periods }) => (
              <th key={name} scope="colgroup" colSpan={periods}>
                {name}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {school.classes.map(({ id, name }) => (
            <tr key={id}>
              <th scope="row">
                <button type="button" onClick={() => onOpen(id)}>
                  {name}
                </button>
              </th>
              {slots.map((slot) => {
                const lesson = board
                  .at(slot)
                  .find((one) => isOf(board, one, { kind: 'class', id }));
                const subject = lesson && board.courseOf(lesson).subject;
                return (
                  <td
                    key={slot}
                    data-first={(slot > 0 && slot === slotOf(dayOf(slot), 0)) || undefined}
                    style={subject ? { background: colourOf(school, subject) } : undefined}
                    title={lesson && lessonName(board, lesson)}
                  >
                    {subject?.slice(0, 3)}
                  </td>
                );
              })}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
