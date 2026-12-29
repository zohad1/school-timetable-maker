import {
  byId,
  type Course,
  type Day,
  dayOf,
  type Lesson,
  perDay,
  type School,
  type Slot,
  slotOf,
  slotsOfLesson,
  startsOf,
  type Teacher,
} from './school.ts';

/** Why a lesson cannot be at a place. */
export type Reason =
  | { kind: 'teacher' | 'class' | 'room'; id: string; lesson: string }
  | { kind: 'away'; id: string }
  | { kind: 'crowded'; id: string };

/** Mistakes that would make somebody stand in front of an empty or a double booked room. */
export const isHard = ({ kind }: Reason) => kind !== 'crowded';

/** Another lesson that has to go somewhere else, and where to. */
export type Step = Pick<Lesson, 'id'> & { slot: Slot };

export interface Place {
  slot: Slot;
  /** Free, or free after some others changed. Otherwise the reasons say why not. */
  can: 'move' | 'swap' | 'no';
  swap: Step[];
  reasons: Reason[];
}

/** Moves a lesson, which then stays there, and the others that have to change with it. */
export function moved(
  lessons: readonly Lesson[],
  id: string,
  to: Slot,
  swap: readonly Step[] = [],
): Lesson[] {
  const steps = byId(swap);
  return lessons.map((one) => {
    if (one.id === id) return { ...one, slot: to, fixed: true };
    const step = steps.get(one.id);
    return step ? { ...one, slot: step.slot } : one;
  });
}

/** Nobody wants to tell more people than this about a change. */
const MOST = 8;

export interface Cover {
  lesson: Lesson;
  /** Who could stand in, the best one first. */
  teachers: { id: string; knows: 'subject' | 'class' | 'nothing'; lessons: number }[];
}

/** The board with all cards on it. Knows quickly what is where. */
export class Board {
  readonly school: School;
  readonly lessons: readonly Lesson[];
  readonly #known: ReadonlyMap<string, Lesson>;
  readonly #courses: ReadonlyMap<string, Course>;
  readonly #teachers: ReadonlyMap<string, Teacher>;
  readonly #limits: ReadonlyMap<string, number>;
  readonly #at = new Map<Slot, Lesson[]>();

  constructor(school: School, lessons: readonly Lesson[]) {
    this.school = school;
    this.lessons = lessons;
    this.#known = byId(lessons);
    this.#courses = byId(school.courses);
    this.#teachers = byId(school.teachers);
    this.#limits = new Map(school.courses.map((course) => [course.id, perDay(school, course)]));
    for (const lesson of lessons) {
      for (const slot of slotsOfLesson(lesson)) {
        const there = this.#at.get(slot);
        if (there) there.push(lesson);
        else this.#at.set(slot, [lesson]);
      }
    }
  }

  courseOf(lesson: Lesson) {
    return this.#courses.get(lesson.course) as Course;
  }

  at(slot: Slot): readonly Lesson[] {
    return this.#at.get(slot) ?? [];
  }

