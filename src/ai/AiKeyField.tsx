import { useState } from 'react';
import { setClaudeKey, useClaudeKey } from './claude';

/** Enter, replace or remove the Claude API key (stored only in this browser). */
export function AiKeyField() {
  const key = useClaudeKey((s) => s.key);
  const [draft, setDraft] = useState('');
  const [editing, setEditing] = useState(!key);
  if (key && !editing)
    return (
      <div className="ai-key row gap">
        <span className="ai-key-ok">✓ Claude API key saved in this browser (…{key.slice(-4)})</span>
        <button className="btn small ghost" onClick={() => setEditing(true)}>Change</button>
        <button className="btn small ghost" onClick={() => setClaudeKey('')}>Remove</button>
      </div>
    );
  return (
    <div className="ai-key">
      <label className="field">
        <span>Your Claude API key</span>
        <div className="row gap">
          <input
            type="password"
            autoComplete="off"
            spellCheck={false}
            placeholder="sk-ant-…"
            value={draft}
            onChange={(e) => setDraft(e.target.value)}
          />
          <button
            className="btn small primary"
            disabled={!draft.trim()}
            onClick={() => {
              setClaudeKey(draft);
              setDraft('');
              setEditing(false);
            }}
          >
            Save
          </button>
        </div>
      </label>
      <p className="muted small">
        Get a key at{' '}
        <a href="https://console.anthropic.com/settings/keys" target="_blank" rel="noreferrer">console.anthropic.com</a>. It is stored only in this
        browser and sent only to Anthropic. Usage is billed to your Anthropic account. Don't save a key on a shared computer.
      </p>
    </div>
  );
}
