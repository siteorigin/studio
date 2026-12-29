/** One change to the outside of the selected section. Only the author's own words belong here. */
export type Scope = 'phone' | 'tablet' | 'base';
// Keep a promise to leave other screens alone only if it names screens
// outside the requested scope. Never drop a second edit or a contradiction.
function preserves(scope: Scope, phrase: string) {
  if (scope === 'base') return false;
  if (phrase === 'larger screens' || phrase === 'other screens') return true;
  return phrase.split(' and ').every((s) => s === 'desktop' || (scope === 'tablet' ? /^(?:mobile|phones?)$/ : /^tablets?$/).test(s));
}

function scopedRequest(text: string) {
  if (text.length > 320 || !/^[a-z\d.,:?’' \t-]+$/i.test(text)) return;
  const original = text.trim().toLowerCase().replace(/\s+/g, ' ').replace(/\.$/, '');
  const keep = /[?.] (?:please )?(?:leave|keep) (?:the )?(.+) (?:alone|unchanged|the same|as is|as they are)$/.exec(original);
  const except = / without changing (.+)$/.exec(original);
  const scopes = new Set<Scope>();
  const command = original
    .slice(0, keep ? keep.index + 1 : except?.index)
    .replace(/\.$/, '')
    .replace(/^when (?:i read|someone reads|people read|viewed) (?=on )/, '')
    .replace(/^(phones?|mobile|tablets?)(?= (?:only[,:]|[a-z ]+:))/, 'on $1')
    .replace(/^for (?:the )?(phone|tablet|mobile) version of this section /, 'for $1 ')
    .replace(/\b(?:every|each|all) screens?(?: sizes?)?\b/g, 'all sizes')
    .replace(/\b(mobile|tablet|phone) (?:size|view)\b/g, '$1')
    .replace(
      /\b(?:on|for|at|across) (?:(?:a|my|the) )?(phones?|mobile|tablets?|all (?:sizes|screens|widths))(?: only)?\b[,:]?/g,
      (_, which: string) => {
        scopes.add(which.startsWith('all') ? 'base' : which.startsWith('tablet') ? 'tablet' : 'phone');
        return ' ';
      }
    )
    .replace(/,? please$/, '')
    .replace(/\b(?:whole|entire) section\b/g, 'section')
    .replace(/\b(?:please|the|this section['’]s)\b/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
  if (scopes.size !== 1) return;
  const [scope] = scopes;
  if ((keep && !preserves(scope, keep[1])) || (except && !preserves(scope, except[1]))) return;
  const polite = /^(?:can|could|would) (?:you|we) /;
  if (command.endsWith('?') && !polite.test(command)) return;
  const request = command
    .replace(polite, '')
    .replace(/ ?\?$/, '')
    .replace(/^tighten up /, 'tighten ')
    .replace(/^cut down (?:on )?/, 'reduce ')
    .replace(/^get rid of /, 'remove ')
    .replace(/^no /, 'remove ')
    .replace(/^remove all\b/, 'remove')
    .replace(/^padding: (\S+) (above and below(?: content)?|left and right)$/, 'padding $2: $1')
    .replace(
      /\b(?:white ?space|space|(?:breathing )?room) inside (top and bottom|left and right)(?: edges?)?(?: of (?:this )?section)?\b/g,
      '$1 padding'
    );
  return { scope, request };
}

const properties = {
  block: 'paddingBlock',
  inline: 'paddingInline',
  top: 'marginBlockStart',
  bottom: 'marginBlockEnd'
} as const;

function subjectOf(request: string) {
  const phrase = request
    .replace(
      /\b(?:vertical padding|top and bottom padding|padding (?:(?:on|at) )?top and bottom|(?:padding|space|(?:breathing )?room) above and below(?: (?:it|content|this section))?)\b/g,
      '@block'
    )
    .replace(/\b(?:horizontal padding|side padding|left and right padding|padding (?:on )?(?:both sides|left and right))\b/g, '@inline')
    .replace(/\b(top|bottom) margin\b/g, '@$1')
    .replace(/\bmargin (above|below) (?:this )?section\b/g, (_, side) => (side === 'above' ? '@top' : '@bottom'))
    .replace(/\s+\./g, '.');
  const [key, other] = phrase.match(/@\w+/g) ?? [];
  if (!key || other) return;
  const property = properties[key.slice(1) as keyof typeof properties];
  return { property, shape: phrase.replace(key, '@') };
}

// Length, side and screen are independent. Match a whole request, never
// an arbitrary substring such as "14px more" or a value inside a caption.
function explicitLength(shape: string) {
  const [length, other] = shape.match(/\b\d{1,3}(?:\.\d{1,3})?(?:px|rem)\b/g) ?? [];
  if (!length || other) return;
  const words = shape.replace(length, '#');
  if (
    /^(?:set|make|change|give|use) @ (?:to )?#$/.test(words) ||
    /^@: #$/.test(words) ||
    /^(?:put|use|i (?:want|need)(?: this section to have)?|this section should have) (?:a )?# (?:(?:of|for) )?@$/.test(words) ||
    /^give (?:this )?section (?:a )?@ of #$/.test(words) ||
    /^# (?:of )?@ would be (?:great|perfect)$/.test(words)
  )
    return length;
}

function adjustment(shape: string) {
  const change =
    /^(reduce|tighten|trim|decrease|increase|remove) @(?: a little| slightly)?$/.exec(shape) ??
    /^(?:give (?:this )?section|i want|add) (?:(?:a little|a bit|some) )?(more|less) @$/.exec(shape) ??
    /^(?:this section has|there is) (?:a little )?too much @\. (reduce|tighten) it(?: up)?$/.exec(shape) ??
    /^@ (?:feels|is) (?:cramped|tight|too small)\. (increase) it$/.exec(shape) ??
    /^make @ (smaller|larger)$/.exec(shape);
  if (change) return change[1] === 'remove' ? '0px' : /^(?:increase|more|larger)$/.test(change[1]) ? 'larger' : 'smaller';
}

export function requestFor(text: string) {
  const scoped = scopedRequest(text);
  if (!scoped) return;
  const { request, scope } = scoped;
  const subject = subjectOf(request);
  if (!subject) return;
  const { property } = subject;
  const shape = subject.shape.replace(/@ (?:of|to) (?:this )?section\b/, '@');
  const value = explicitLength(shape) ?? adjustment(shape);
  if (!value) return;
  const relative = value === 'smaller' || value === 'larger';
  if (relative && property.startsWith('margin')) return;
  const checkGaps = /\b(?:space|room)\b/.test(request);
  if (checkGaps && !relative) return;
  return { scope, property, value, ...(checkGaps ? { checkGaps: true as const } : {}) };
}

// In a free-form turn the model can also use an advanced tool. Recognising
// a constraint here never authorises an edit or changes the offered tools.
// Require an explicit section, one axis, one screen and one amount. Leave
// comparisons, deltas and compound instructions to the ordinary review.
export function sectionConstraint(text: string) {
  const scoped = scopedRequest(text);
  if (!scoped) return;
  const { scope, request } = scoped;
  const subject = subjectOf(request);
  if (!subject) return;
  const { property, shape } = subject;
  if (!/@ (?:of|to|on|for) (?:this|selected) section\b/.test(shape) || !/\b(?:padding|margin)\b/.test(request)) return;
  if (/\b(?:and|then|also|or|except|between|by|than|if|unless|don't|not|keep|leave|unchanged)\b|[,.?](?: |$)/.test(shape)) return;
  const [length, other] = shape.match(/\b\d+(?:\.\d+)?(?:px|rem)\b/g) ?? [];
  const [word, another] = shape.match(/\b(?:more|less|larger|smaller|increase|reduce|decrease|tighten|trim)\b/g) ?? [];
  if (other || another || (length && word)) return;
  if (length) {
    if (shape.includes('-' + length) || /\d/.test(shape.replace(length, ''))) return;
    return { scope, property, value: length };
  }
  if (!word || property.startsWith('margin') || /\d/.test(shape)) return;
  const value = /^(?:larger|increase|more)$/.test(word) ? 'larger' : 'smaller';
  return { scope, property, value };
}
