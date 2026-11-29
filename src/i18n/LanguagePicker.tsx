import { useRef, useState } from 'react';
import { useDismiss } from '../ui/ContextMenu';
import { LANGUAGES, languageName } from '../ai/translate';
import { setUiLanguage, UI_DICTIONARY_LANGS, useUiLanguage } from './uiLanguage';

/** Globe button that switches the language of SlideCraft's own menus and buttons. */
export function LanguagePicker({ light }: { light?: boolean }) {
  const { lang, machine } = useUiLanguage();
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  useDismiss(open, ref, () => setOpen(false));
  return (
    <div className="menu-wrap" ref={ref} data-no-translate>
      <button className={`lang-btn ${light ? 'on-dark' : ''}`} title="App language" aria-label="App language" aria-haspopup="menu" aria-expanded={open} onClick={() => setOpen((o) => !o)}>
        🌐 <span className="lang-code">{lang.toUpperCase()}</span>
      </button>
      {open && (
        <div className="dropdown lang-menu" role="menu">
          <div className="dd-section">App language</div>
          {LANGUAGES.map((l) => (
            <button
              key={l.code}
              role="menuitemradio"
              aria-checked={lang === l.code}
              onClick={() => {
                setOpen(false);
                void setUiLanguage(l.code);
              }}
            >
              <span className="fm-icon" aria-hidden="true">{lang === l.code ? '●' : '○'}</span>
              <span className="grow">{l.name}</span>
              {l.code !== 'en' && !UI_DICTIONARY_LANGS.includes(l.code) && <span className="muted small">auto</span>}
            </button>
          ))}
          {lang !== 'en' && machine === 'unavailable' && (
            <p className="muted small lang-note">
              {UI_DICTIONARY_LANGS.includes(lang)
                ? `Most of the app is in ${languageName(lang)}. A few rare messages stay in English.`
                : `${languageName(lang)} needs the translator built into Google Chrome. In this browser the app stays in English.`}
            </p>
          )}
        </div>
      )}
    </div>
  );
}
