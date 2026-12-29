import { describe, expect, it } from 'vitest';
import { schoolOf } from '../src/example.ts';
import {
  Board,
  dayOf,
  type Lesson,
  moved,
  problemsOf,
  type School,
  slotOf,
  slotsOfLesson,
  solve,
} from '../src/index.ts';

const school = schoolOf(1, 8);
const { lessons } = solve(school, [], 1_500_000);
const board = new Board(school, lessons);

describe('moving by hand', () => {
  it('says right for each lesson where it can go', () => {
    let tried = 0;
    let chains = 0;
    let open = 0;
    for (const lesson of lessons.slice(0, 60)) {
      const places = board.placesFor(lesson.id).filter(({ can }) => can !== 'no');
      if (places.length) open += 1;
      for (const { slot, swap } of places) {
        tried += 1;
        if (swap.length > 1) chains += 1;
        for (const step of swap) {
          expect(lessons.find(({ id }) => id === step.id)?.slot).not.toBe(step.slot);
        }
        const after = moved(lessons, lesson.id, slot, swap);
        expect(new Board(school, after).mistakes.size).toBe(0);
        expect(after.flatMap(slotsOfLesson)).toHaveLength(lessons.flatMap(slotsOfLesson).length);
      }
    }
    expect(tried).toBeGreaterThan(20);
    expect(chains).toBeGreaterThan(5);
    // The weeks of this school are full, and still nearly every card can move.
    expect(open).toBeGreaterThan(45);
  });

  it('gives a reason for each place where it cannot go', () => {
    const [lesson] = lessons as [Lesson];
    for (const { can, reasons } of board.placesFor(lesson.id)) {
      if (can === 'no') expect(reasons.length).toBeGreaterThan(0);
    }
  });

  it('shows a mistake that somebody made on purpose', () => {
    const [one, two] = lessons.filter(({ course }) => course.endsWith('-c1')) as [Lesson, Lesson];
    const after = moved(lessons, one.id, two.slot as number);
    expect(
      new Board(school, after).mistakes.get(one.id)?.some(({ kind }) => kind === 'class'),
    ).toBe(true);
  });
});

describe('covering for somebody who is ill', () => {
  it('only names teachers who are free and in school', () => {
    const ill = school.teachers[0]?.id as string;
    const covers = board.coversFor(ill, 0);
    const own = lessons.filter(
      (one) => board.courseOf(one).teacher === ill && one.slot !== null && dayOf(one.slot) === 0,
    );
    expect(covers.map(({ lesson }) => lesson.id).sort()).toEqual(own.map(({ id }) => id).sort());
    for (const { lesson, teachers } of covers) {
      for (const { id } of teachers) {
        expect(id).not.toBe(ill);
        const busy = lessons
          .filter((one) => board.courseOf(one).teacher === id)
          .flatMap(slotsOfLesson);
        for (const slot of slotsOfLesson(lesson)) {
          expect(busy).not.toContain(slot);
          expect(school.teachers.find((one) => one.id === id)?.away).not.toContain(slot);
        }
      }
    }
  });
});

describe('what cannot work', () => {
  const change = (what: (copy: School) => void) => {
    const copy = structuredClone(school);
    what(copy);
    return problemsOf(copy);
  };
  const [math] = school.courses as [School['courses'][number]];

  it('has nothing to say about a school that works', () => {
    expect(problemsOf(school)).toEqual([]);
  });

  it('counts the lessons of a class', () => {
    const problems = change((copy) => {
      (copy.courses[0] as typeof math).weekly = 7;
    });
    expect(problems).toContainEqual({ kind: 'class-full', id: 'c1', lessons: 39, periods: 38 });
  });

  it('counts the time of a teacher', () => {
    const problems = change((copy) => {
      const teacher = copy.teachers.find(({ id }) => id === math.teacher);
      if (teacher)
        teacher.away = [0, 1, 2, 3].flatMap((day) =>
          [0, 1, 2, 3, 4, 5, 6, 7].map((p) => slotOf(day, p)),
        );
    });
    expect(problems[0]).toMatchObject({ kind: 'teacher-full', id: math.teacher, periods: 6 });
  });

  it('notices when there is no place for double lessons', () => {
    const problems = change((copy) => {
      copy.courses = [{ ...math, weekly: 4, doubles: 2 }];
      copy.days = copy.days.map((day) => ({ ...day, periods: 1 }));
    });
    expect(problems).toEqual([
      { kind: 'no-doubles', id: math.teacher, course: math.id, lessons: 2, periods: 0 },
    ]);
  });

  it('notices what is not there any more', () => {
    const problems = change((copy) => {
      copy.teachers = copy.teachers.filter(({ id }) => id !== math.teacher);
    });
    expect(problems).toContainEqual({ kind: 'missing', id: math.id, what: 'teacher' });
  });
});
