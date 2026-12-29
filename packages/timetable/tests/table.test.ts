import { describe, expect, it } from 'vitest';
import { schoolOf } from '../src/example.ts';
import { readTable, solve, writeTable } from '../src/index.ts';

const LIST = `Class\tSubject\tTeacher\tPeriods a week\tDoubles\tRoom
7A\tMath\tAmna Tariq\t6
7B\tMath\tamna  tariq\t6
7A + 7B\tSports\tOmar\t2\t1\tGround`;

describe('a list from a spreadsheet', () => {
  it('knows classes, teachers and rooms by their names', () => {
    const { lists, mistakes } = readTable(LIST);
    expect(mistakes).toEqual([]);
    expect(lists.classes.map(({ name }) => name)).toEqual(['7A', '7B']);
    expect(lists.teachers.map(({ name }) => name)).toEqual(['Amna Tariq', 'Omar']);
    expect(lists.courses[2]).toMatchObject({ classes: ['c1', 'c2'], doubles: 1, room: 'r1' });
  });

  it('reads commas, semicolons, quotes and Windows line ends', () => {
    for (const by of [',', ';']) {
      const { lists, mistakes } = readTable(
        `\uFEFF"7A"${by}"Math${by} hard"${by}Amna${by}5\r\n\r\n7B${by}Art${by}"the ""new"" one"${by}2\r\n`,
      );
      expect(mistakes).toEqual([]);
      expect(lists.courses[0]?.subject).toBe(`Math${by} hard`);
      expect(lists.teachers[1]?.name).toBe('the "new" one');
    }
  });

  it('reads Urdu names and numbers', () => {
    const { lists, mistakes } = readTable('ہفتم\tریاضی\tآمنہ\t۶\nہفتم\tاردو\tعمر\t٥');
    expect(mistakes).toEqual([]);
    expect(lists.courses.map(({ weekly }) => weekly)).toEqual([6, 5]);
  });

  it('says for each line what is wrong with it, and uses the others', () => {
    const { lists, mistakes } = readTable(
      '7A\tMath\tAmna\t6\n7A\tArt\t\t2\n7A\tUrdu\tOmar\tmany\n7A\tPE\tOmar\t3\t2\n7a\tmath\tAMNA\t1\n7A\tBio\tOmar\t0',
    );
    expect(lists.courses).toHaveLength(1);
    expect(mistakes).toEqual([
      { line: 2, kind: 'missing', text: 'Teacher' },
      { line: 3, kind: 'number', text: 'many' },
      { line: 4, kind: 'doubles', text: '2' },
      { line: 5, kind: 'twice', text: '7a, math' },
      { line: 6, kind: 'number', text: '0' },
    ]);
  });

  it('keeps what is known about a teacher when the list changes', () => {
    const { lists } = readTable(LIST);
    (lists.teachers[1] as (typeof lists.teachers)[number]).away = [3, 4];
    const after = readTable('8C\tArt\tNew one\t2\n7A\tSports\tOmar\t2', lists).lists;
    expect(after.teachers).toEqual([
      { id: 't3', name: 'New one', away: [] },
      { id: 't2', name: 'Omar', away: [3, 4] },
    ]);
    expect(after.classes.find(({ name }) => name === '7A')?.id).toBe('c1');
  });

  it('writes a school so that it can be read again', () => {
    const school = schoolOf(2, 12);
    const { lists, mistakes } = readTable(writeTable(school), school);
    expect(mistakes).toEqual([]);
    expect(lists.teachers).toEqual(school.teachers);
    expect(lists.courses.map(({ id: _, ...one }) => one)).toEqual(
      school.courses.map(({ id: _, ...one }) => one),
    );
    expect(solve({ ...school, ...lists }, [], 600_000).clashes).toBe(0);
  });
});
