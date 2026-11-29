import { describe, expect, it } from 'vitest';
import { parseRange } from './ExportDialog';
import { buildPlayerHtml } from '../htmlExport';
import { createPresentation } from '../../model/factories';

describe('export helpers', () => {
  it('parses slide ranges', () => {
    expect(parseRange('1-3, 5', 10)).toEqual([0, 1, 2, 4]);
    expect(parseRange('4-2, 99, x', 5)).toEqual([1, 2, 3]);
  });
  it('builds a standalone player page that cannot be broken out of', () => {
    const deck = createPresentation({ title: 'Plants </script><b>' });
    deck.slides[0].notes = '</script><script>alert(1)</script>';
    const html = buildPlayerHtml(deck, 'console.log("</script>")', 'body{}');
    expect(html.match(/<\/script>/g)).toHaveLength(2); // only our own two closing tags
    expect(html).toContain('<title>Plants &lt;/script&gt;&lt;b&gt;</title>');
    const json = html.split('id="slidecraft-deck">')[1].split('</script>')[0];
    expect(JSON.parse(json).slides[0].notes).toBe(deck.slides[0].notes);
  });
});
