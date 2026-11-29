import { describe, expect, it } from 'vitest';
import { extractJson } from './engine';
import { cleanReply, schemaFromTemplate, textToHtml } from './tasks';
import type { SlideSpec } from '../../templates/blueprints';

describe('built-in AI helpers', () => {
  it('builds a schema with the exact template shape', () => {
    const quiz: SlideSpec = { kind: 'quiz', title: 'T', question: 'Q', options: ['a', 'b', 'c'], answer: 1 };
    const s = schemaFromTemplate(quiz) as { properties: Record<string, { minItems?: number; maximum?: number }>; required: string[] };
    expect(s.required).toEqual(['title', 'question', 'options', 'answer', 'notes']);
    expect(s.properties.options.minItems).toBe(3);
    expect(s.properties.answer.maximum).toBe(2);
    expect(s.properties).not.toHaveProperty('kind');
  });

  it('pulls JSON out of chatty model output', () => {
    expect(extractJson('Sure! ```json\n{"title":"Rain {drops}","n":[1,2]}\n``` hope it helps')).toEqual({ title: 'Rain {drops}', n: [1, 2] });
    expect(extractJson('no json here')).toBeNull();
    expect(extractJson('{"broken": ')).toBeNull();
  });

  it('cleans replies and turns them into slide HTML', () => {
    expect(cleanReply('Sure! Here is the text:\n"- Plants make food\n- They need light"')).toBe('Plants make food\nThey need light');
    expect(textToHtml('One\nTwo', true)).toBe('<ul><li><p>One</p></li><li><p>Two</p></li></ul>');
    expect(textToHtml('A < B', false)).toBe('<p>A &lt; B</p>');
  });
});
