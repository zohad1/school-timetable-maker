import { type Lesson, type School, timeFor } from '@timetable/engine';
import { useCallback, useEffect, useRef, useState } from 'react';
import type { News, Order } from '../../lib/solver.worker.ts';

/** Looks for a timetable without making the page wait. */
export function useSolver(onDone: (lessons: Lesson[]) => void) {
  const [news, setNews] = useState<News | null>(null);
  const worker = useRef<Worker | null>(null);
  const done = useRef(onDone);
  done.current = onDone;

  const stop = useCallback(() => {
    worker.current?.terminate();
    worker.current = null;
    setNews(null);
  }, []);
  useEffect(() => stop, [stop]);

  const start = (school: School, lessons: Lesson[]) => {
    stop();
    const its = new Worker(new URL('../../lib/solver.worker.ts', import.meta.url), {
      type: 'module',
    });
    worker.current = its;
    setNews({ clashes: 0, cost: 0, moves: 0, share: 0, attempt: 1, lessons: null });
    its.onmessage = ({ data }: MessageEvent<News>) => {
      if (!data.lessons) return setNews(data);
      done.current(data.lessons);
      stop();
    };
    its.postMessage({ school, lessons, time: timeFor(school) } satisfies Order);
  };
  return { news, start, enough: () => worker.current?.postMessage('enough'), stop };
}
