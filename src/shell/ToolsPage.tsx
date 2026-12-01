import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { navigate, routePath } from '../app/router';
import { FORMAT_GROUPS } from '../templates/designs/formats';
import { GenerateDialog } from '../templates/ui/TemplateDialogs';
import { ACCEPT_UPLOADS, importFile } from '../io/pptx/browser';
import { GoogleAccount } from '../cloud/ui/GoogleAccount';
import { LanguagePicker } from '../i18n/LanguagePicker';
import { Icon } from '../ui/Icon';
import { ProjectDialog } from './ProjectDialog';
import { opensInside, removeProject, useProjects, type Project } from './projects';

type Section = 'Reports & statistics' | 'Create a design' | 'Presentations & files' | 'My projects';
const SECTIONS: Section[] = ['Reports & statistics', 'Create a design', 'Presentations & files', 'My projects'];

interface Tool {
  id: string;
  section: Section;
  name: string;
  about: string;
  icon: string;
  /** Extra words the search finds it by. */
  words?: string;
  href?: string;
  action?: 'generate' | 'upload';
}

const TOOLS: Tool[] = [
  {
    id: 'statistical',
    section: 'Reports & statistics',
    name: 'Statistical',
    about: 'Turn Excel, CSV and PDF files into checked, interactive reports. Download as Excel, PowerPoint, PDF or video.',
    icon: '📈',
    words: 'statistics statistical report dashboard analyst forecast chart mswd performance briefing combine files audit ocr json word xlsx infographic video kpi',
    href: `#${routePath({ name: 'statistical' })}`,
  },
  ...FORMAT_GROUPS.map(
    (g): Tool => ({ id: `create-${g.id}`, section: 'Create a design', name: g.id, about: g.blurb, icon: g.icon, words: 'new blank design create', href: `#${routePath({ name: 'create', id: g.id })}` }),
  ),
  {
    id: 'generate',
    section: 'Presentations & files',
    name: 'Generate a presentation',
    about: 'Type a topic and get a full deck, with AI writing if you want it',
    icon: '✨',
    words: 'ai lesson slides teaching quiz write',
    action: 'generate',
  },
  { id: 'upload', section: 'Presentations & files', name: 'Upload PowerPoint', about: 'Open a .pptx or SlideCraft project file and edit it', icon: '📤', words: 'import pptx open file', action: 'upload' },
  { id: 'templates', section: 'Presentations & files', name: 'Templates', about: 'Ready-made designs for slides, posts, print, lessons and more', icon: '🎨', words: 'gallery teaching grade subject', href: '#/templates' },
  { id: 'designs', section: 'Presentations & files', name: 'Your designs', about: 'Everything you made, saved in this browser', icon: '📁', words: 'recent saved files my work', href: '#/designs' },
];

const projectTool = (p: Project): Tool => ({
  id: p.id,
  section: 'My projects',
  name: p.name,
  about: p.description || new URL(p.url).host,
  icon: p.icon,
  words: p.url,
  href: opensInside(p) ? `#${routePath({ name: 'project', id: p.id })}` : p.url,
});

