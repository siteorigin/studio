/** One request about the excerpt of the post open in the writer. The model
 * chooses a sentence. It never needs a tool which can replace the article. */
import { richTextToPlain } from '@shared/richtext';
import type { ProjectState } from '@shared/types';
import { articleScanLimit, sourceSentences } from './copy-draft';
import { answerOnly, withoutQuotedText } from './quoted-text';
import { LIMITS } from './orchestrator-shared';
import type { ToolSuccessResult } from './result';
import { liveEntry } from './scope';
import type { CanonicalItem } from './types';

// Recognise the article field independently of the shortcut for a simple
// quotation. An unfamiliar style request still can't replace the body.
type Intent = 'quote' | 'suggest' | 'custom' | 'read';

function excerptIntent(request: string): Intent | undefined {
  const words = withoutQuotedText(request, ' @ ')
    .trim()
    .toLowerCase()
    .replaceAll('’', "'")
    .replace(/\s+/g, ' ')
    .replace(/[.!?]$/, '')
    .replace(/,? please$/, '')
    .replace(/^(?:(?:could|would|can) you )?(?:please )?/, '')
    .replace(/^read (?:this |the |my )?(?:entire |whole |full )?(?:article|post)(?: and |[,.] (?:then )?)/, '');
  if (!/\bexcerpt\b/.test(words)) return;

  const instruction = words
    .replace(
      /(?:[.,] | and )(?:keep|leave) (?:all )?(?:its |the |my )?(?:text|body|article|post) (?:unchanged|untouched|intact|as it is)$/,
      ''
    )
    .replace(/[.,] (?:do not|don't) (?:touch|alter|change|modify|edit) (?:the |its )?(?:article|post|body|text)(?: itself)?$/, '');
  const goal = instruction.replace(
    /(?:[.,] (?:but )?(?:leave it unsaved|(?:don't|do not) save(?: it)?(?: yet)?)| in (?:the )?chat only)$/,
    ''
  );
  const suggest = goal !== instruction || /^(?:suggest|recommend) /.test(goal);

  if (oneSentence(goal)) return suggest ? 'suggest' : 'quote';
  if (
    suggest ||
    answerOnly(request) ||
    /^(?:what|when|how|does|why|where|is|should|could|read|explain|review|show|check|inspect)\b/.test(goal) ||
    /\b(?:don't|never|do not|without|suggest|unsaved|chat only|before saving|ideas?|options?)\b/.test(goal)
  )
    return 'read';

  // A request for other edits needs the ordinary entry tools.
  if (
    /\b(?:proofread|typos?|spelling|grammar|paragraphs?|body|headings?|byline|categor(?:y|ies)|metadata|seo|slug|headline|publish)\b/.test(
      goal
    ) ||
    (/\b(?:title|text|author|images?|tags?)\b/.test(goal) && /\b(?:and|also|then|too|both)\b/.test(goal)) ||
    /\b(?:rewrite|revise|edit|change|update|shorten|fix|polish|replace|expand|translate|correct) (?:this|the|my) (?:post|article|title)\b(?! excerpt)/.test(
      goal
    )
  )
    return;
  return 'custom';
}

function oneSentence(goal: string) {
  const ordinary = goal.replace(/^(?:(?:this|the|my) (?:post|article) needs|give (?:this|the|my) (?:post|article)) /, 'add ');
  return (
    /^(?:write|save|set|add|make|create|choose|pick|suggest|recommend) (?:a |an |the |its )?(?:(?:one|single)[ -]sentence |short )?excerpt(?: in (?:one|a single) sentence)?(?: (?:for|to) (?:it|(?:this|the|my) (?:post|article)))?$/.test(
      ordinary
    ) ||
    /^(?:choose|pick|select|use|save|take|copy|suggest) (?:a|one) (?:complete |single )?sentence(?: from (?:it|(?:this|the|my) (?:post|article)))? (?:as|for) (?:the|its|an) excerpt$/.test(
      goal
    ) ||
    /^(?:set|change) (?:the |its )?(?:(?:post|article)(?:'s)? )?excerpt to (?:a|one) (?:single )?sentence(?: taken)? from (?:this|the) (?:article|post)$/.test(
      goal
    )
  );
}

type Target = { collectionId: string; entryId: string };

export function localExcerpt(request: string, state: ProjectState, target: Target, revision: number) {
  const intent = excerptIntent(request);
  if (!intent) return;
  const { collectionId, entryId } = target;
  const entry = liveEntry(state, collectionId, entryId);
  if (!entry) return;
  if (intent === 'read' || intent === 'custom') {
    const clear = /^(?:please )?(?:clear|remove|delete|empty) (?:the |this |its )?(?:post )?excerpt[.!]?$/i.test(request.trim());
    return new ExcerptChoice({ collectionId, entryId }, revision, intent, [], clear);
  }
  const source = richTextToPlain(Array.isArray(entry.body) ? entry.body : []);
  if (source.length > articleScanLimit) return tooLong;
  const { sentences } = sourceSentences(source, 220, entry.excerpt, { acrossArticle: true, title: entry.title });
  if (!sentences.length)
    return 'I couldn’t find a new sentence to use as the excerpt. I need a complete statement of 10 to 220 characters. Nothing was changed.';
  return new ExcerptChoice({ collectionId, entryId }, revision, intent, sentences);
}

const tooLong =
  'I couldn’t fit the whole post in this request. Choose a sentence in the post or use a model with more room. The excerpt is unchanged.';

export class ExcerptChoice {
  offset: number | null;
  private length?: number;
  private parts = new Map<string, string>();
  private problem?: string;

  constructor(
    readonly target: Target,
    readonly revision: number,
    readonly intent: Intent,
    readonly sentences: string[] = [],
    readonly clear = false
  ) {
    this.offset = sentences.length ? 0 : null;
  }

  // Retain the text from ordinary checked reads, without block-edit hashes
  // or unrelated metadata. Never proceed across a gap or a revision change.
  record(callId: string, read: ToolSuccessResult | undefined) {
    if (!this.sentences.length) return;
    if (read) {
      const { revision, collectionId, entryId, title, length, offset, next, text } = read;
      if (
        revision === this.revision &&
        collectionId === this.target.collectionId &&
        entryId === this.target.entryId &&
        length === (this.length ?? length) &&
        offset === this.offset &&
        typeof text === 'string' &&
        text.length &&
        (next === null ? offset + text.length === length : next === offset + text.length && next < length)
      ) {
        this.length = length;
        this.offset = next;
        const content = JSON.stringify({
          ok: true,
          revision,
          collectionId,
          entryId,
          title,
          length,
          offset,
          next,
          text,
          ...(next === null
            ? this.intent === 'suggest'
              ? {
                  choices: this.sentences,
                  nextStep:
                    'Choose the complete sentence that best describes the subject of the title. Reply with just that sentence for the author to review.'
                }
              : {
                  choices: this.sentences,
                  nextStep:
                    'Call upsert_collection_entry now. Which sentence gives a new reader the main news in the title? Copy it exactly as the excerpt.'
                }
            : {})
        });
        this.parts.set(callId, content);
        return content;
      }
    }
    this.problem = 'I couldn’t read the whole post. The excerpt is unchanged.';
  }

  // An older part may have been removed to fit a smaller window.
  unavailable(items: CanonicalItem[], revision: number) {
    if (this.problem) return this.problem;
    if (this.revision !== revision) return 'The project changed while I read the post. Please try again. The excerpt is unchanged.';
    // Reserve a step to choose and one to correct a refused write.
    if (this.offset !== null && this.parts.size >= LIMITS.modelTurns - 2) return tooLong;
    let count = 0;
    for (const item of items) if (item.kind === 'tool_result' && this.parts.get(item.callId) === item.content) count++;
    if (count !== this.parts.size) return tooLong;
  }

  // Quote only words from the source. Do not repeat a model's claims
  // about the saved excerpt or the publication status of the post.
  suggestion(text: string) {
    const held = this.sentences.filter((line) => text.includes(line));
    if (held.length === 1) return 'Suggested excerpt\n\n' + held[0] + '\n\nNothing was changed.';
    return (
      'I couldn’t pick a single sentence. Here are some options from the post. Nothing was changed.\n\n' +
      this.sentences.slice(0, 3).join('\n\n')
    );
  }

  allows(raw: string, revision: number) {
    if (this.intent === 'suggest' || this.intent === 'read' || this.offset !== null || revision !== this.revision) return false;
    try {
      const input = JSON.parse(raw);
      return (
        Object.keys(input).length === 3 &&
        input.collectionId === this.target.collectionId &&
        input.entryId === this.target.entryId &&
        (this.intent === 'custom'
          ? this.clear
            ? input.excerpt === ''
            : typeof input.excerpt === 'string' && !!input.excerpt.trim()
          : this.sentences.includes(input.excerpt))
      );
    } catch {
      return false;
    }
  }
}
