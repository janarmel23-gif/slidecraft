import { lazy, Suspense } from 'react';
import { useRoute } from './router';
import { Dashboard } from './Dashboard';

// The editor (TipTap, Moveable, dnd-kit) loads only when a deck is opened.
const Editor = lazy(() => import('../editor/Editor').then((m) => ({ default: m.Editor })));
const PresenterView = lazy(() => import('../present/PresenterView').then((m) => ({ default: m.PresenterView })));

export function App() {
  const route = useRoute();
  if (route.name === 'presenter')
    return (
      <Suspense fallback={<div className="center-msg">Opening presenter view…</div>}>
        <PresenterView deckId={route.id} />
      </Suspense>
    );
  if (route.name !== 'edit') return <Dashboard />;
  return (
    <Suspense fallback={<div className="center-msg">Opening presentation…</div>}>
      <Editor key={route.id} deckId={route.id} />
    </Suspense>
  );
}