/** One page with every tool: designs, Statistical, and the user's own websites and systems. */
export function ToolsPage() {
  const projects = useProjects((s) => s.projects);
  const [query, setQuery] = useState('');
  const [filter, setFilter] = useState<Section | 'All'>('All');
  const [generating, setGenerating] = useState(false);
  const [editing, setEditing] = useState<Project | 'new' | null>(null);
  const [status, setStatus] = useState<{ busy?: string; error?: string }>({});
  const fileRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    document.title = 'All tools · SlideCraft';
    window.scrollTo({ top: 0 });
  }, []);

  const found = useMemo(() => {
    const words = query.toLowerCase().split(/\s+/).filter(Boolean);
    return [...TOOLS, ...projects.map(projectTool)].filter((t) => {
      if (filter !== 'All' && t.section !== filter) return false;
      const text = `${t.name} ${t.about} ${t.section} ${t.words ?? ''}`.toLowerCase();
      return words.every((w) => text.includes(w));
    });
  }, [query, filter, projects]);

  const open = async (file: File | undefined) => {
    if (!file) return;
    setStatus({ busy: file.name });
    try {
      const deck = await importFile(file);
      navigate({ name: 'edit', id: deck.id });
    } catch (e) {
      setStatus({ error: e instanceof Error ? e.message : 'Import failed' });
    }
  };

  const run = (t: Tool) => (t.action === 'generate' ? setGenerating(true) : fileRef.current?.click());
  const noMatch = found.length === 0 && (query.trim() !== '' || filter !== 'My projects');

  return (
    <div className="dash tools">
      {status.busy && <div className="drop-overlay busy">Opening {status.busy}…</div>}
      <header className="dash-header">
        <div className="brand">
          <img src="./favicon.svg" alt="" width={32} height={32} />
          <span data-no-translate>SlideCraft</span>
        </div>
        <div className="row gap">
          <LanguagePicker light />
          <GoogleAccount light />
        </div>
      </header>

      <section className="dash-hero tools-hero">
        <h1>All the tools you want are here</h1>
        <p>Designs, presentations, statistical reports and your own projects in one place.</p>
        <label className="gallery-search">
          <Icon name="search" size={18} />
          <input type="search" placeholder="Search tools (e.g. report, poster, excel, video)" value={query} onChange={(e) => setQuery(e.target.value)} aria-label="Search tools" />
        </label>
        <div className="chips" role="tablist" aria-label="Tool categories">
          {(['All', ...SECTIONS] as const).map((s) => (
            <button key={s} role="tab" aria-selected={filter === s} className={`chip ${filter === s ? 'active' : ''}`} onClick={() => setFilter(s)}>
              {s === 'All' ? 'All tools' : s}
            </button>
          ))}
        </div>
        {status.error && <p className="error">{status.error}</p>}
        <input
          ref={fileRef}
          type="file"
          accept={ACCEPT_UPLOADS}
          hidden
          onChange={(e) => {
            void open(e.target.files?.[0]);
            e.target.value = '';
          }}
        />
      </section>

      {noMatch && <p className="muted tools-none">No tools match. Try another word.</p>}
      {SECTIONS.map((s) => {
        const tools = found.filter((t) => t.section === s);
        const mine = s === 'My projects' && (filter === 'All' || filter === s) && !query.trim();
        if (!tools.length && !mine) return null;
        return (
          <section key={s} className="dash-list tools-section">
            <h2>{s}</h2>
            <div className="tool-grid">
              {tools.map((t) => {
                const project = projects.find((p) => p.id === t.id);
                return (
                  <ToolCard key={t.id} tool={t} onRun={() => run(t)} own={!!project}>
                    {project && (
                      <div className="tool-actions">
                        <button className="icon-btn" title="Edit" aria-label={`Edit ${project.name}`} onClick={() => setEditing(project)}><Icon name="edit" size={16} /></button>
                        <button
                          className="icon-btn danger"
                          title="Remove"
                          aria-label={`Remove ${project.name}`}
                          onClick={() => window.confirm(`Remove "${project.name}" from your tools? The website itself is not changed.`) && removeProject(project.id)}
                        >
                          <Icon name="trash" size={16} />
                        </button>
                      </div>
                    )}
                  </ToolCard>
                );
              })}
              {mine && (
                <button className="tool-card tool-add" onClick={() => setEditing('new')}>
                  <span className="tool-icon"><Icon name="plus" size={22} /></span>
                  <span className="tool-text">
                    <span className="tool-name">Add a project</span>
                    <span className="muted small">Put any website or system of yours here and in the sidebar</span>
                  </span>
                </button>
              )}
            </div>
          </section>
        );
      })}

      {generating && <GenerateDialog onClose={() => setGenerating(false)} />}
      {editing && <ProjectDialog project={editing === 'new' ? undefined : editing} onClose={() => setEditing(null)} />}
      <footer className="dash-footer">Developed by: Jan Armel Java Ajeno</footer>
    </div>
  );
}

function ToolCard({ tool, own, onRun, children }: { tool: Tool; own: boolean; onRun: () => void; children?: ReactNode }) {
  const body = (
    <>
      <span className="tool-icon" aria-hidden="true">{tool.icon}</span>
      <span className="tool-text" data-no-translate={own || undefined}>
        <span className="tool-name">{tool.name}</span>
        <span className="muted small">{tool.about}</span>
      </span>
    </>
  );
  const outside = tool.href && !tool.href.startsWith('#');
  return (
    <div className="tool-item">
      {tool.href ? (
        <a className="tool-card" href={tool.href} {...(outside ? { target: '_blank', rel: 'noopener noreferrer' } : {})}>
          {body}
        </a>
      ) : (
        <button className="tool-card" onClick={onRun}>
          {body}
        </button>
      )}
      {children}
    </div>
  );
}
