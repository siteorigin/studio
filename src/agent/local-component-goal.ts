/** A narrowly scoped, check-first menu for Studio One. Only recognise
 * unambiguous instructions about measured width and contrast. Other edits
 * keep the normal component tools. */
import { maskCode } from '@shared/chat-mentions';
import { withoutQuotedText } from './quoted-text';

export type PhoneRequest = 'review' | 'clarify' | { width: boolean; color: boolean };
const viewport =
  /\b(?:phones?|mobile|handsets?|(?:small(?:er)?|narrow) (?:screens?|devices?|sizes?|views?|widths?)|small and large|(?:both|different) (?:screens?|widths|sizes|screen sizes))\b/;
const measurement =
  /\b(?:inspect|check|look|measure|diagnos\w*|explain|review|assess|test|preview|compare|describe|show me|tell me|why|what|how|would|should|could|can|does|advice|report|make sure)\b/;
const unrelated = /\b(?:phones? (?:number|icon|link|support|contact|image)|in (?:this|the) (?:picture|photo)|mobile (?:app|number))\b/;
const custom =
  /#|[0-9]\s*(?:px|%|rem)|\b(?:set|replace|change the|change my|write|rewrite|rename|delete|add|insert|move|copy this|create|reword|redesign|update|rebuild|larger|smaller font|button styles?|font size|margin|spacing|padding|gap|bold)\b/;

// Polite edit requests and statements of the desired layout use the usual
// definition tools. A modal on its own doesn't imply a request for advice.
// Keep instructions inside a question about the design read-only.
const advice =
  /\b(?:is it possible|give (?:me|us) (?:some |an? )?(?:example|advice|recommendations?|suggestions?|ideas?)|show me how|tell me (?:how|if|whether)|explain how|what (?:if|would|should)|how (?:would|could|can|do|should)|would (?:it|you recommend)|do you (?:think|recommend)|should (?:i|we|you|the)|does that sound)\b/;
const direct =
  /\b(?:can|could|would|will) you (?:please )?(?:also |just )?(?:cent(?:er|re)|align|put|pin|hide|show(?! me)|stack|swap|resize|reduce|increase|wrap|switch|collapse|expand|remove|move|give|use|place|reorder|turn|add|replace)\b/;
const layoutInstruction =
  /\b(?:cent(?:er|re)|align|hide|stack|pin|turn|use|reorder|(?:one|two|\d+) columns?|full[- ]width|background|brand colou?r|accent)\b/;
const customPaint = /\b(?:make|give|paint|turn)\b[^.!?;]*\bcolou?r\b/;

