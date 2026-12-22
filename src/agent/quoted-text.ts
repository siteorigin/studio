import { maskCode } from '@shared/chat-mentions';

// Button and section labels are short. A quoted passage the author
// wants kept together can span a much longer sentence.
function quotePattern(limit: number) {
  const pairs = ['""', '“”', '„“', '«»', '「」'];
  return new RegExp(pairs.map(([open, close]) => `${open}[^${close}\\n]{1,${limit}}${close}`).join('|'), 'gu');
}
const labelPattern = quotePattern(160);
const passagePattern = quotePattern(2048);

export function quotedPassages(text: string) {
  return [...text.matchAll(passagePattern)].map((m) => m[0].slice(1, -1).trim()).filter(Boolean);
}

function position(m: RegExpExecArray) {
  return { value: m[0].slice(1, -1).trim(), start: m.index, end: m.index + m[0].length };
}

export function quotes(text: string) {
  return [...text.matchAll(labelPattern)].map(position);
}

export function quotedLabels(text: string) {
  return new Set(
    quotes(text)
      .map((q) => q.value)
      .filter(Boolean)
  );
}

/** Quoted text is copy supplied by the author, not another instruction. */
export function withoutQuotedText(text: string) {
  return text.replace(passagePattern, ' ').replace(/`[^`]+`|‘[^’\n]+’|(?<!\p{L})'[^'\n]+'(?!\p{L})/gu, ' ');
}

/** In an explicit instruction, also accept a pair of single quotation
 * marks. A contraction or possessive inside the label stays unchanged. */
const fieldPattern = new RegExp(
  labelPattern.source +
    '|' +
    /‘(?:[^’\n]|(?<=\p{L})’(?=\p{L})){1,160}’(?!\p{L})|(?<![\p{L}\p{N}])'(?:[^'\n]|(?<=\p{L})'(?=\p{L})){1,160}'(?![\p{L}\p{N}])/u.source,
  'gu'
);

export function fieldQuotes(request: string) {
  return [...request.matchAll(fieldPattern)].map(position);
}

/** Both lines have explicit new text. A subtitle or a line below a heading
 * is not the eyebrow. Never infer the second value from the current page. */
export function quotedHeroCopy(request: string, title: string) {
  if (request.length > 560 || maskCode(request) !== request) return;
  const pair = fieldQuotes(request);
  if (pair.length !== 2) return;
  const [heading, label] = pair;
  if (!heading.value || !label.value) return;
  const prefix = request.slice(0, heading.start).trim();
  const command =
    /^(?:on (?:the )?(.+?)(?: page)?,? )?(?:please )?(?:replace|set|change|update) (?:the )?(?:hero|opening|first)(?: (?:big|main))? (?:heading|headline|title) (?:with|to)$/i.exec(
      prefix
    );
  if (!command || (command[1] && command[1].toLowerCase() !== title.toLowerCase())) return;
  if (
    !/^,?\s*and (?:the |its )?(?:eyebrow|(?:small )?(?:line|label) above (?:it|the (?:headline|heading))) (?:with|to)$/i.test(
      request.slice(heading.end, label.start).trim()
    )
  )
    return;
  const after = request.slice(label.end).trim();
  if (
    !/^[.!]?(?:\s*(?:keep|leave) (?:everything else|the rest|(?:the|both) buttons)(?: (?:alone|unchanged|as (?:they are|it is)))?[.!]?)?$/i.test(
      after
    )
  )
    return;
  return { text: heading.value, eyebrow: label.value };
}

/** A direct instruction to change one quoted field on this page. Exclude
 * discussion, compound requests, attachments and references to other pages. */
export function quotedReplacement(request: string, title: string) {
  if (request.length > 560 || maskCode(request) !== request) return;
  const pair = fieldQuotes(request);
  if (pair.length !== 2) return;
  const [old, next] = pair;
  if (!old.value || !next.value || old.value === next.value) return;
  const before = request.slice(0, old.start).trim();
  const command =
    /^(?:on (?:the )?(.+?)(?: page)?,? )?(?:(?:can|could|would) you )?(?:please )?(?:replace|change|rename|update|set)(?: (?:the|this))?(?: (?:heading|headline|paragraph|text|words|title))?$/i.exec(
      before
    );
  if (!command || (command[1] && command[1].toLowerCase() !== title.toLowerCase())) return;
  if (!/^(?:on this page )?(?:to|with|→|->)$/i.test(request.slice(old.end, next.start).trim())) return;
  const after = request.slice(next.end).trim().replace(/\?$/, '');
  if (!/^[\s.!]*(?:(?:keep|leave) (?:everything else|the rest)(?: (?:alone|unchanged|as it is))?[.!\s]*)?$/i.test(after)) return;
  return { original: old.value, text: next.value };
}
