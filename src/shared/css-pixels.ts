/** Evaluate plain length expressions using the editor's default 16px root. No DOM access. */
const REM_PX = 16;

/**
 * A CSS length in pixels: a plain one, or calc(), min(), max() and clamp() of them, in a container `room` pixels wide
 * on a screen `screen` pixels wide. Null for anything else: an em depends on the element's font size, a vh on a height
 * the preview does not fix. A rem is the root's 16px; a % is of the container, a vw of the screen.
 */
export function cssPx(css: string, room: number, screen: number): number | null {
  try {
    return evalPx(css, room, screen);
  } catch {
    // Nested past the stack: not a length this can know.
    return null;
  }
}

function evalPx(css: string, room: number, screen: number): number | null {
  const s = css.trim().toLowerCase();
  let i = 0;
  const skip = () => {
    while (/\s/.test(s[i] ?? '')) i++;
  };
  /** A length, or a plain number (a factor of one). */
  type Val = { px: number; length: boolean };
  const atom = (): Val | null => {
    skip();
    const fn = /^(calc|min|max|clamp)\(/.exec(s.slice(i));
    if (fn) {
      i += fn[0].length;
      const args: Val[] = [];
      for (;;) {
        const v = sum();
        if (!v) return null;
        args.push(v);
        skip();
        if (s[i] === ',') i++;
        else if (s[i] === ')') {
          i++;
          break;
        } else return null;
      }
      if (fn[1] === 'calc') return args.length === 1 ? args[0] : null;
      if (!args.every((a) => a.length === args[0].length)) return null;
      if (fn[1] === 'clamp')
        return args.length === 3 ? { px: Math.max(args[0].px, Math.min(args[1].px, args[2].px)), length: args[0].length } : null;
      return { px: (fn[1] === 'min' ? Math.min : Math.max)(...args.map((a) => a.px)), length: args[0].length };
    }
    if (s[i] === '(') {
      i++;
      const v = sum();
      skip();
      if (!v || s[i] !== ')') return null;
      i++;
      return v;
    }
    const m = /^(-?\d*\.?\d+)(px|rem|%|vw)?(?![a-z%])/.exec(s.slice(i));
    if (!m) return null;
    i += m[0].length;
    const n = Number(m[1]);
    // A bare 0 is a length too.
    if (!m[2]) return { px: n, length: n === 0 };
    return { px: m[2] === 'px' ? n : m[2] === 'rem' ? n * REM_PX : m[2] === '%' ? (n / 100) * room : (n / 100) * screen, length: true };
  };
  const product = (): Val | null => {
    let a = atom();
    for (;;) {
      skip();
      const op = s[i];
      if (!a || (op !== '*' && op !== '/')) return a;
      i++;
      const b = atom();
      if (!b || (op === '*' && a.length && b.length) || (op === '/' && (b.length || b.px === 0))) return null;
      a = op === '*' ? { px: a.px * b.px, length: a.length || b.length } : { px: a.px / b.px, length: a.length };
    }
  };
  const sum = (): Val | null => {
    let a = product();
    for (;;) {
      skip();
      const op = s[i];
      if (!a || (op !== '+' && op !== '-')) return a;
      // CSS needs space on both sides of + and -: without it the declaration is dropped.
      if (!/\s/.test(s[i - 1] ?? '') || !/\s/.test(s[i + 1] ?? '')) return null;
      i++;
      const b = product();
      if (!b || a.length !== b.length) return null;
      a = { px: op === '+' ? a.px + b.px : a.px - b.px, length: a.length };
    }
  };
  const v = sum();
  skip();
  return v && v.length && i === s.length ? v.px : null;
}
