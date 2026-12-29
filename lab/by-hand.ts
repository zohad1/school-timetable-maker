import { schoolOf } from '../packages/timetable/src/example.ts';
import { Board, type Lesson, solve, startsOf } from '../packages/timetable/src/index.ts';

/** How far does it go without a search? The hardest cards first, each into the first free place. */
console.log(
  '| Classes | Cards | Without a place, by hand | Cards that can move: free place, swap of two, chain |',
);
console.log('| --- | --- | --- | --- |');
for (const count of [8, 15, 30]) {
  const left: number[] = [];
  let cards = 0;
  for (const seed of [1, 2, 3, 4, 5]) {
    const school = schoolOf(seed, count);
    const load = Map.groupBy(school.courses, ({ teacher }) => teacher);
    const busy = (id: string) => (load.get(id) ?? []).reduce((all, one) => all + one.weekly, 0);
    const all = [...new Board(school, solve(school, [], 1).lessons).lessons]
      .map((one): Lesson => ({ ...one, slot: null }))
      .sort((a, b) => {
        const [x, y] = [a, b].map((one) => school.courses.find(({ id }) => id === one.course));
        return b.length - a.length || busy(y?.teacher ?? '') - busy(x?.teacher ?? '');
      });
    cards = all.length;
    for (const [i, one] of all.entries()) {
      const board = new Board(school, all);
      const slot = startsOf(school, one.length).find((at) => !board.reasonsAgainst(one, at).length);
      if (slot !== undefined) all[i] = { ...one, slot };
    }
    left.push(all.filter(({ slot }) => slot === null).length);
  }
  const school = schoolOf(1, count);
  const board = new Board(school, solve(school, [], 3_000_000).lessons);
  const ways = { move: 0, swap: 0, chain: 0 };
  for (const { id } of board.lessons) {
    const places = board.placesFor(id).filter(({ can }) => can !== 'no');
    if (places.some(({ can }) => can === 'move')) ways.move += 1;
    if (places.some(({ swap }) => swap.length < 2)) ways.swap += 1;
    if (places.length) ways.chain += 1;
  }
  const share = (n: number) => `${Math.round((n / board.lessons.length) * 100)}%`;
  console.log(
    `| ${count} | ${cards} | ${left.join(', ')} | ${share(ways.move)}, ${share(ways.swap)}, ${share(ways.chain)} |`,
  );
}
