import { type Lesson, type Progress, type School, Search } from '@timetable/engine';

export interface Order {
  school: School;
  lessons: Lesson[];
  /** Milliseconds for one try. */
  time: number;
}
export interface News extends Progress {
  /** How much of the time is over, from 0 to 1. */
  share: number;
  attempt: number;
  lessons: Lesson[] | null;
}

const TRIES = 3;
let enough = false;
const pause = () => new Promise((done) => setTimeout(done));

self.onmessage = async ({ data }: MessageEvent<Order | 'enough'>) => {
  if (data === 'enough') {
    enough = true;
    return;
  }
  const { school, lessons, time } = data;
  let best: { search: Search; cost: number } | null = null;
  for (let attempt = 1; attempt <= TRIES && !enough; attempt++) {
    const search = new Search(school, lessons, Date.now() % 1_000_000);
    const start = performance.now();
    let told = 0;
    while (!enough) {
      const now = performance.now() - start;
      const share = Math.min(1, now / time);
      const progress = search.run(4000, share);
      if (now - told > 120) {
        told = now;
        postMessage({ ...progress, share, attempt, lessons: null } satisfies News);
        await pause();
      }
      if (share === 1 || progress.cost === 0) break;
    }
    const { cost, clashes } = search.progress;
    if (!best || cost < best.cost) best = { search, cost };
    if (!clashes) break;
  }
  if (best) {
    const { search } = best;
    const { progress } = search;
    postMessage({ ...progress, share: 1, attempt: 0, lessons: search.lessons } satisfies News);
  }
};
