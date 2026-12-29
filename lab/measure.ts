import { schoolOf } from '../packages/timetable/src/example.ts';
import {
  Board,
  dayOf,
  periodOf,
  problemsOf,
  Search,
  slotsOfLesson,
  timeFor,
} from '../packages/timetable/src/index.ts';

/** Makes timetables for schools that do not exist, and counts what is not good about them. */
/** Seconds for each school, or as long as the website takes for one try. */
const fixed = Number(process.argv[2]);
const median = (values: number[]) =>
  values.sort((a, b) => a - b)[Math.floor(values.length / 2)] ?? Number.NaN;

console.log(
  `| Classes | Teachers | Lessons | First without a clash | Time | Without a place at the end | Free periods of a teacher in a week | Classes that wait | Moves a second |`,
);
console.log('| --- | --- | --- | --- | --- | --- | --- | --- | --- |');
for (const count of [8, 15, 30, 45, 60, 100]) {
  const rows = [1, 2, 3, 4, 5].map((seed) => {
    const school = schoolOf(seed, count);
    if (problemsOf(school).length) throw new Error(`School ${seed} cannot work.`);
    const seconds = fixed || timeFor(school) / 1000;
    const search = new Search(school, [], seed);
    const start = performance.now();
    let first = Number.POSITIVE_INFINITY;
    let time = 0;
    while (time < seconds * 1000) {
      const { clashes } = search.run(20_000, time / (seconds * 1000));
      time = performance.now() - start;
      if (!clashes) first = Math.min(first, time);
    }
    const { lessons } = search;
    if (new Board(school, lessons).mistakes.size)
      throw new Error('A finished timetable has a clash.');
    const teacherOf = new Map(school.courses.map((course) => [course.id, course]));
    const holes = (whoOf: (course: string) => string[], fromFirst: boolean) => {
      const days = new Map<string, number[]>();
      for (const lesson of lessons) {
        for (const slot of slotsOfLesson(lesson)) {
          for (const who of whoOf(lesson.course)) {
            const key = `${who} ${dayOf(slot)}`;
            days.set(key, [...(days.get(key) ?? []), periodOf(slot)]);
          }
        }
      }
      let all = 0;
      for (const day of days.values()) {
        all += Math.max(...day) + 1 - (fromFirst ? Math.min(...day) : 0) - day.length;
      }
      return all;
    };
    return {
      first: first / 1000,
      seconds,
      left: lessons.filter(({ slot }) => slot === null).length,
      gaps: holes((id) => [teacherOf.get(id)?.teacher ?? ''], true) / school.teachers.length,
      waits: holes((id) => teacherOf.get(id)?.classes ?? [], false),
      speed: search.progress.moves / time / 1000,
      teachers: school.teachers.length,
      lessons: lessons.length,
    };
  });
  const of = (key: keyof (typeof rows)[number]) => rows.map((row) => row[key]);
  console.log(
    `| ${count} | ${rows[0]?.teachers} | ${rows[0]?.lessons} | ${median(of('first')).toFixed(1)} s | ${rows[0]?.seconds} s | ${of('left').join(', ')} | ${median(of('gaps')).toFixed(1)} | ${of('waits').join(', ')} | ${median(of('speed')).toFixed(1)} M |`,
  );
}
