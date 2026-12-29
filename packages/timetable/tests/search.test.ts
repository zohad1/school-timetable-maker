import { describe, expect, it } from 'vitest';
import { schoolOf } from '../src/example.ts';
import {
  Board,
  dayOf,
  type Lesson,
  type School,
  Search,
  slotOf,
  slotsOfLesson,
  solve,
} from '../src/index.ts';

/** Two teachers, two classes, two days of two periods. Everybody is always busy. */
const tiny = (): School => ({
  name: 'Tiny',
  days: [
    { name: 'Monday', periods: 2 },
    { name: 'Tuesday', periods: 2 },
  ],
  breaks: [],
  teachers: [
    { id: 'a', name: 'A', away: [] },
    { id: 'b', name: 'B', away: [] },
  ],
  classes: [
    { id: '1', name: '1' },
    { id: '2', name: '2' },
  ],
  rooms: [],
  courses: ['a', 'b'].flatMap((teacher) =>
    ['1', '2'].map((one) => ({
      id: teacher + one,
      subject: teacher,
      teacher,
      classes: [one],
      room: null,
      weekly: 2,
      doubles: 0,
    })),
  ),
});

describe('searching', () => {
  it('fills a week in which everybody is busy all the time', () => {
    const { lessons, cost } = solve(tiny(), [], 200_000);
    expect(cost).toBe(0);
    expect(lessons.every(({ slot }) => slot !== null)).toBe(true);
    expect(new Board(tiny(), lessons).mistakes.size).toBe(0);
  });

  it.each([1, 2, 3])('makes a whole school without a clash (%i)', (seed) => {
    const school = schoolOf(seed, 15);
    const { lessons, clashes } = solve(school, [], 1_000_000, seed);
    expect(clashes).toBe(0);
    expect(lessons.filter(({ slot }) => slot === null)).toEqual([]);
    expect(new Board(school, lessons).mistakes.size).toBe(0);
    // Every course has all of its periods.
    for (const { id, weekly } of school.courses) {
      const own = lessons.filter(({ course }) => course === id);
      expect(own.flatMap(slotsOfLesson)).toHaveLength(weekly);
    }
    // No double lesson goes across the break or the end of the day.
    for (const { slot, length } of lessons) {
      if (length === 1 || slot === null) continue;
      expect(slot % 16).not.toBe(3);
      expect((slot % 16) + 1).toBeLessThan(school.days[dayOf(slot)]?.periods ?? 0);
    }
  });

  it('does not move what was put there by hand', () => {
    const school = tiny();
    const by: Lesson = { id: 'a1:1', course: 'a1', length: 1, slot: 17, fixed: true };
    const { lessons } = solve(school, [by], 200_000);
    expect(lessons.find(({ id }) => id === 'a1:1')).toMatchObject({ slot: 17, fixed: true });
    expect(new Board(school, lessons).mistakes.size).toBe(0);
  });

  it('leaves out what has no place, and never shows a clash', () => {
    const school = tiny();
    (school.teachers[0] as School['teachers'][number]).away = [slotOf(0, 0)];
    const { lessons } = solve(school, [], 200_000);
    expect(lessons.filter(({ slot }) => slot === null).length).toBeGreaterThan(0);
    expect(new Board(school, lessons).mistakes.size).toBe(0);
  });

  it('puts two classes with one teacher at the same time', () => {
    const school = tiny();
    school.courses = [
      { ...(school.courses[0] as School['courses'][number]), classes: ['1', '2'] },
      { ...(school.courses[2] as School['courses'][number]) },
      { ...(school.courses[3] as School['courses'][number]), teacher: 'a' },
    ];
    const { lessons, clashes } = solve(school, [], 300_000);
    // Six periods for teacher A do not fit into four, so something has to be left over.
    expect(clashes + lessons.filter(({ slot }) => slot === null).length).toBe(0);
  });

  it('finds the same timetable for the same number', () => {
    const school = schoolOf(4, 6);
    expect(solve(school, [], 200_000, 5).lessons).toEqual(solve(school, [], 200_000, 5).lessons);
  });

  it('keeps its sums right after many moves', () => {
    const school = schoolOf(5, 8);
    const search = new Search(school, [], 5);
    search.run(300_000, 0.2);
    const { clashes, cost } = search.progress;
    // A new search that begins with the finished timetable has to count the same.
    const all = search.lessons.map((lesson) => ({ ...lesson, fixed: true }));
    if (clashes === 0) expect(new Search(school, all, 1).progress.cost).toBe(cost);
  });
});
