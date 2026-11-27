import { lazy, Suspense } from 'react';
import { useRoute } from './router';
import { Dashboard } from './Dashboard';

// The editor (TipTap, Moveable, dnd-kit) loads only when a deck is opened.
const Editor = lazy(() => import('../editor/Editor').then((m) => ({ default: m.Editor })));

export function App() {
  const route = useRoute();
  if (route.name !== 'edit') return <Dashboard />;
  return (
    <Suspense fallback={<div className="center-msg">Opening presentation…</div>}>
      <Editor key={route.id} deckId={route.id} />
    </Suspense>
  );
}
