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
const defer = [
  /\b(?:advice|report|review|suggestions?|recommendations?|explanation|inspection|diagnosis|information) only\b/,
  /\b(?:only|just) (?:want |need |give me )?(?:advice|suggestions?|recommendations?|a report|report|explain|inspect|review|check|measure|suggest|tell|look|show)\b/,
  /\b(?:wait (?:for|until)|hold off|approval|approve[ds]?|sign[ -]?off|signed off|when (?:i|we|the)|before (?:(?:you )?(?:apply|edit|make|fix|repair)|editing|making)|once (?:the|i|we)|until|in the future|next week)\b/,
  /\b(?:without (?:any edits|applying|making (?:any )?changes)|no (?:edits|changes)(?! (?:to|other|except|outside)))\b/,
  /\b(?:do not|don't|never) (?:apply|make|touch|edit|modify|change|fix|repair) (?:anything(?! (?:else|other|except))|a change|edits?|changes|the project|it|this (?:component|design)|the component|the site)\b/,
  /\b(?:how (?:can|could|would|should|do)|fix nothing|leave everything (?:as|exactly)|let me decide|still deciding|if (?:i|we|you|the client) (?:decide|ask|say|approve|choose))\b/
];
const command =
  /(?:^|[.,!?;:] |\b(?:can you|could you|i want to|i want you to|please|then|and|only|just|now) )(?:only |just )?(?:fix|correct|repair|restore|fit|stop|make(?! (?:sure|a recommendation))|sort out|get rid of|resolve|address)\b/;
const only = /\b(?:nothing (?:changed )?except|change (?:only|just))\b/;
const fit = /\b(?:widths?|layout|fit|fits|overflow|overflows|spills?|wide|wider|scroll(?:s|ing)?|sideways|off the edge|sizing)\b/;
const contrast = /\b(?:colou?rs?|contrast|pale|faint|legibility|invisible|readab\w*|read (?:well|properly)|hard[ -]to[ -]read|vanish\w*)\b/;
const keep =
  /\b(?:keep|ignore|preserve|leave|unchanged|untouched|as[- ]is|touching|altering|changing|later|separately|intentional|deliberate|don't|do not|never|not)\b/;
const boundary =
  /[.!?;,]|\b(?:but|while|then|although|even if|without|and (?=give|check|verify|keep|ignore|preserve|leave|not|don't|do not))\b/;

export function phoneRequest(text: string): PhoneRequest | undefined {
  const words = withoutQuotedText(maskCode(text)).toLowerCase().replaceAll('’', "'").replace(/\s+/g, ' ').trim();
  const mobile = viewport.test(words);
  if (unrelated.test(words) || (!mobile && !/\b(?:contrast|overflow|sideways)\b/.test(words))) return;
  if (defer.some((rule) => rule.test(words))) return 'review';
  if (custom.test(words)) return;
  if (!command.test(words) && !only.test(words))
    return measurement.test(words) || /\b(?:don't|do not|never)\b/.test(words) ? 'review' : undefined;
  if (!mobile || /\b(?:on|for) (?:the )?desktop only\b/.test(words)) return;

  // The author's order need not be the order of findings.
  if (/\b(?:first|second|last|earlier|other|latter|former) (?:one|issue|problem|failure|fix)\b/.test(words)) return 'clarify';
  const requested = { width: false, color: false },
    preserved = { width: false, color: false };
  for (const clause of words.split(boundary)) {
    const leave = keep.test(clause) && !/\bexcept\b/.test(clause);
    if (!leave && !/\b(?:fix|correct|restore|repair|make|fit|stop|sort out|resolve|except|get rid of|address|change)\b/.test(clause))
      continue;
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
  if (
    !requested.width &&
    !requested.color &&
    !/\b(?:both|issues?|problems?|failures?|defects?|fix it|fix this|repair it|repair this|fix that|something)\b/.test(words)
  )
    return;
  const width = !preserved.width && (requested.width || !requested.color);
  const color = !preserved.color && (requested.color || !requested.width);
  return width || color ? { width, color } : 'review';
}
