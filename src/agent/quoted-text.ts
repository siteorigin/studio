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
export function withoutQuotedText(text: string, placeholder = ' ') {
  return text.replace(passagePattern, placeholder).replace(/`[^`]+`|‘[^’\n]+’|(?<!\p{L})'[^'\n]+'(?!\p{L})/gu, placeholder);
}

/** An independent instruction from the author to answer only. Retain a
 * placeholder for each quotation so "Do not edit <label>" still has an object. */
export function answerOnly(text: string) {
  const request = withoutQuotedText(maskCode(text), ' @ ').toLowerCase().replaceAll('’', "'");
  return request.split(/[.!?;\n]+/).some((sentence) => {
    const clause = sentence
      .trim()
      .replace(/\s+/g, ' ')
      .replace(/^please[ ,]+/, '')
      .replace(/,? please$/, '');
    return (
      /^(?:(?:only|just) (?:explain|answer|review|inspect)|(?:explain|answer|review|inspect) only|read[ -]only)$/.test(clause) ||
      /^(?:do not|don't) (?:edit|modify|change)(?: (?:anything|the (?:site|page|project)))?$/.test(clause) ||
      /^(?:(?:do not|don't) make (?:any )?|(?:make )?no )(?:edits|changes)$/.test(clause)
    );
  });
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

/** The opening heading named for a new page. When the author specifies a
 * level, offers alternatives or describes another heading, leave it alone. */
export function quotedPageHeading(request: string) {
  if (request.length > 1200 || request !== maskCode(request)) return;
  const [title] = fieldQuotes(request);
  if (!title?.value) return;
  const words = withoutQuotedText(request);
  if (words.match(/\bpages?\b/giu)?.length !== 1 || !/\bpage\b/iu.test(request.slice(0, title.start))) return;
  if (
    /\b(?:h[1-6]|level|heading +(?:[1-6]|one|two|three|four|five|six)|or|instead|without|not|never|don['’]t|only|example|reference|secondary|subheading)\b/iu.test(
      words
    )
  )
    return;
  if (words.match(/\b(?:headings?|headlines?|headed)\b/giu)?.length !== 1) return;
  if (
    /\b(?:headed|(?:use|with) (?:the |a )?(?:(?:main|page|opening) )?(?:heading|headline))\s*:?\s*$/iu.test(request.slice(0, title.start))
  )
    return title.value;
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

// A preservation clause can name unrelated fields. Only accept a list of
// things to leave alone, never a further edit or a contradictory instruction.
function preserveRest(tail: string) {
  const words = tail
    .trim()
    .replace(/^[.!]\s*/, '')
    .replace(/[.!]$/, '');
  if (!words) return true;
  const keep = /^(?:keep|leave) (.+) unchanged$/i.exec(words);
  return (
    !!keep &&
    keep[1]
      .split(/,\s*(?:and )?| and /i)
      .every((part) =>
        /^(?:the )?(?:everything else|rest|images?|photos?|captions?|gallery|layout|buttons?|links?|letters?|styles?|other pages)$/i.test(
          part
        )
      )
  );
}

/** Both the heading and the introduction are supplied. A section name, when
 * present, must identify the opening component on the actual page. */
export function quotedIntroduction(request: string, title: string, section: string) {
  if (request.length > 560 || maskCode(request) !== request) return;
  const pair = fieldQuotes(request);
  if (pair.length !== 2) return;
  const [heading, lead] = pair;
  if (!heading.value || !lead.value) return;
  const command =
    /^(?:on (?:the )?(.+?)(?: page)?,? )?(?:please )?(?:replace|set|change|update) (?:only )?(?:the )?(?:opening|first)(?: (.+?))? (?:heading|headline|title) (?:with|to)$/i.exec(
      request.slice(0, heading.start).trim()
    );
  if (
    !command ||
    (command[1] && command[1].toLowerCase() !== title.toLowerCase()) ||
    (command[2] && command[2].toLowerCase() !== section.toLowerCase())
  )
    return;
  if (
    !/^,?\s*and (?:the |its )?(?:lead|introduction|(?:text|line) below (?:it|the (?:headline|heading))) (?:with|to)$/i.test(
      request.slice(heading.end, lead.start).trim()
    )
  )
    return;
  if (!preserveRest(request.slice(lead.end))) return;
  return { text: heading.value, lead: lead.value };
}

/** Replace one named heading and a complete run of explicitly quoted paragraphs.
 * Keep the author’s paragraph boundaries, including when the copy looks like Markdown. */
export function quotedParagraphs(request: string, title: string) {
  if (request.length > 8192 || !/\bparagraphs\b/i.test(request) || maskCode(request) !== request) return;
  const parts = [...request.matchAll(passagePattern)].map(position);
  if (parts.length < 4 || parts.length > 8 || parts.some((part) => !part.value)) return;
  const [original, heading, ...paragraphs] = parts;
  const start =
    /^(?:on (?:the )?(.+?)(?: page)?(?: only)?,? )?(?:please )?(?:replace|change|update) (?:the )?(?:heading|headline|title)$/i.exec(
      request.slice(0, original.start).trim()
    );
  if (!start || (start[1] && start[1].toLowerCase() !== title.toLowerCase())) return;
  if (!/^(?:with|to)$/i.test(request.slice(original.end, heading.start).trim())) return;
  const body =
    /^(?:\.\s*|,?\s*and )(?:replace|change|set|update) (?:the )?(two|three|four|five|six|[2-6]) paragraphs(?: in (?:that|this|the same) section)? (?:with|to):?$/i.exec(
      request.slice(heading.end, paragraphs[0].start).trim()
    );
  if (!body) return;
  const count = Number(body[1]) || ['two', 'three', 'four', 'five', 'six'].indexOf(body[1].toLowerCase()) + 2;
  if (count !== paragraphs.length) return;
  for (let i = 1; i < count; i++) {
    const separator = request.slice(paragraphs[i - 1].end, paragraphs[i].start).trim();
    if (!/^(?:[,;]|,?\s*and)$/i.test(separator)) return;
  }
  const tail = request
    .slice(paragraphs[count - 1].end)
    .trim()
    .replace(
      /(?:^|(?<=[.!])\s+)check (?:desktop and (?:phone|mobile)|(?:phone|mobile) and desktop)(?: and report (?:any )?(?:issues|limitations))?[.!]?$/i,
      ''
    );
  if (!preserveRest(tail)) return;
  return { original: original.value, text: heading.value, paragraphs: paragraphs.map((part) => part.value) };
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
