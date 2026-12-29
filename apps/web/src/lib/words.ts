import {
  type Board,
  dayOf,
  type Lesson,
  type Mistake,
  type Problem,
  periodOf,
  type Reason,
  type School,
  type Slot,
} from '@timetable/engine';

const nameOf = (all: readonly { id: string; name: string }[], id: string) =>
  all.find((one) => one.id === id)?.name ?? '?';
export const teacherName = (school: School, id: string) => nameOf(school.teachers, id);
export const roomName = (school: School, id: string) => nameOf(school.rooms, id);
export const classNames = (school: School, ids: readonly string[]) =>
  ids.map((id) => nameOf(school.classes, id)).join(' + ');

export const timeName = (school: School, slot: Slot) =>
  `${school.days[dayOf(slot)]?.name}, period ${periodOf(slot) + 1}`;
export const lessonName = (board: Board, lesson: Lesson) => {
  const { subject, classes } = board.courseOf(lesson);
  return `${subject}, ${classNames(board.school, classes)}`;
};
export const periods = (count: number) => `${count} ${count === 1 ? 'period' : 'periods'}`;

/** Why a lesson cannot be somewhere, as a sentence. */
export function reasonText(board: Board, reason: Reason): string {
  const { school } = board;
  if (reason.kind === 'away') return `${teacherName(school, reason.id)} is not in school then.`;
  if (reason.kind === 'crowded') {
    const subject = school.courses.find(({ id }) => id === reason.id)?.subject;
    return `That would be too much ${subject} on one day.`;
  }
  const other = board.lessons.find(({ id }) => id === reason.lesson) as Lesson;
  const { subject, classes } = board.courseOf(other);
  const group = classNames(school, classes);
  if (reason.kind === 'teacher') return `${teacherName(school, reason.id)} teaches ${group} then.`;
  if (reason.kind === 'room') return `${roomName(school, reason.id)} is used by ${group} then.`;
  return `${nameOf(school.classes, reason.id)} has ${subject} then.`;
}

export function problemText(school: School, problem: Problem): string {
  const course = (id: string) => {
    const one = school.courses.find((it) => it.id === id);
    return one ? `${one.subject} in ${classNames(school, one.classes)}` : '?';
  };
  switch (problem.kind) {
    case 'class-full':
      return `${nameOf(school.classes, problem.id)} has ${periods(problem.lessons)} of lessons, but the week has only ${problem.periods}.`;
    case 'room-full':
      return `${roomName(school, problem.id)} is needed for ${periods(problem.lessons)}, but the week has only ${problem.periods}.`;
    case 'teacher-full':
      return `${teacherName(school, problem.id)} teaches ${periods(problem.lessons)}, but is in school for only ${problem.periods}.`;
    case 'no-doubles':
      return `${course(problem.course)} needs ${problem.lessons} double lessons, but ${teacherName(school, problem.id)} has room for only ${problem.periods}.`;
    case 'missing':
      return `${course(problem.id)} has no ${problem.what}.`;
  }
}

export function mistakeText({ kind, line, text }: Mistake): string {
  const what = {
    missing: `"${text}" is empty.`,
    number: `"${text}" is not a number of periods from 1 to 60.`,
    doubles: `${text} double lessons do not fit into these periods.`,
    twice: `${text} is in the list twice.`,
  }[kind];
  return `Line ${line}: ${what}`;
}

/** Each subject has its colour of card, the same on every page. */
const COLOURS = 10;
export function colourOf(school: School, subject: string): string {
  const all = [...new Set(school.courses.map((one) => one.subject))].sort();
  return `var(--card-${(all.indexOf(subject) % COLOURS) + 1})`;
}