  /** All that stands in the way of a lesson at this time. These lessons do not count. */
  reasonsAgainst(lesson: Lesson, slot: Slot, without: readonly string[] = []): Reason[] {
    const course = this.courseOf(lesson);
    const wanted = slotsOfLesson({ slot, length: lesson.length });
    const counts = ({ id }: Lesson) => id !== lesson.id && !without.includes(id);
    const reasons: Reason[] = [];
    if (wanted.some((one) => this.#teachers.get(course.teacher)?.away.includes(one))) {
      reasons.push({ kind: 'away', id: course.teacher });
    }
    for (const other of new Set(wanted.flatMap((one) => this.at(one)))) {
      if (!counts(other)) continue;
      const its = this.courseOf(other);
      if (its.teacher === course.teacher) {
        reasons.push({ kind: 'teacher', id: course.teacher, lesson: other.id });
      }
      for (const id of its.classes) {
        if (course.classes.includes(id)) reasons.push({ kind: 'class', id, lesson: other.id });
      }
      if (its.room !== null && its.room === course.room) {
        reasons.push({ kind: 'room', id: its.room, lesson: other.id });
      }
    }
    let today: number = lesson.length;
    const day = dayOf(slot);
    for (let period = 0; period < (this.school.days[day] as Day).periods; period++) {
      for (const other of this.at(slotOf(day, period))) {
        if (counts(other) && other.course === course.id) today += 1;
      }
    }
    if (today > (this.#limits.get(course.id) as number)) {
      reasons.push({ kind: 'crowded', id: course.id });
    }
    return reasons;
  }

  /** The mistakes of each lesson that has some. */
  get mistakes(): Map<string, Reason[]> {
    const found = new Map<string, Reason[]>();
    for (const lesson of this.lessons) {
      if (lesson.slot === null) continue;
      const reasons = this.reasonsAgainst(lesson, lesson.slot).filter(isHard);
      if (reasons.length) found.set(lesson.id, reasons);
    }
    return found;
  }

  /** Everywhere a lesson could go, and what stands in the way at the other places. */
  placesFor(id: string): Place[] {
    const lesson = this.#known.get(id) as Lesson;
    return startsOf(this.school, lesson.length)
      .filter((slot) => slot !== lesson.slot)
      .map((slot) => {
        const reasons = this.reasonsAgainst(lesson, slot);
        if (!reasons.length) return { slot, can: 'move', swap: [], reasons };
        const swap = this.#chainFor(lesson, slot, reasons);
        return { slot, can: swap ? 'swap' : 'no', swap: swap ?? [], reasons };
      });
  }

  /**
   * Who is in the way goes to where this lesson was. Whoever is in the way there goes to the new
   * place in turn, and so on. Such a chain keeps everybody at one lesson at a time.
   */
  #chainFor(lesson: Lesson, to: Slot, reasons: readonly Reason[]): Step[] | null {
    if (lesson.slot === null || !reasons.some((one) => 'lesson' in one)) return null;
    const way = to - lesson.slot;
    const steps = new Map([[lesson.id, to]]);
    for (const [id, slot] of steps) {
      const its = this.#known.get(id) as Lesson;
      const back = slot === (its.slot as Slot) + way ? -way : way;
      for (const reason of this.reasonsAgainst(its, slot)) {
        if (reason.kind === 'away') return null;
        if (reason.kind === 'crowded') continue;
        const other = this.#known.get(reason.lesson) as Lesson;
        const next = (other.slot as Slot) + back;
        if (steps.has(other.id)) {
          if (steps.get(other.id) !== next) return null;
          continue;
        }
        const starts = startsOf(this.school, other.length);
        if (other.fixed || !starts.includes(next) || steps.size > MOST) return null;
        steps.set(other.id, next);
      }
    }
    steps.delete(lesson.id);
    const swap = [...steps].map(([id, slot]) => ({ id, slot }));
    // Two lessons of the same kind can change places, but nobody would notice.
    if (swap.length === 1 && this.#known.get(swap[0]?.id as string)?.course === lesson.course) {
      return null;
    }
    const after = new Board(this.school, moved(this.lessons, lesson.id, to, swap));
    const fine = [{ id: lesson.id, slot: to }, ...swap].every(({ id, slot }) => {
      return !after.reasonsAgainst(after.#known.get(id) as Lesson, slot).length;
    });
    return fine ? swap : null;
  }

  /** For a teacher who is ill on a day: who is in school, has no lesson then, and fits best? */
  coversFor(ill: string, day: number): Cover[] {
    const { school } = this;
    const today = this.lessons.filter(({ slot }) => slot !== null && dayOf(slot) === day);
    const busy = Map.groupBy(today, (lesson) => this.courseOf(lesson).teacher);
    const own = (busy.get(ill) ?? []).sort((a, b) => (a.slot as Slot) - (b.slot as Slot));
    return own.map((lesson) => {
      const course = this.courseOf(lesson);
      const wanted = slotsOfLesson(lesson);
      const teachers = school.teachers
        .filter(({ id, away }) => {
          if (id === ill || wanted.some((slot) => away.includes(slot))) return false;
          const its = (busy.get(id) ?? []).flatMap(slotsOfLesson);
          return !wanted.some((slot) => its.includes(slot));
        })
        .map(({ id }) => {
          const teaches = school.courses.filter(({ teacher }) => teacher === id);
          const subject = teaches.some((one) => one.subject === course.subject);
          const known = teaches.some((one) => one.classes.some((k) => course.classes.includes(k)));
          const knows = subject ? 'subject' : known ? 'class' : 'nothing';
          const count = (busy.get(id) ?? []).reduce((all, { length }) => all + length, 0);
          return { id, knows, lessons: count } as const;
        });
      const rank = { subject: 0, class: 1, nothing: 2 };
      // Somebody without a lesson on this day may not be in school at all, and comes last.
      const cost = ({ knows, lessons: n }: Cover['teachers'][number]) =>
        (n === 0 ? 100 : 0) + rank[knows] * 3 + n;
      return { lesson, teachers: teachers.sort((a, b) => cost(a) - cost(b)) };
    });
  }
}
