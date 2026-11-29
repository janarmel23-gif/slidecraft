import { useBgRemoval, BG_MODEL_SIZE } from './removeBackground';

/** Floating progress for the background remover (it can run while you keep editing). */
export function BgStatus() {
  const { status, download, error } = useBgRemoval();
  if (!status && !error) return null;
  return (
    <div className={`bg-status ${error && !status ? 'is-error' : ''}`} role="status" aria-live="polite">
      {status ? (
        <>
          <span className="spinner" aria-hidden="true" />
          <span>
            {download != null ? `Downloading the background remover (${BG_MODEL_SIZE}, first time only)… ${download}%` : status}
          </span>
        </>
      ) : (
        <>
          <span>Background removal: {error}</span>
          <button className="btn small ghost" onClick={() => useBgRemoval.setState({ error: '' })}>Dismiss</button>
        </>
      )}
    </div>
  );
}
