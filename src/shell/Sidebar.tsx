import { useState, type ReactNode } from 'react';
import { navigate, routePath, type Route } from '../app/router';
import { Icon, type IconName } from '../ui/Icon';
import { ProjectDialog } from './ProjectDialog';
import { opensInside, useProjects } from './projects';
import { scrollToSection } from './scroll';

const KEY = 'slidecraft.sidebarCollapsed';

function savedCollapsed() {
  try {
    const v = localStorage.getItem(KEY);
    return v === null ? window.innerWidth < 1100 : v === '1';
  } catch {
    return false;
  }
}

function NavLink({ to, icon, label, active }: { to: Route; icon: IconName; label: string; active: boolean }) {
  return (
    <a
      className={`side-link ${active ? 'active' : ''}`}
      href={`#${routePath(to)}`}
      title={label}
      aria-current={active ? 'page' : undefined}
      // Clicking the section already shown changes nothing in the address, so scroll to it here.
      onClick={() => to.name === 'home' && active && scrollToSection(to.section)}
    >
      <Icon name={icon} size={20} />
      <span className="side-label">{label}</span>
    </a>
  );
}

function Group({ title, children }: { title: string; children: ReactNode }) {
  return (
    <div className="side-group" role="group" aria-label={title}>
      <div className="side-title">{title}</div>
      {children}
    </div>
  );
}

/** The main navigation, on every page except the editor. On phones it becomes a bar at the bottom. */
export function Sidebar({ route }: { route: Route }) {
  const [collapsed, setCollapsed] = useState(savedCollapsed);
  const [adding, setAdding] = useState(false);
  const projects = useProjects((s) => s.projects);
  const section = route.name === 'home' ? route.section : undefined;
  const toggleLabel = collapsed ? 'Expand sidebar' : 'Collapse sidebar';

  const toggle = () => {
    const next = !collapsed;
    setCollapsed(next);
    try {
      localStorage.setItem(KEY, next ? '1' : '0');
    } catch {
      /* private mode */
    }
  };

  const closeDialog = () => {
    setAdding(false);
    // Show the project that was just added.
    if (useProjects.getState().projects.length > projects.length) navigate({ name: 'tools' });
  };

  return (
    <>
      <nav className={`sidebar ${collapsed ? 'collapsed' : ''}`} aria-label="Main">
        <div className="side-head">
          <a className="side-brand" href="#/" title="SlideCraft">
            <img src="./favicon.svg" alt="" width={30} height={30} />
            <span className="side-label" data-no-translate>SlideCraft</span>
          </a>
          <button className="icon-btn side-toggle" title={toggleLabel} aria-label={toggleLabel} aria-expanded={!collapsed} onClick={toggle}>
            <Icon name="sidebar" />
          </button>
        </div>
        <div className="side-scroll">
          <Group title="Menu">
            <NavLink to={{ name: 'home' }} icon="home" label="Home" active={route.name === 'create' || (route.name === 'home' && !section)} />
            <NavLink to={{ name: 'tools' }} icon="grid" label="All tools" active={route.name === 'tools'} />
            <NavLink to={{ name: 'home', section: 'templates' }} icon="template" label="Templates" active={section === 'templates'} />
            <NavLink to={{ name: 'home', section: 'designs' }} icon="image" label="Your designs" active={section === 'designs'} />
          </Group>
          <Group title="Apps">
            <NavLink to={{ name: 'statistical' }} icon="chart" label="Statistical" active={route.name === 'statistical'} />
          </Group>
          <Group title="My projects">
            {projects.map((p) => {
              const inside = opensInside(p);
              const active = route.name === 'project' && route.id === p.id;
              return (
                <a
                  key={p.id}
                  className={`side-link ${active ? 'active' : ''}`}
                  href={inside ? `#${routePath({ name: 'project', id: p.id })}` : p.url}
                  {...(inside ? {} : { target: '_blank', rel: 'noopener noreferrer' })}
                  title={p.name}
                  aria-current={active ? 'page' : undefined}
                  data-no-translate
                >
                  <span className="side-emoji" aria-hidden="true">{p.icon}</span>
                  <span className="side-label">{p.name}</span>
                </a>
              );
            })}
            <button className="side-link side-add" title="Add a project" onClick={() => setAdding(true)}>
              <Icon name="plus" size={20} />
              <span className="side-label">Add a project</span>
            </button>
          </Group>
        </div>
      </nav>
      {adding && <ProjectDialog onClose={closeDialog} />}
    </>
  );
}
