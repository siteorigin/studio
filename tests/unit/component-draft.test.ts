import { describe, expect, it } from 'vitest';
import { componentDraftKey, copyWords, draftText, readDraft } from '../../src/renderer/src/lib/component-draft';

const rows = [{ key: 'r1', name: 'heading', schema: { type: 'string', label: 'Heading' } }];

describe("a code component's unsaved work as one kept text", () => {
  it('reads back what was kept, and nothing from text it did not write', () => {
    const d = { name: 'Widget', code: '<p>Hi</p>', rows };
    expect(readDraft(draftText(d))).toEqual(d);
    expect(readDraft('<p>Hi</p>')).toBeNull();
    expect(readDraft('{"code":3,"rows":[{"name":"x"}]}')).toEqual({ code: null, rows: null });
  });

  it('is copied as the code itself, with its name and properties in comments', () => {
    const key = `${componentDraftKey('c_1')}~`;
    expect(copyWords(key, draftText({ code: '<p>Hi</p>', rows: null }))).toBe('<p>Hi</p>');
    expect(copyWords('code:new-component', draftText({ name: 'Widget', code: '<p>Hi</p>', rows }))).toMatch(
      /^<p>Hi<\/p>\n<!-- Name: Widget -->\n<!-- Properties\n\[[^]*"label": "Heading"[^]*\n-->$/
    );
    expect(JSON.parse(copyWords(key, draftText({ code: null, rows })))).toEqual([{ name: 'heading', type: 'string', label: 'Heading' }]);
    // Two sharing a code name are both there, with what their settings have not taken yet.
    const twice = [
      { ...rows[0], schema: { type: 'string', label: 'First --> one' } },
      {
        key: 'r2',
        name: 'heading',
        schema: { type: 'enum', label: 'Second' },
        options: [{ key: 'o1', label: 'Wide', value: 'wide' }],
        drafts: { max: { text: 'lots', message: 'No.' } }
      }
    ];
    expect(JSON.parse(copyWords(key, draftText({ code: null, rows: twice })))).toEqual([
      { name: 'heading', type: 'string', label: 'First --> one' },
      { name: 'heading', type: 'enum', label: 'Second', options: [{ label: 'Wide', value: 'wide' }], refused: { max: 'lots' } }
    ]);
    expect(copyWords(key, draftText({ code: '<p>Hi</p>', rows: twice })).match(/-->/g)).toHaveLength(1);
    // Any other editor's copy is its text, whatever it reads like.
    expect(copyWords('code:file:data.json', '{"code":"x","rows":null}')).toBe('{"code":"x","rows":null}');
  });
});
