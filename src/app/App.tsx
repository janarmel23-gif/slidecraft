import { lazy, Suspense } from 'react';
import { useRoute, type Route } from './router';
import { Dashboard } from './Dashboard';
import { AppFrames } from '../shell/AppFrames';
import { Sidebar } from '../shell/Sidebar';
import { ToolsPage } from '../shell/ToolsPage';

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
  // The editor fills the screen. The rest stays mounted so open apps keep their work.
  const editing = route.name === 'edit';
  return (
    <div className={editing ? 'shell bare' : 'shell'}>
      {!editing && <Sidebar route={route} />}
      <div className="shell-main">
        <Page route={route} />
        <AppFrames route={route} />
      </div>
    </div>
  );
}

function Page({ route }: { route: Route }) {
  switch (route.name) {
    case 'edit':
      return (
        <Suspense fallback={<div className="center-msg">Opening presentation…</div>}>
          <Editor key={route.id} deckId={route.id} />
        </Suspense>
      );
    case 'tools':
      return <ToolsPage />;
    case 'statistical':
    case 'project':
      return null;
    default:
      return <Dashboard route={route} />;
  }
}
