import type { ChatContext } from '@shared/api';
import type { ToolErrorCode } from '@shared/ops';
import { safeJson } from './sse';

/** A local edit can fail after drafting a useful replacement. Only ordinary copy from
 * a parsed, offered text assignment belongs on the card. Never recover fragments of an
 * invalid response, a tool error, code, a link target or private reasoning. */
export function replacementDraft(name: string, args: string): string | undefined {
  if (name === 'rewrite_page_copy') {
    const data = safeJson(args);
    const fields = ['heading', 'introduction', 'paragraph', 'quote'];
    if (!data || typeof data !== 'object' || Array.isArray(data) || Object.keys(data).some((key) => !fields.includes(key))) return;
    const paragraphs: string[] = [];
    for (const key of fields) {
      if (!Object.hasOwn(data, key)) continue;
      const text = (data as Record<string, unknown>)[key];
      if (key === 'quote' && text === '') continue;
      const safe = replacementDraft('set_selected_text', JSON.stringify({ field: 'text', text }));
      if (!safe) return;
      paragraphs.push(safe);
    }
    const draft = paragraphs.join('\n\n');
    return draft && draft.length <= 2000 ? draft : undefined;
  }
  if (name !== 'set_selected_text' && name !== 'edit_section') return;
  const data = safeJson(args);
  if (!data || typeof data !== 'object' || !('text' in data) || !('field' in data)) return;
  if (name === 'edit_section' && (!('action' in data) || data.action !== 'set' || !('nodeId' in data) || typeof data.nodeId !== 'string'))
    return;
  const keys = name === 'edit_section' ? ['action', 'nodeId', 'field', 'text'] : ['field', 'text'];
  if (Object.keys(data).some((k) => !keys.includes(k))) return;
  const { text, field } = data;
  if (
    typeof field !== 'string' ||
    !/^(?:heading|headline|title|lead|intro|subheading|supportingText|body|text|description|paragraph\d*|caption|(?:\w+\.)?alt)$/.test(
      field
    )
  )
    return;
  return draftText(text);
}

/** Plain, copyable text may appear on a result card. A direct request to
 * see the author's words unsaved uses the same limits as a recovered draft. */
export function draftText(text: unknown) {
  if (typeof text !== 'string' || text.length > 2000 || /[<>\p{Cf}\u0000-\u0008\u000b-\u001f]|https?:\/\//iu.test(text)) return;
  return text.trim() || undefined;
}

/**
 * What the author can do by hand when a request ends with nothing changed, for what the editor had open when it was
 * sent: Layers and Inspector hold a page's own elements, and nothing of an entry, a listing or a search setting.
 */
export function manualRoute(ctx: Pick<ChatContext, 'post' | 'seo' | 'listing' | 'template'> | null | undefined): string | null {
  if (ctx?.post) return 'Ask for one paragraph or one detail at a time, or edit the entry yourself in Content.';
  if (ctx?.seo) return 'Ask for one search title or description at a time, or type it yourself in the SEO view.';
  if (ctx?.listing) return 'Ask for one change to this index at a time, or set its title and description yourself in the SEO view.';
  if (ctx?.template) return 'Select one part of the layout and ask for one change, or change it yourself in Inspector.';
  return null;
}

/** Give a next action that fits the refused step. Never echo provider or tool arguments. */
export function retryEdit(name: string, code?: ToolErrorCode, args?: string): string {
  if (code === 'SCOPE_MISMATCH')
    return 'The edit would affect more than this request allows. Select the whole section if you want to change it, then try again.';
  if (code === 'STALE_REVISION')
    return 'The page changed during the edit. Check it, then select the part you want to change and try again.';
  const checks = code === 'VALIDATION_FAILED' ? 'The change didn’t pass the site’s checks. ' : '';
  if (name === 'set_selected_button')
    return (
      (checks || 'The assistant couldn’t set up the button. ') + 'Choose its page in the link field in Inspector, then check it in Preview.'
    );
  if (name === 'stack_selected_grid')
    return (
      (checks || 'The assistant couldn’t stack the items. ') +
      'In Inspector, choose the screen size and try one column in Layout. Check each caption against its image and review the reading order in Layers.'
    );
  if (name === 'set_selected_colors')
    return (
      (checks || 'The assistant couldn’t apply both colors. ') +
      'In Inspector, choose the screen size and check Background and Text color under Appearance. Select individual text parts if needed.'
    );
  if (name === 'set_selected_style')
    return (checks || 'The assistant couldn’t apply the style. ') + 'Select one item and ask for one change, naming the screen size.';
  if (name === 'rewrite_page_copy')
    return (
      (checks || 'The assistant couldn’t finish the rewrite. ') +
      'Select the opening and the story separately, then replace one passage at a time.'
    );
  if (name === 'edit_section' || name === 'set_selected_text') {
    const data = args && safeJson(args);
    const field = data && typeof data === 'object' && 'field' in data ? data.field : undefined;
    const problem = checks || 'The assistant couldn’t apply the edit. ';
    if (typeof field === 'string' && /^(?:\w+\.)?alt$/.test(field))
      return problem + 'Select the image and edit Alt text in Inspector. Caption appears on the page.';
    if (typeof field === 'string' && /(?:link|button|primaryLabel|secondaryLabel)$/i.test(field))
      return problem + 'Select the button in Inspector. Set both the label and its destination, then check the link in Preview.';
    return problem + 'Select the text and try one replacement in quotes, or edit the field in Inspector.';
  }
  return (checks || 'The assistant couldn’t apply the change. ') + 'Select the part you want to change and try one edit at a time.';
}
