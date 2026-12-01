import { useEffect, useState } from 'react';
import type { Route } from '../app/router';
import { Icon } from '../ui/Icon';
import { useProjects } from './projects';

/** Built by scripts/build-statistical.mjs from apps/statistical. */
const STATISTICAL_URL = './statistical/index.html';

/** Apps shown inside SlideCraft. Once opened they stay loaded, so switching pages loses no work. */
export function AppFrames({ route }: { route: Route }) {
  const projects = useProjects((s) => s.projects);
  const current = route.name === 'statistical' ? 'statistical' : route.name === 'project' ? `project:${route.id}` : null;
  const [opened, setOpened] = useState<string[]>([]);
  if (current && !opened.includes(current)) setOpened([...opened, current]);

  return (
    <>
      {opened.map((key) => {
        if (key === 'statistical') return <AppFrame key={key} title="Statistical" url={STATISTICAL_URL} active={key === current} own />;
        const p = projects.find((x) => `project:${x.id}` === key);
        if (p) return <AppFrame key={`${key} ${p.url}`} title={p.name} url={p.url} active={key === current} />;
        return key === current ? (
          <div key={key} className="center-msg">
            <p>This project is not in this browser.</p>
            <a href="#/tools">Go to All tools</a>
          </div>
        ) : null;
      })}
    </>
  );
}

// Added websites may run, but they can't replace this page or learn its address.
const OUTSIDE = {
  referrerPolicy: 'no-referrer',
  sandbox: 'allow-scripts allow-same-origin allow-forms allow-popups allow-popups-to-escape-sandbox allow-downloads allow-modals',
} as const;

function AppFrame({ title, url, active, own }: { title: string; url: string; active: boolean; own?: boolean }) {
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (active) document.title = `${title} · SlideCraft`;
  }, [active, title]);

  return (
    <section className="app-frame" hidden={!active} aria-label={title}>
      <div className="app-frame-bar">
        <strong data-no-translate={own ? undefined : true}>{title}</strong>
        {loading && <span className="muted small">Opening…</span>}
        <span className="grow" />
        <a className="btn" href={url} target="_blank" rel="noopener noreferrer">
          <Icon name="arrow" size={14} />
          Open in a new tab
        </a>
      </div>
      <iframe title={title} src={url} allow={own ? 'fullscreen; microphone; autoplay; clipboard-write' : 'fullscreen'} onLoad={() => setLoading(false)} {...(own ? {} : OUTSIDE)} />
    </section>
  );
}
