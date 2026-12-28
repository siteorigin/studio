import type { BrandArgs } from './brand';
import { fieldQuotes } from './quoted-text';

type Field = 'siteName' | 'brandColor' | 'contactEmail' | 'contactPhone' | 'headingFont' | 'bodyFont';
type BrandDetails = Pick<BrandArgs, Field>;
export interface BrandOffer {
  values: BrandDetails;
  /** A color change can also ask to check the retained palette. */
  palette?: true;
}

// Bring the existing whole-site tool into the first menu for an explicit
// rebrand. A compound or creative brief still needs the other editing tools.
const start =
  /^(?:(?:can|could|would) you )?(?:please )?(rebrand|rename|change|set|update) (?:(?:our|this|the|my) )?(?:web)?site(?:[- ]wide|['’]s)? /i;
const about = /^(?:brand(?:ing)?|name|contact|phone|email|heading font|body font)\b/i;

function part(text: string, labels: string[]): [Field, string, 'confirm'?] | undefined {
  const phrase = text.trim().replace(/^(?:and )?(?:(?:set|change|update|use) )?(?:(?:its|our|the|my) )?(?:(?:web)?site[- ]wide )?/i, '');
  const name = /^(?:new )?(?:site )?name (?:to|is) (.+)$/i.exec(phrase)?.[1];
  if (name) {
    const literal = /^<(\d+)>$/.exec(name);
    if (literal) return ['siteName', labels[Number(literal[1])]];
    if (/^[\p{Lu}\d][\p{L}\d'’-]*(?: (?:&|and|of|the|[\p{Lu}\d][\p{L}\d'’-]*)){0,7}$/u.test(name)) return ['siteName', name];
    return;
  }
  const contact = phrase.replace(/^contact /i, '');
  const email = /^(email(?: address)? (?:is|to)|write to|email) ([^\s@]+@[^\s@]+\.[^\s@]+)$/i.exec(contact);
  if (email) return ['contactEmail', email[2], /^(?:write to|email)$/i.test(email[1]) ? 'confirm' : undefined];
  const phone = /^(?:(?:contact )?(?:telephone|phone)(?: number)?|contact number) (?:is|to) (\+?[\d() .-]+\d)$/i.exec(phrase);
  if (phone) return ['contactPhone', phone[1]];
  const shade =
    /^(?:main )?brand colou?r (?:is|to) (#[a-f\d]{6})$/i.exec(phrase) ??
    /^(?:[\p{L}-]+ )?(#[a-f\d]{6}) (?:as|for) (?:(?:our|the) )?(?:main )?brand colou?r$/iu.exec(phrase);
  if (shade) return ['brandColor', shade[1]];
  const font = /^(heading|body) font (?:is|to) (.+)$/i.exec(phrase);
  const use = /^(.+) for (?:the )?(headings|body(?: text)?)$/i.exec(phrase);
  const family = font?.[2] ?? use?.[1];
  if (family && /^(?:[\p{Lu}\d][\p{L}\d-]*)(?: [\p{Lu}\d][\p{L}\d-]*){0,4}$/u.test(family))
    return [/^heading/i.test(font?.[1] ?? use![2]) ? 'headingFont' : 'bodyFont', family];
}

// Only close the menu when every clause names an exact value. Preserve
// punctuation in quoted names. Leave ambiguous or repeated fields open.
export function localBrand(request: string): { values: BrandDetails; confirmEmail?: string } | 'general' | undefined {
  const text = request.trim();
  if (text.length > 700 || /[<>]/.test(text)) return;
  const intro = start.exec(text);
  if (!intro) return;
  let rest = text.slice(intro[0].length);
  if (/^rebrand$/i.test(intro[1])) rest = rest.replace(/^as /i, 'name to ');
  else if (/^rename$/i.test(intro[1])) rest = rest.replace(/^to /i, 'name to ');
  else if (!about.test(rest)) return;
  const labels = fieldQuotes(rest);
  for (let n = labels.length - 1; n >= 0; n--) rest = rest.slice(0, labels[n].start) + '<' + n + '>' + rest.slice(labels[n].end);
  if (/\b(?:not|no|never|don['’]t|unless|if|except|instead|without|wait|cancel|only after|before|maybe|later)\b/i.test(rest)) return;
  rest = rest.replace(/^branding[.:,]\s+/i, '').replace(/[.!?]$/, '');
  const clauses = rest.split(/(?:[.,:;]\s+|\n+| and (?!(?:[\p{Lu}][\p{L}'’-]*)(?:[.,;]|$)))/u);
  const values: BrandDetails = {};
  const quoted = labels.map((q) => q.value);
  let confirmEmail: string | undefined;
  for (const clause of clauses) {
    const pair = part(clause, quoted);
    if (!pair || !pair[1] || pair[0] in values) return 'general';
    if (pair[2]) confirmEmail = pair[1];
    values[pair[0]] = pair[1];
  }
  return { values, confirmEmail };
}

const names: Record<Field, string> = {
  siteName: 'site name',
  brandColor: 'brand color',
  contactEmail: 'contact email',
  contactPhone: 'contact phone number',
  headingFont: 'heading font',
  bodyFont: 'body font'
};

export function savedBrand(details: BrandDetails) {
  const list = (Object.keys(details) as Field[]).map((field) => names[field]);
  return 'Updated the ' + new Intl.ListFormat('en').format(list) + '.';
}
