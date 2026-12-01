import { useState, type FormEvent } from 'react';
import { Modal } from '../ui/Modal';
import { canOpenInside, normalizeUrl, saveProject, type Project } from './projects';

const ICONS = ['🔗', '🏥', '📊', '📋', '🧾', '👥', '📁', '🎵', '🎓', '🔧', '🔒', '🌐'];

/** Add or edit one of the user's own websites and systems. */
export function ProjectDialog({ project, onClose }: { project?: Project; onClose: () => void }) {
  const [name, setName] = useState(project?.name ?? '');
  const [address, setAddress] = useState(project?.url ?? '');
  const [description, setDescription] = useState(project?.description ?? '');
  const [icon, setIcon] = useState(project?.icon || ICONS[0]);
  const [inside, setInside] = useState(project?.inside ?? false);
  const [tried, setTried] = useState(false);
  const url = normalizeUrl(address);
  const insideOk = !url || canOpenInside(url);

  const submit = (e: FormEvent) => {
    e.preventDefault();
    setTried(true);
    if (!name.trim() || !url) return;
    saveProject({ id: project?.id, name: name.trim(), url, icon, description: description.trim(), inside: inside && insideOk });
    onClose();
  };

  return (
    <Modal title={project ? 'Edit project' : 'Add a project'} onClose={onClose}>
      <form className="project-form" onSubmit={submit} noValidate>
        <label>
          <span>Name</span>
          <input value={name} maxLength={60} placeholder="My project" onChange={(e) => setName(e.target.value)} aria-invalid={tried && !name.trim()} autoFocus />
        </label>
        {tried && !name.trim() && <p className="error small">Type a name.</p>}
        <label>
          <span>Web address</span>
          <input type="url" value={address} placeholder="https://mysite.netlify.app" onChange={(e) => setAddress(e.target.value)} aria-invalid={tried && !url} />
        </label>
        {tried && !url && <p className="error small">Type a web address, such as https://mysite.netlify.app or http://localhost:3000. A website can't open folders on this computer.</p>}
        <label>
          <span>Description (optional)</span>
          <input value={description} maxLength={140} onChange={(e) => setDescription(e.target.value)} />
        </label>
        <div className="icon-choices" role="radiogroup" aria-label="Icon">
          {ICONS.map((i) => (
            <button key={i} type="button" role="radio" aria-checked={icon === i} aria-label={i} className={icon === i ? 'active' : ''} onClick={() => setIcon(i)}>
              {i}
            </button>
          ))}
        </div>
        <label className="project-check">
          <input type="checkbox" checked={inside && insideOk} disabled={!insideOk} onChange={(e) => setInside(e.target.checked)} />
          <span>Open it inside this page</span>
        </label>
        <p className="muted small">
          {insideOk
            ? 'Some websites refuse to be shown inside another page. If yours stays blank, turn this off and it opens in a new tab.'
            : 'Browsers only show https:// addresses inside this page, so this one opens in a new tab.'}
        </p>
        <p className="muted small">Your projects are saved in this browser only. Nobody else sees them.</p>
        <div className="row gap project-form-actions">
          <button type="button" className="btn" onClick={onClose}>Cancel</button>
          <button type="submit" className="btn primary">Save</button>
        </div>
      </form>
    </Modal>
  );
}
