/** A period of the week as one number: the day times 16, plus the period. Both begin at 0. */
export type Slot = number;
export const DAY = 16;
export const slotOf = (day: number, period: number): Slot => day * DAY + period;
export const dayOf = (slot: Slot) => Math.floor(slot / DAY);
export const periodOf = (slot: Slot) => slot % DAY;

export interface Day {
  name: string;
  periods: number;
}

export interface Teacher {
  id: string;
  name: string;
  /** When this teacher is not in school. */
  away: Slot[];
}

export interface Class {
  id: string;
  name: string;
}

/** Only rooms that are shared, such as a laboratory. A class does not need its own room here. */
export interface Room {
  id: string;
  name: string;
}

/** One subject that a teacher teaches to a class, or to several classes together. */
export interface Course {
  id: string;
  subject: string;
  teacher: string;
  classes: string[];
  room: string | null;
  /** Periods in a week. */
  weekly: number;
  /** How many of the lessons are two periods long. Each of them uses two of the weekly periods. */
  doubles: number;
}

export interface School {
  name: string;
  days: Day[];
  /** A long break comes after these periods, and a double lesson does not go across it. */
  breaks: number[];
  teachers: Teacher[];
  classes: Class[];
  rooms: Room[];
  courses: Course[];
}

/** A card on the board: one lesson, one or two periods long. */
export interface Lesson {
  /** The course and a number, such as "math-7a:2". Stays the same when the lesson moves. */
  id: string;
  course: string;
  length: 1 | 2;
  /** Null if there was no place for it. */
  slot: Slot | null;
  /** Put there by hand. The program does not move it. */
  fixed: boolean;
}

export const cardsOf = (course: Course): Lesson[] => {
  const doubles = Math.min(course.doubles, Math.floor(course.weekly / 2));
  const count = course.weekly - doubles;
  return Array.from({ length: Math.max(0, count) }, (_, i) => ({
    id: `${course.id}:${i + 1}`,
    course: course.id,
    length: i < doubles ? 2 : 1,
    slot: null,
    fixed: false,
  }));
};

export const slotsOf = (school: School): Slot[] =>
  school.days.flatMap(({ periods }, day) =>
    Array.from({ length: periods }, (_, period) => slotOf(day, period)),
  );

/** Where a lesson can begin, if nobody else was in the school. */
export const startsOf = (school: School, length: 1 | 2): Slot[] =>
  slotsOf(school).filter((slot) => {
    if (length === 1) return true;
    const period = periodOf(slot);
    const { periods } = school.days[dayOf(slot)] as Day;
    return period + 1 < periods && !school.breaks.includes(period + 1);
  });

/** The cards that a school needs now. Those that were there before stay where they are. */
export function fitLessons(school: School, before: readonly Lesson[]): Lesson[] {
  const known = byId(before);
  const starts = { 1: new Set(startsOf(school, 1)), 2: new Set(startsOf(school, 2)) };
  return school.courses.flatMap(cardsOf).map((card) => {
    const old = known.get(card.id);
    if (!old || old.slot === null || old.length !== card.length) return card;
    return starts[card.length].has(old.slot) ? { ...card, slot: old.slot, fixed: old.fixed } : card;
  });
}

export const slotsOfLesson = ({ slot, length }: Pick<Lesson, 'slot' | 'length'>): Slot[] => {
  if (slot === null) return [];
  return length === 2 ? [slot, slot + 1] : [slot];
};

/** So many periods of one subject on a day are not too much, if the teacher is there on these days. */
export function perDay({ days, teachers }: School, { teacher, weekly, doubles }: Course): number {
  const away = new Set(teachers.find(({ id }) => id === teacher)?.away);
  const there = days.filter(({ periods }, day) =>
    Array.from({ length: periods }, (_, period) => slotOf(day, period)).some((k) => !away.has(k)),
  );
  return Math.max(Math.ceil(weekly / Math.max(1, there.length)), doubles > 0 ? 2 : 1);
}

export const byId = <T extends { id: string }>(all: readonly T[]) =>
  new Map(all.map((one) => [one.id, one]));
