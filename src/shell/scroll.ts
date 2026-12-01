import type { HomeSection } from '../app/router';

/** Show a part of the home page, or its top. */
export function scrollToSection(section: HomeSection | undefined) {
  if (section) document.getElementById(`dash-${section}`)?.scrollIntoView({ block: 'start' });
  else window.scrollTo({ top: 0 });
}