const defer = [
  /\b(?:never ?mind|changed my mind|cancel that|forget that|ignore my (?:last|previous) request)\b/,
  /\bleave (?:it|this|everything) (?:alone|untouched|as it is|unchanged)\b(?! (?:on|for) (?:the )?desktop(?=$|[.!?]))/,
  /\b(?:tomorrow|next (?:week|month|year)|when i ask)\b/,
  /\b(?:advice|report|review|suggestions?|recommendations?|explanation|inspection|diagnosis|information) only\b/,
  /\b(?:only|just) (?:want |need |give me )?(?:advice|suggestions?|recommendations?|a report|report|explain|inspect|review|check|measure|suggest|tell|look|show)\b/,
  /\b(?:wait (?:for|until)|hold off|approval|approve[ds]?|sign[ -]?off|signed off|when (?:i|we|the)|before (?:(?:you )?(?:apply|edit|make|fix|repair)|editing|making)|once (?:the|i|we)|until|in the future)\b/,
  /\b(?:without (?:any edits|applying|making (?:any )?changes)|no (?:edits|changes)(?! (?:to|other|except|outside)))\b/,
  /\b(?:do not|don't|never) (?:apply|make|touch|edit|modify|change|fix|repair) (?:anything(?! (?:else|other|except))|a change|edits?|changes|the project|it|this (?:component|design)|the component|the site)\b/,
  /\b(?:how (?:can|could|would|should|do)|fix nothing|leave everything (?:as|exactly)|let me decide|still deciding|if (?:i|we|you|the client) (?:decide|ask|say|approve|choose))\b/
];
const command =
  /(?:^|[.,!?;:] |\b(?:can you|could you|would you|i want to|i want you to|please|then|and|only|just|now) )(?:only |just )?(?:fix|correct|repair|restore|fit|stop|make(?! (?:sure|a recommendation))|sort out|get rid of|resolve|address)\b/;
const only = /\b(?:nothing (?:changed )?except|change (?:only|just))\b/;
const fit = /\b(?:widths?|layout|fit|fits|overflow|overflows|spills?|wide|wider|scroll(?:s|ing)?|sideways|off the edge|sizing)\b/;
const contrast =
  /\b(?:colou?rs?|contrast|pale|faint|faded|legible|legibility|invisible|readab\w*|read (?:well|properly)|hard[ -]to[ -]read|vanish\w*)\b/;
const keep =
  /\b(?:keep|ignore|preserve|leave|unchanged|untouched|as[- ]is|touching|altering|changing|later|separately|intentional|deliberate|don't|do not|never|not)\b/;
const boundary =
  /[.!?;,]|\b(?:but|while|then|although|even if|without|and (?=give|check|verify|keep|ignore|preserve|leave|not|don't|do not))\b/;

// A symptom describes the defect. “Does not fit” is different from
// “Do not fit this card”. Only fold “do not” after a plural subject or
// a relative pronoun, so a direct instruction to leave it alone survives.
const tooWide =
  /\b(?:(?:does|will) not|doesn't|won't|can't|cannot|(?:that|which|they|panels|cards|columns|boxes|sections|items) (?:do not|don't)) fit\b/g;
const illegible = /\b(?:(?:is|are) not|isn't|aren't) (?:readable|legible|visible)\b/g;

const reference = /\b(?:fix|repair|correct|address|resolve) (?:(?:only|just) )?(?:it|that|this)\b/;
const widthProblem = /\b(?:too wide|overflow\w*|spills?|scroll\w* sideways|off the edge)\b/;
const colorProblem = /\b(?:(?:low|poor|bad) contrast|faint|faded|pale|invisible|illegible|hard[ -]to[ -]read)\b/;

export function phoneRequest(text: string): PhoneRequest | undefined {
  const words = withoutQuotedText(maskCode(text)).toLowerCase().replaceAll('’', "'").replace(/\s+/g, ' ').trim();
  const mobile = viewport.test(words);
  if (unrelated.test(words) || (!mobile && !/\b(?:contrast|overflow|sideways)\b/.test(words))) return;
  if (defer.some((rule) => rule.test(words))) return 'review';
  const repair = command.test(words);
  if (!repair && advice.test(words)) return 'review';
  if (custom.test(words)) return;
  if (!repair && !only.test(words)) {
    if (/\b(?:don't|do not|never)\b/.test(words)) return 'review';
    const desired = /\bshould\b/.test(words) && !words.includes('?') && !/\b(?:check|explain|review|suggest)\b/.test(words);
    if (desired || direct.test(words)) return;
    return measurement.test(words) ? 'review' : undefined;
  }
  if (layoutInstruction.test(words) || customPaint.test(words)) return;
  if (!mobile || /\b(?:on|for) (?:the )?desktop only\b/.test(words)) return;

  // The author's order need not be the order of findings.
  if (/\b(?:first|second|last|earlier|other|latter|former) (?:one|issue|problem|failure|fix)\b/.test(words)) return 'clarify';
  const requested = { width: false, color: false },
    preserved = { width: false, color: false },
    reported = { width: false, color: false };
  for (const part of words.split(boundary)) {
    const clause = part.replace(tooWide, 'overflow').replace(illegible, 'low contrast');
    const leave = keep.test(clause) && !/\bexcept\b/.test(clause);
    const action = /\b(?:fix|correct|restore|repair|make|fit|stop|sort out|resolve|except|get rid of|address|change)\b/.test(clause);
    if (!leave && !action) {
      reported.width ||= widthProblem.test(clause);
      reported.color ||= colorProblem.test(clause);
      continue;
    }
    // A viewport to check and a style to change are different. For instance,
    // “Check both widths” and “keep the wide design” don't name a phone style.
    const subject = clause
      .replace(/\b(?:wide (?:screen|design|version)|desktop (?:layout|design|width|view|screen)|large (?:screen|display))\b/g, ' ')
      .replace(
        /\b(?:(?:at|on|for|in) (?:the )?(?:phone|mobile)|desktop|both|screen|different|two|viewport|narrow|large|small|desktop screen) widths?\b/g,
        ' '
      );
    const fields = leave ? preserved : requested;
    fields.width ||= fit.test(subject);
    fields.color ||= contrast.test(subject);
  }
  if (!requested.width && !requested.color) {
    // “Fix it” can refer back to a reported defect. An explicit request
    // for one field always wins over a description of the other.
    if (/\blater\b/.test(words)) return 'review';
    if (reference.test(words)) Object.assign(requested, reported);
    else if (!/\b(?:both|issues?|problems?|failures?|defects?|something)\b/.test(words)) return;
  }
  const width = !preserved.width && (requested.width || !requested.color);
  const color = !preserved.color && (requested.color || !requested.width);
  return width || color ? { width, color } : 'review';
}
