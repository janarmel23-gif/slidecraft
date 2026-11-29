import { useEffect } from 'react';
import { clearNotice, useNotice } from '../io/pptx/browser';
import { Icon } from '../ui/Icon';

/** Toast under the top bar for import/export results and their caveats. */
export function NoticeBar() {
  const notice = useNotice();
  useEffect(() => {
    if (!notice || notice.warnings.length) return;
    const t = setTimeout(clearNotice, notice.link ? 9000 : 4000);
    return () => clearTimeout(t);
  }, [notice]);
  if (!notice) return null;
  return (
    <div className={`notice ${notice.tone}`} role="status">
      <div className="notice-body">
        <strong>{notice.title}</strong>
        {notice.link && (
          <a className="notice-link" href={notice.link.href} target="_blank" rel="noreferrer">
            {notice.link.label} ↗
          </a>
        )}
        {notice.warnings.length > 0 && (
          <ul>
            {notice.warnings.map((w) => (
              <li key={w}>{w}</li>
            ))}
          </ul>
        )}
      </div>
      <button className="icon-btn" title="Dismiss" onClick={clearNotice}>
        <Icon name="x" size={16} />
      </button>
    </div>
  );
}
