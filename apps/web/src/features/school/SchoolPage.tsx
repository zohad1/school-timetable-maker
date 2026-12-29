import { Board, type Lesson, type School } from '@timetable/engine';
import { lazy, Suspense, useMemo } from 'react';
import { download, removeSchool } from '../../lib/store.ts';
import BoardView from '../board/BoardView.tsx';
import styles from './School.module.css';
import { useSchool } from './useSchool.ts';

const Lists = lazy(() => import('../setup/Lists.tsx'));
const Cover = lazy(() => import('../cover/Cover.tsx'));
const Print = lazy(() => import('../print/Print.tsx'));

const TABS = { board: 'Board', lists: 'Lists', cover: 'Somebody is ill', print: 'Print' } as const;
export type Tab = keyof typeof TABS;
export const isTab = (text: string): text is Tab => Object.hasOwn(TABS, text);

/** What each tab gets. */
export interface Page {
  board: Board;
  change: (what: { school?: School; lessons?: Lesson[] }) => void;
}

export default function SchoolPage({ id, tab }: { id: string; tab: Tab }) {
  const { saved, change, undo, unsaved } = useSchool(id);
  const board = useMemo(
    () => (saved && saved !== 'none' ? new Board(saved.school, saved.lessons) : null),
    [saved],
  );
  if (saved === 'none') {
    return (
      <main className={styles.none}>
        <h2>This school is not on this device.</h2>
        <p>Schools stay in the browser in which they were made.</p>
        <a href="#/" className="button">
          Back to the start
        </a>
      </main>
    );
  }
  if (!board) return null;
  const { school, lessons } = board;
  const rename = (name: string) => {
    if (name.trim() && name !== school.name) change({ school: { ...school, name: name.trim() } });
  };
  const remove = async () => {
    await removeSchool(id);
    location.hash = '#/';
  };

  return (
    <>
      <header className={styles.head}>
        <h1 className="hidden">{school.name}</h1>
        <a href="#/" className={styles.back}>
          All schools
        </a>
        <input
          key={school.name}
          aria-label="Name of the school"
          className={styles.name}
          defaultValue={school.name}
          onBlur={({ target }) => rename(target.value)}
          onKeyDown={({ key, currentTarget }) => key === 'Enter' && currentTarget.blur()}
        />
        <nav aria-label="Parts" className={styles.tabs}>
          {(Object.keys(TABS) as Tab[]).map((one) => (
            <a key={one} href={`#/${id}/${one}`} aria-current={one === tab ? 'page' : undefined}>
              {TABS[one]}
            </a>
          ))}
        </nav>
        <button type="button" className={styles.undo} disabled={!undo} onClick={() => undo?.()}>
          Undo
        </button>
      </header>
      <main className={styles.main}>
        {unsaved && (
          <p role="alert" className={styles.alert}>
            This browser does not save anything now. Save the school as a file, under Lists.
          </p>
        )}
        <Suspense fallback={null}>
          {tab === 'board' && <BoardView board={board} change={change} />}
          {tab === 'lists' && (
            <Lists
              board={board}
              change={change}
              next={`#/${id}/board`}
              onSave={() =>
                download(
                  `${school.name}.json`,
                  JSON.stringify({ school, lessons }),
                  'application/json',
                )
              }
              onRemove={() => void remove()}
            />
          )}
          {tab === 'cover' && <Cover board={board} />}
          {tab === 'print' && <Print board={board} />}
        </Suspense>
      </main>
    </>
  );
}
