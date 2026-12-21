import { describe, expect, it } from 'vitest';
import { replacementDraft, retryEdit } from '@agent/device-recovery';

describe('plain copy after a failed local change', () => {
  it('gives a relevant next step and uses a specific refusal before general advice', () => {
    expect(retryEdit('set_selected_button')).toContain('link field');
    expect(retryEdit('set_selected_colors')).toContain('screen size');
    expect(retryEdit('stack_selected_grid', 'SCOPE_MISMATCH')).toContain('whole section');
    expect(retryEdit('set_selected_text', 'STALE_REVISION')).toContain('page changed');
    expect(retryEdit('edit_section', 'VALIDATION_FAILED')).toContain('checks');
    expect(retryEdit('rewrite_page_copy')).toContain('one passage');
    expect(retryEdit('set_selected_text')).toContain('Inspector');
  });
  it('gives a manual path for the refused field and keeps validation failures explicit', () => {
    const report = (name: string, field: string) => retryEdit(name, 'VALIDATION_FAILED', JSON.stringify({ field, text: 'draft content' }));
    for (const [name, detail] of [
      ['stack_selected_grid', 'one column'],
      ['set_selected_colors', 'Text color'],
      ['set_selected_button', 'link field']
    ]) {
      expect(report(name, '')).toContain('checks');
      expect(report(name, '')).toContain(detail);
    }
    expect(report('set_selected_text', 'image.alt')).toContain('Alt text in Inspector');
    expect(report('set_selected_text', 'image.alt')).not.toContain('draft content');
    expect(report('edit_section', 'primaryLink')).toContain('label and its destination');
    expect(retryEdit('edit_section', 'INVALID_ARGUMENT', '{')).toContain('try one replacement');
  });

  const words = 'A desk facing the window.\n\nA chair by the door.';
  const args = (field: string, text: unknown = words) => JSON.stringify({ field, text });
  it('keeps the text of a section assignment or a selected text field', () => {
    expect(replacementDraft('set_selected_text', args('paragraph1'))).toBe(words);
    expect(replacementDraft('set_selected_text', args('image.alt'))).toBe(words);
    expect(replacementDraft('edit_section', JSON.stringify({ action: 'set', nodeId: 'n_hero', field: 'lead', text: words }))).toBe(words);
    expect(retryEdit('edit_section', 'SCOPE_MISMATCH')).toContain('more than this request allows');
    expect(retryEdit('set_selected_style', 'INVALID_ARGUMENT')).toContain('screen size');
  });
  it('does not offer links, files, an incomplete reply, markup or internal fields', () => {
    expect(replacementDraft('edit_section', args('heading'))).toBeUndefined();
    expect(replacementDraft('set_selected_text', args('primaryLink'))).toBeUndefined();
    expect(replacementDraft('set_selected_text', '{"field":"heading","text":"')).toBeUndefined();
    expect(replacementDraft('apply_operations', args('heading'))).toBeUndefined();
    for (const bad of [42, true, '', ' '.repeat(12), 'x'.repeat(2001), 'https://example.com', '<b>Bold</b>', 'x\u202ey']) {
      expect(replacementDraft('set_selected_text', args('heading', bad))).toBeUndefined();
    }
  });
  it('offers a plain draft of a multi-field replacement in reading order only when all parts are safe', () => {
    const draft = (args: object) => replacementDraft('rewrite_page_copy', JSON.stringify(args));
    const request = { paragraph: 'Bring a jacket.', introduction: 'Meet us by the gate.', quote: '', heading: 'A walk at dusk' };
    expect(draft(request)).toBe('A walk at dusk\n\nMeet us by the gate.\n\nBring a jacket.');
    expect(draft({ ...request, quote: '<i>Here</i>' })).toBeUndefined();
    expect(draft({ ...request, link: 'Elsewhere' })).toBeUndefined();
    expect(draft({ ...request, introduction: 'a'.repeat(1999) })).toBeUndefined();
  });
});
