import {
  byId,
  type Course,
  type School,
  type Slot,
  slotsOf,
  startsOf,
  type Teacher,
} from './school.ts';

/** Something that no timetable can solve, however long one looks for it. */
export type Problem =
  /** More lessons than periods in the week. */
  | { kind: 'class-full'; id: string; lessons: number; periods: number }
  | { kind: 'room-full'; id: string; lessons: number; periods: number }
  | { kind: 'teacher-full'; id: string; lessons: number; periods: number }
  /** There is no place for two periods in a row. */
  | { kind: 'no-doubles'; id: string; course: string; lessons: number; periods: number }
  /** A course needs somebody or something that was deleted. */
  | { kind: 'missing'; id: string; what: 'teacher' | 'class' | 'room' };

const sum = (courses: Iterable<Course>) => {
  let all = 0;
  for (const { weekly } of courses) all += weekly;
  return all;
};

/** Counts before searching, because counting can say why something does not work. */
export function problemsOf(school: School): Problem[] {
  const found: Problem[] = [];
  const week = slotsOf(school);
  const teachers = byId(school.teachers);
  const classes = byId(school.classes);
  const rooms = byId(school.rooms);
  const here = (teacher: Teacher) => {
    const away = new Set(teacher.away);
    return week.filter((slot) => !away.has(slot));
  };

  for (const course of school.courses) {
    const { id } = course;
    if (!teachers.has(course.teacher)) found.push({ kind: 'missing', id, what: 'teacher' });
    if (!course.classes.length || course.classes.some((one) => !classes.has(one))) {
      found.push({ kind: 'missing', id, what: 'class' });
    }
    if (course.room !== null && !rooms.has(course.room)) {
      found.push({ kind: 'missing', id, what: 'room' });
    }
  }
  if (found.length) return found;

  for (const { id } of school.classes) {
    const lessons = sum(school.courses.filter((course) => course.classes.includes(id)));
    if (lessons > week.length) {
      found.push({ kind: 'class-full', id, lessons, periods: week.length });
    }
  }
  for (const { id } of school.rooms) {
    const lessons = sum(school.courses.filter((course) => course.room === id));
    if (lessons > week.length) found.push({ kind: 'room-full', id, lessons, periods: week.length });
  }
  for (const teacher of school.teachers) {
    const { id } = teacher;
    const own = school.courses.filter((course) => course.teacher === id);
    const free = here(teacher);
    const lessons = sum(own);
    if (lessons > free.length) {
      found.push({ kind: 'teacher-full', id, lessons, periods: free.length });
      continue;
    }
    const pairs = pairsIn(school, new Set(free));
    for (const course of own) {
      if (course.doubles > pairs) {
        const lessons = course.doubles;
        found.push({ kind: 'no-doubles', id, course: course.id, lessons, periods: pairs });
      }
    }
  }
  return found;
}

/** How many double lessons fit into these periods, one after the other. */
function pairsIn(school: School, free: ReadonlySet<Slot>): number {
  let count = 0;
  let last = -1;
  for (const slot of startsOf(school, 2)) {
    if (slot <= last || !free.has(slot) || !free.has(slot + 1)) continue;
    count += 1;
    last = slot + 1;
  }
  return count;
}
