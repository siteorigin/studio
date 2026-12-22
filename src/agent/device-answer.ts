import { isUntouchedStarterPart } from '@shared/starter-parts';
import type { ProjectState } from '@shared/types';
import { maskCode } from '@shared/chat-mentions';
import { quotedLabels, withoutQuotedText } from './quoted-text';

const counts = ['zero', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten', 'eleven', 'twelve'];
const COUNT = '(\\d{1,2}|' + counts.slice(1).join('|') + ')';
const PREFIX = new RegExp('\\b(at most|no more than|up to|under|less than|fewer than|maximum of) ' + COUNT + ' words?\\b', 'i');
const SUFFIX = new RegExp('\\b' + COUNT + ' words? (?:or (?:less|fewer)|max(?:imum)?)\\b', 'i');
const REVISE = /\b(?:revise|rewrite|reword|rephrase|different (?:version|wording)|distinct (?:version|wording)|try again)\b/i;
const HEADLINE = /\b(?:head(?:line|ing)|title|tagline|slogan)s?\b/i;
const PHOTO =
  /\b(?:alt(?:ernative)?[- ]text|alt description|(?:what (?:can you|do you) see|describe|description of)[^.!?\n]{0,36}\b(?:photo|picture|image))\b/i;
const SEE =
  /\bI (?:can see|see|saw|checked|verified) (?!only |(?:the |a |an )?(?:alt |alternative |saved |existing |current |text|description|caption|page|field|setting|file|name|link))/i;
const CONFIRM =
  /\b(?:matches (?:what|the (?:picture|image|photo|scene))|(?:is|looks|seems|that['’]s|it['’]s) (?:(?:already|both|clear and|quite|perfectly|factually|visually) )*(?:accurate|correct))\b/i;
const VISIBLE = /\b(?:the |this )?(?:photo|image|picture) (?:shows|depicts|contains)\b/i;
const QUALIFIED =
  /\b(?:can['’]t|cannot|unable to|couldn['’]t|haven['’]t|don['’]t|check (?:if|that|whether)|(?:if|whether|provided|assuming)|according to|(?:saved|existing|current|alt) (?:text|description) (?:says|reads|describes))\b/i;

/** These are the controls the Inspector actually exposes on the selected
 * component. A missing color on the root doesn't mean custom code is needed. */
export function appearanceAdvice(appearance: unknown): string | undefined {
  if (!appearance || typeof appearance !== 'object') return;
  const a = appearance as Record<string, unknown>;
  if (
    a.editable !== true ||
    !Array.isArray(a.backgroundParts) ||
    !a.backgroundParts.length ||
    !Array.isArray(a.textColorParts) ||
    !a.textColorParts.length
  )
    return;
  return [
    'Select the section and choose Inspect, then All sizes and Appearance.',
    'Choose Custom under Background on the part you want to change.',
    a.sectionTextColor
      ? 'Set Text color on the section. Check any parts with their own colors.'
      : 'Select each text part in turn and set its Text color to Custom.',
    'These controls work with Developer mode off.',
    ...(a.variants && typeof a.variants === 'object' && 'tone' in a.variants
      ? ['Tone chooses a preset for this section. Its colors depend on the theme.']
      : []),
    'Site styles change every use of a shared color. Check the result in Preview.'
  ].join(' ');
}

function unverified(answer: string) {
  return answer
    .split(/[.!?\n]+|,\s+(?=which\b|but\b|and (?:it|that|the)\b)/i)
    .some((sentence) => SEE.test(sentence) || ((CONFIRM.test(sentence) || VISIBLE.test(sentence)) && !QUALIFIED.test(sentence)));
}

/** A tentative description can be useful without pixel access. Distinguish
 * it from a verified one even in an answer to a multi-part question. */
export function photoCheck(request: string, answer: string) {
  if (
    !PHOTO.test(request) ||
    !/\b(?:suggest|give|write|draft|accurate|truthful|propose|recommend|describe|what (?:can you|do you) see)\b/i.test(request)
  )
    return '';
  if (
    /\b(?:can['’]t|cannot|couldn['’]t|unable to|no access to|haven['’]t|don['’]t|can only)\b[^.!?\n]{0,38}\b(?:see|view|inspect|verify|access|picture|photo|image|read)\b|\b(?:check|confirm|compare)\b[^.!?\n]{0,52}\b(?:image|photo|picture)\b/i.test(
      answer
    )
  )
    return '';
  return 'I can’t see the photo. Check the suggested Alt text against the image before using it.';
}

function photoFallback(request: string, answer: string) {
  // A bundled answer often ends with a photo suggestion after the title and search
  // description. Keep those separate paragraphs when the photo needs a human check.
  const note =
    'I can read the saved description, but I can’t see the photo. Check the Alt text in Inspector against the photo before using it.';
  if (!/\b(?:headlines?|headings?|titles?|search|SEO)\b/i.test(request)) return note;
  const blocks = answer.split(/\n\s*\n/);
  const photo = blocks.findIndex((block) => PHOTO.test(block) || unverified(block));
  return [...blocks.slice(0, Math.max(0, photo)), note].join('\n\n');
}

function wordLimit(text: string) {
  const request = withoutQuotedText(maskCode(text));
  const single =
    REVISE.test(request) &&
    HEADLINE.test(request) &&
    !/\b(?:paragraphs?|options?|descriptions?|summary|bullet|SEO|captions?)\b/i.test(request);
  if (!HEADLINE.test(request) || (!single && /\b(?:headlines|headings|titles|taglines|slogans)\b/i.test(request))) return;
  // A separate paragraph or search description can have its own limit.
  const pieces = request.split(/[.!?;\n]|,\s+(?=(?:a|an|the|then|and)\b)|\band (?:a|an|the)\b/i);
  const headline = pieces.find((part) => (single || HEADLINE.test(part)) && (PREFIX.test(part) || SUFFIX.test(part)));
  if (!headline) return;
  const before = PREFIX.exec(headline);
  const count = (before?.[2] ?? SUFFIX.exec(headline)?.[1])?.toLowerCase();
  if (!count) return;
  const n = Number(count) || counts.indexOf(count);
  const limit = before && /^(?:under|less than|fewer than)$/i.test(before[1]) ? n - 1 : n;
  if (limit > 0) return limit;
}

/** Pass unambiguous, quoted individual words back to the model as data. Only
 * a short list of words, never arbitrarily long instructions or file contents. */
function requiredWords(text: string) {
  const clause = maskCode(text)
    .split(/[.!?;\n]/)
    .find(
      (part) =>
        /\b(?:keep(?:ing)?|retain(?:s|ing)?|include|use|using)\s+(?:(?:both|the|these|words?)\s+)*["“‘']/i.test(part) &&
        !/\b(?:don't|don’t|do not|avoid|except|instead of|or|without|original)\b/i.test(part)
    );
  if (!clause) return [];
  const specified = [...quotedLabels(clause.replace(/‘([^’\n]+)’|(?<!\p{L})'([^'\n]+)'(?!\p{L})/gu, '“$1$2”'))];
  if (
    !specified.length ||
    specified.length > 4 ||
    !specified.every((s) => s.length <= 40 && /^[\p{L}\p{N}][\p{L}\p{M}\p{N}]*(?:[-'’][\p{L}\p{M}\p{N}]+)*$/u.test(s))
  )
    return [];
  return specified;
}

// The author can ask for new copy and for help with the image in the
// opening section at the same time. Supply just that evidence up front
// when reading more starter copy would suggest made-up business details.
export function openingPhoto(state: ProjectState, pageId: string, request: string) {
  if (
    !PHOTO.test(request) ||
    !HEADLINE.test(request) ||
    !/\b(?:main|opening|first|hero) (?:photo|image|picture)\b/i.test(request) ||
    !/\b(?:suggest|draft|propose|write)\b/i.test(request)
  )
    return;
  const page = state.pages[pageId];
  if (!page || (pageId !== state.site.homePageId && /\bhome ?page\b/i.test(request))) return;
  const first = page.nodes[page.rootIds[0]];
  if (!first || first.kind !== 'instance' || !isUntouchedStarterPart(state, { kind: 'section', pageId, nodeId: first.id })) return;
  const fields = Object.entries(state.components[first.definitionId]?.properties ?? {}).filter(([, p]) => p.type === 'image');
  if (fields.length !== 1) return;
  const image = first.props[fields[0][0]];
  if (
    !image ||
    typeof image !== 'object' ||
    !('assetId' in image) ||
    !image.assetId ||
    !('alt' in image) ||
    typeof image.alt !== 'string' ||
    !image.alt.trim() ||
    image.alt.length > 500 ||
    ('decorative' in image && image.decorative)
  )
    return;
  return {
    section: 'First section',
    savedAlt: image.alt,
    verified: false,
    note: 'The saved description is a starting point for a photo suggestion only. Draft from the author’s facts now. The page contains example copy.'
  };
}

/** A local model can treat the invented stories on every page as facts
 * about the business. When the whole current page is still sample material
 * and the author supplies their own subject, draft from those words. A
 * request about existing content, another page or the app keeps its tools. */
export function draftFromBrief(state: ProjectState, pageId: string, request: string) {
  if (request.length > 1200 || request.includes('?') || maskCode(request) !== request) return false;
  const intent = withoutQuotedText(request);
  if (
    !/\b(?:suggest|draft|propose|write)\b/i.test(intent) ||
    !/\b(?:headlines|headings|titles|taglines|slogans)\b/i.test(intent) ||
    !/\b(?:we|I) (?:[\p{L}’'-]+ ){3,}/iu.test(intent) ||
    !/\b(?:this page|home ?page)\b/i.test(intent) ||
    /\b(?:where|which|what|how (?:can|do|to)|settings|link|compare|review|check|current|existing|based on|match|read|find|look up|show|pages|help|other|previous|already|price|address|contact|from (?:the|my|our) (?:site|website))\b/i.test(
      intent
    )
  )
    return false;
  const page = state.pages[pageId];
  if (!page || !page.rootIds.length || (/\bhome ?page\b/i.test(intent) && page.id !== state.site.homePageId)) return false;
  if (PHOTO.test(intent) && !openingPhoto(state, pageId, intent)) return false;
  if (/\b(?:images?|pictures?|photos?)\b/i.test(intent) && !PHOTO.test(intent)) return false;
  return (
    isUntouchedStarterPart(state, { kind: 'seo', pageId }) &&
    page.rootIds.every((nodeId) => isUntouchedStarterPart(state, { kind: 'section', pageId, nodeId }))
  );
}

/** An explicit instruction at the start of the final paragraph, separate
 * from pasted material. Defer other or ambiguous pages to the model. */
export function readCurrentPageFirst(state: ProjectState, pageId: string, request: string): boolean {
  const page = state.pages[pageId];
  if (!page || request.includes('```')) return false;
  const text = request.trimEnd().replaceAll('\r\n', '\n');
  const last = text.lastIndexOf('\n\n');
  const paragraph = (last < 0 ? text : text.slice(last + 2)).trimStart();
  const match = /^(?:please )?(?:first[, ]+)?read (?:the )?([^\n.!?]{1,120}?) page\b/iu.exec(paragraph);
  if (!match) return false;
  const name = match[1].trim().toLowerCase();
  if (name === 'this' || name === 'current') return true;
  return (
    name === page.title.trim().toLowerCase() &&
    !Object.values(state.pages).some((other) => other.id !== pageId && other.title.trim().toLowerCase() === name)
  );
}

export function orderQuestion(request: string) {
  return /\b(?:reading order|screen ?readers?)\b/i.test(request) && /\b(?:order|reorder|layout)\b/i.test(request);
}

const ORDER_GUIDANCE =
  'Layout > Order changes visual order. The underlying document order stays the same. Check the children in Layers. Place each image just before its visible description there. Use Move up or Move down when available. Alt text is a separate field. Check all widths and test the result with a screen reader.';

const PICK = /\b(?:tell me which|say which|show which|which (?:one )?(?:you )?(?:chose|picked|selected))\b/i;
const PICK_FORMAT =
  'Give the original option number on one line. On the next line, write Revised headline followed by the new words in quotes.';

// A short revision of a headline just written in the conversation needs
// that conversation and the author's facts. Page and settings questions
// still get the usual read tools, even when they mention a headline.
export function revisingDraft(request: string, previous?: string) {
  if (
    !previous ||
    typeof previous !== 'string' ||
    !HEADLINE.test(previous) ||
    request.length > 400 ||
    request.includes('?') ||
    maskCode(request) !== request
  )
    return false;
  const intent = withoutQuotedText(request);
  return (
    REVISE.test(intent) &&
    HEADLINE.test(intent) &&
    !!wordLimit(request) &&
    (PICK.test(intent) ||
      /\b(?:only the (?:new |revised )?(?:headline|heading|title)|those|your (?:suggestion|version))\b/i.test(intent)) &&
    !/\b(?:site|pages?|home ?page|links?|where|how to|source|description|photo|image|compare|check|search|inspect|read|current|existing|original|saved|help|settings)\b/i.test(
      intent
    )
  );
}

/** Keep the budget for the actual request. No extra instructions for unrelated questions. */
export function answerGuidance(request: string) {
  const limit = wordLimit(request);
  const intent = withoutQuotedText(maskCode(request));
  const hints: string[] = [];
  if (limit) hints.push(`Use at most ${limit} words for the headline.`);
  if (limit && limit >= 6 && REVISE.test(intent))
    hints.push('Aim for a short phrase of ' + (limit - 3) + ' words. Name the subject. Give the wording itself.');
  if (REVISE.test(intent)) {
    const required = requiredWords(request);
    hints.push('Write genuinely new wording. Honor the requested format.');
    if (PICK.test(intent) && HEADLINE.test(intent)) {
      hints.push(PICK_FORMAT);
      hints.push(
        'Turn the subject into an invitation. For example, “Bicycle repair lessons” becomes “Learn to fix your bike with us”. Use the service the author described.'
      );
    }
    if (required.length) {
      hints.push('In the new headline include the exact words ' + JSON.stringify(required) + '.');
      if (HEADLINE.test(request) && (!limit || limit > required.length + 1))
        hints.push(
          'Write a complete headline about the same subject. For example, with “easy” and “local” and the subject bike repairs, write “Easy, local bike repairs”.'
        );
    }
  }
  if (/\b(?:suggest|draft|propose|write|ideas for)\b/i.test(intent) && /\b(?:headlines|headings|titles|taglines|slogans)\b/i.test(intent))
    hints.push(
      'Write new options using the author’s own terms for the service and the method. Keep the scale, materials and audience exactly as given. For example, “I teach adults to repair bicycles” could become “Learn to repair your bicycle”. Vary the opening words. Use the author’s description of the business for search. Photo details are for Alt text only.'
    );
  if (orderQuestion(intent)) hints.push('Search Help for “reading order”. ' + ORDER_GUIDANCE + ' Say what has not been tested.');
  if (/\b(?:empty|default|where|link)\b/i.test(intent) && /\b(?:search|seo|page|meta) description\b/i.test(intent))
    hints.push(
      'For a page search description, use locate_field with kind pageSeo and field description. Explain the page override and the default used when it is empty separately.'
    );
  if (PHOTO.test(request))
    hints.push(
      'You can read saved descriptions, but cannot see the picture. State that limit. Base suggestions on the saved text or details from the author. Offer a short draft to check against the actual picture.'
    );
  return hints.length ? { answerGuidance: hints.join(' ') } : {};
}

const words = (v: string): string[] =>
  v
    .normalize('NFC')
    .toLowerCase()
    .match(/[\p{L}\p{N}][\p{L}\p{M}\p{N}]*(?:[-'’][\p{L}\p{M}\p{N}]+)*/gu) ?? [];

/** Check a single clear suggestion, never count the explanation, multiple options or the rest of a review as a headline. */
function suggestedLine(answer: string, previous: string): string | undefined {
  // A choice and its revision can both be quoted. Only a clearly labelled
  // revision, on its own line, disambiguates those two suggestions.
  const revision = answer
    .split(/\n+|[.!?][ \t]+(?=(?:\*\*)?revised)/i)
    .filter((s) => /^\s*(?:\*\*)?(?:revised|rewritten|new (?:version|headline|heading))\b[^:\n]{0,64}:/i.test(s));
  if (revision.length === 1) {
    const text = revision[0].slice(revision[0].indexOf(':') + 1).trim();
    const candidates = [...quotedLabels(text)];
    if (candidates.length === 1) return candidates[0];
    if (!candidates.length && text && !/[.!?]\s+\p{Lu}/u.test(text)) return text;
  }
  const quoted = [...quotedLabels(answer)].filter((part) => words(part).length >= 2);
  if (quoted.length === 2 && /\b(?:chose|picked|went with|selected|revised|rewrote)\b/i.test(answer)) {
    const earlier = [...quotedLabels(previous), ...previous.split('\n')].map((line) => words(line.replace(/^\s*\d+[.)]\s+/, '')).join(' '));
    const fresh = quoted.filter((line) => !earlier.includes(words(line).join(' ')));
    if (fresh.length === 1) return fresh[0];
    if (!fresh.length && /\b(?:revised|rewrote|new headline)\b/i.test(answer)) return quoted[1];
  }
  if (quoted.length) return quoted.length === 1 ? quoted[0] : undefined;
  const lines = answer
    .split(/\n+/)
    .map((line) => line.trim())
    .filter(Boolean);
  const [line] = lines;
  if (!line || /[.!?]\s+\p{Lu}|^\d+[.)]|:$|^I\b/u.test(line)) return;
  if (lines.length > 1 && !/^\*\*.+\*\*$/.test(line)) return;
  return line;
}

/** A model asked to choose one suggestion and revise it can copy a
 * different bullet instead. For a retry keep just the exact original it
 * identified, with its position. Preserve the complete turn for checking
 * that the new line differs from every previous option. */
export function pickedHeadline(request: string, previous: string, rejected: string) {
  const intent = withoutQuotedText(maskCode(request));
  if (
    !REVISE.test(intent) ||
    !HEADLINE.test(intent) ||
    !PICK.test(intent) ||
    /\b(?:compare|combine|mix|merge|both|each|why|explain)\b/i.test(intent)
  )
    return;
  const intro = rejected.trim().split(/\n|[.!?]\s+(?=(?:\*\*)?revised\b)/i)[0];
  if (!/\b(?:chose|choose|choice|picked|selected|my pick|original option)\b/i.test(intro)) return;
  const quotes = [...quotedLabels(intro)];
  if (quotes.length !== 1) return;
  const bullets = previous.split(/\r?\n/).flatMap((line) => {
    const m = /^\s*(?:(\d)[.)]|[-*])\s+(.{1,160})$/u.exec(line);
    return m ? [{ number: m[1], text: m[2] }] : [];
  });
  if (
    bullets.length < 2 ||
    bullets.length > 8 ||
    bullets.some(({ number }, i) => (number ? Number(number) !== i + 1 : !!bullets[0].number))
  )
    return;
  const label = words(quotes[0]).join(' ');
  const selected = bullets.filter(({ text }) => words(text).join(' ') === label);
  if (selected.length !== 1 || !label) return;
  const choice = selected[0];
  const number = bullets.indexOf(choice) + 1;
  const limit = wordLimit(request);
  const required = requiredWords(request);
  return {
    number,
    line: number + '. ' + choice.text,
    retry:
      'The choice is recorded. Write only one fresh headline for the reader. Start with a different word.' +
      (limit ? ' Use at most ' + limit + ' words. Aim for ' + Math.min(5, limit) + ' words.' : '') +
      (required.length ? ' Include every word in ' + JSON.stringify(required) + '.' : '') +
      (/\b(?:welcoming|warmer|friendl(?:y|ier)|inviting)\b/i.test(intent)
        ? ' Invite the visitor to take the first step with you. For example, turn “Bicycle classes” into “Come fix your bike with us”.'
        : '') +
      ' Return only the new wording.'
  };
}

/** Present the choice with its original position, even when the device
 * saw only that line on the retry and would call it the first option. */
export function revisedOption(number: number, answer: string, previous: string) {
  const line = suggestedLine(answer, previous);
  if (!line || !line.trim() || line.length > 180) return;
  return 'I chose option ' + number + '.\n\n**Revised headline**\n“' + line.trim().replace(/^\*\*(.+)\*\*$/, '$1') + '”';
}

export interface AnswerIssue {
  duplicate?: true;
  retry: string;
  explanation: string;
}

/** A verbatim repeat or a countable miss is worth one more answer without another round
 * of project reads. Do not infer the author's preferences from a subjective judgement of tone. */
export function checkDeviceAnswer(
  request: string,
  answer: string,
  previous = '',
  appearance?: unknown,
  documentOrder?: unknown
): AnswerIssue | undefined {
  const advice = appearanceAdvice(appearance);
  if (
    advice &&
    /\b(?:colou?rs?|background|tone)\b/i.test(request) &&
    !/\b(?:code|css|developer|script|source)\b/i.test(request) &&
    /\b(?:need(?:s)?|require(?:s)?|must|have to|only (?:available|possible) (?:in|with))\s+(?:to )?(?:(?:turn on|enable|switch to|use) )?developer mode\b/i.test(
      answer
    ) &&
    !/\b(?:no|not|(?:do|does|wo|is)n['’]t|without)\b[^.!?\n]{0,30}\bdeveloper mode\b/i.test(answer)
  )
    return {
      retry: 'Correct the advice about Developer mode. Answer in the author’s language with the available controls. ' + advice,
      explanation: advice
    };
  if (PHOTO.test(request) && unverified(answer))
    return {
      retry:
        'You have no picture to inspect. The saved text is unverified. Answer the entire request again, including any other suggestions. State that you can only read the saved description, suggest a short draft from it, and ask the author to check the photo.',
      explanation: photoFallback(request, answer)
    };
  const intent = withoutQuotedText(maskCode(request));
  if (orderQuestion(intent) && /\b(?:captions?|descriptions?)\b/i.test(intent)) {
    const separate = documentOrder && typeof documentOrder === 'object' && 'imagesFirst' in documentOrder && documentOrder.imagesFirst;
    const altAlone = PHOTO.test(answer) && !/\b(?:layers|source (?:order|sequence)|document order|DOM)\b/i.test(answer);
    const falsePair =
      separate &&
      /\b(?:already (?:in|paired|correct|under|where)|don['’]t (?:move|reorder)|(?:each|every) (?:image|photo|picture) is followed by)\b/i.test(
        answer
      );
    if (altAlone || falsePair) {
      const guide = (separate ? 'In this grid the images come first and the text follows them. ' : '') + ORDER_GUIDANCE;
      return { retry: 'Explain how to pair the visible descriptions with the images. ' + guide, explanation: guide };
    }
  }
  const revise = REVISE.test(intent);
  const limit = wordLimit(request);
  if (!limit && !revise) return;
  const required = revise ? requiredWords(request) : [];
  if (
    required.length &&
    required.length < (limit ?? Infinity) &&
    HEADLINE.test(intent) &&
    /\b(?:return|give|show|write) (?:me )?(?:just|only)\b/i.test(intent) &&
    /\b(?:cannot|can['’]t|won['’]t|forbid(?:s|den)?|not allowed)\b/i.test(answer) &&
    /\b(?:constraint|instructions?|guidance|words?|rule|format)\b/i.test(answer)
  )
    return {
      retry:
        'Name the service the author described in a short phrase. Include all of ' +
        JSON.stringify(required) +
        ' in that phrase.' +
        (limit ? ' Use at most ' + limit + ' words.' : '') +
        ' Give only the headline.',
      explanation: 'The assistant couldn’t fit the requested words into a headline. Try giving the subject and the words to keep together.'
    };
  const line = suggestedLine(answer, previous);
  if (!line) {
    if (revise && answer.trim() && previous.trim() === answer.trim() && HEADLINE.test(intent))
      return {
        retry: 'Write a fresh headline in the author’s words. Follow the requested format and length.',
        explanation: 'The assistant repeated the previous answer. Try describing what should change in the heading.'
      };
    return;
  }
  const counted = words(line);
  const format = /\b(?:why|explain|which (?:one|you)|tell me which|tell me what|chose)\b/i.test(request)
    ? ' Keep the explanation. ' + (PICK.test(intent) ? PICK_FORMAT : 'Label the revised headline separately.')
    : ' Return only the new headline.';
  const keep = required.length ? ' Include every word in ' + JSON.stringify(required) + '.' : '';
  if (limit && counted.length > limit && (revise || /\b(?:only|single|one)\b/i.test(request)))
    return {
      retry: `The proposed headline has ${counted.length} words. Write a different one using at most ${limit} words.${keep} ${limit >= 6 ? 'Use a short phrase with the subject, around ' + (limit - 3) + ' words.' : 'Count them.'}${format}`,
      explanation: `The suggested headline was still over the ${limit}-word limit. Try asking for just the headline and the words it needs to include.`
    };
  if (required.some((word) => !counted.includes(words(word)[0])))
    return {
      retry:
        'Write a new line from scratch.' +
        keep +
        (limit ? ' Use at most ' + limit + ' words.' : '') +
        ' Check the words and length.' +
        format,
      explanation: 'The suggestion left out a word you asked to keep. Try starting a new message with those words.'
    };
  // An echo of a word list is a common missed revision. Only intervene for
  // a requested headline with space for a subject beyond the list itself.
  if (
    required.length >= 2 &&
    HEADLINE.test(request) &&
    (!limit || limit > required.length + 1) &&
    counted.every((s) => s === 'and' || required.some((word) => words(word)[0] === s)) &&
    !/\b(?:only (?:those|these|the) words|exactly|two[- ]word|three[- ]word)\b/i.test(request)
  )
    return {
      retry:
        'You returned only the words to keep. Write a complete new headline naming the subject.' +
        keep +
        (limit ? ' Use at most ' + limit + ' words.' : '') +
        format,
      explanation: 'The assistant repeated the words to keep. Try naming what the new headline should describe.'
    };
  if (revise && counted.length >= 3) {
    const same = (text: string) => words(text.replace(/^\s*\d+[.)]\s+/, '')).join(' ') === counted.join(' ');
    const earlier = [...quotedLabels(request), ...quotedLabels(previous), ...previous.split('\n')];
    if (earlier.some(same))
      return {
        duplicate: true,
        retry:
          'You repeated the original wording. Write a distinct version now, keeping the requested length. Keep the subject and change the opening words.' +
          keep +
          format,
        explanation: 'The assistant repeated the previous wording. Try naming a phrase to replace and the words to keep.'
      };
  }
}
