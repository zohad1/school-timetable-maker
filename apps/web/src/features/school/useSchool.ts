import { fitLessons, type Lesson, type School } from '@timetable/engine';
import { useCallback, useEffect, useRef, useState } from 'react';
import { getSchool, type Saved, saveSchool } from '../../lib/store.ts';

const STEPS = 50;

/** A school with its timetable. Each change is saved at once, and can be taken back. */
export function useSchool(id: string) {
  const [saved, setSaved] = useState<Saved | null | 'none'>(null);
  const [past, setPast] = useState<Saved[]>([]);
  const [unsaved, setUnsaved] = useState(false);
  const now = useRef<Saved | null>(null);

  const show = useCallback((next: Saved) => {
    now.current = next;
    setSaved(next);
    saveSchool(next).then(
      () => setUnsaved(false),
      () => setUnsaved(true),
    );
  }, []);

  useEffect(() => {
    let gone = false;
    getSchool(id).then(
      (found) => {
        if (gone) return;
        now.current = found ?? null;
        setSaved(found ?? 'none');
      },
      () => gone || setSaved('none'),
    );
    return () => {
      gone = true;
    };
  }, [id]);

  const change = useCallback(
    (what: { school?: School; lessons?: Lesson[] }) => {
      const before = now.current;
      if (!before) return;
      const school = what.school ?? before.school;
      // When lessons are added or days get shorter, some cards are new and some have no place.
      const lessons = what.lessons ?? fitLessons(school, before.lessons);
      setPast((all) => [...all.slice(1 - STEPS), before]);
      show({ ...before, school, lessons, changed: Date.now() });
    },
    [show],
  );
  const undo = useCallback(() => {
    const last = past.at(-1);
    if (!last) return;
    setPast(past.slice(0, -1));
    show(last);
  }, [past, show]);

  return { saved, change, undo: past.length ? undo : null, unsaved };
}
