import { useEffect, useSyncExternalStore } from 'react';
import Home from './features/home/Home.tsx';
import SchoolPage, { isTab } from './features/school/SchoolPage.tsx';

const listen = (change: () => void) => {
  addEventListener('hashchange', change);
  return () => removeEventListener('hashchange', change);
};

/** Addresses are `#/`, and `#/<school>/<tab>`. */
export default function App() {
  const route = useSyncExternalStore(listen, () => location.hash);
  const [, id, tab = ''] = route.split('/');
  useEffect(() => {
    if (id !== undefined) scrollTo(0, 0);
  }, [id]);
  if (id) return <SchoolPage key={id} id={id} tab={isTab(tab) ? tab : 'board'} />;
  return <Home />;
}
