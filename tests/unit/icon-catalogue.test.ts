// The icon catalogue (#1915): the platform marks a site's footer needs, every drawing something the generated site's
// Icon component can draw, the picker's groups and search over all of it, and refusals that stay short.
import { describe, expect, it } from 'vitest';
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import {
  BRAND_NAMES,
  iconFamily,
  isIconName,
  LUCIDE_NAMES,
  PHOSPHOR_NAMES,
  PHOSPHOR_WEIGHTS,
  phosphorIcon,
  phosphorValue
} from '@shared/icon-names';
import { iconDrawing, shownDrawing } from '@shared/icons';
import { closeIcons, unknownIconMessage } from '@shared/icon-suggest';
import { iconSvelte } from '@generator/runtime-files';
import { ICON_GROUPS, ICON_ORDER, iconName, iconTitle, searchIcons } from '@shared/icon-search';

const PLATFORMS = [
  'instagram',
  'facebook',
  'linkedin',
  'youtube',
  'github',
  'x-twitter',
  'tiktok',
  'bluesky',
  'threads',
  'mastodon',
  'discord',
  'whatsapp',
  'pinterest',
  'spotify',
  'apple-podcasts',
  'substack',
  'vimeo',
  'dribbble',
  'behance',
  'telegram',
  'rss'
];

/** Every value an icon field can hold for a bundled icon. */
const VALUES = [...LUCIDE_NAMES, ...BRAND_NAMES, ...PHOSPHOR_NAMES.flatMap((n) => PHOSPHOR_WEIGHTS.map((w) => phosphorValue(n, w)))];
const ICONS = Object.fromEntries(VALUES.map((k) => [k, iconDrawing(k)!]));

describe('icon catalogue', () => {
  it('has a drawing for every name it accepts, each in one family', () => {
    expect(new Set(VALUES).size).toBe(VALUES.length);
    for (const k of VALUES) {
      expect(isIconName(k), k).toBe(true);
      expect(iconDrawing(k)?.length, k).toBeGreaterThan(0);
    }
    expect(PHOSPHOR_NAMES.length).toBeGreaterThan(1500);
  });

  it('has every icon Lucide draws, once (#7053)', () => {
    const dir = 'node_modules/lucide-react/dist/esm/icons';
    expect(existsSync(dir)).toBe(true);
    const drawings = readdirSync(dir).filter(
      (f) => f.endsWith('.mjs') && f !== 'index.mjs' && !readFileSync(`${dir}/${f}`, 'utf8').includes('export { default } from')
    );
    expect(LUCIDE_NAMES.length).toBe(drawings.length);
    expect(new Set(LUCIDE_NAMES.map((k) => JSON.stringify(ICONS[k]))).size).toBeGreaterThan(drawings.length - 5);
  });

  it('draws a Phosphor icon in each of its weights, filled, on the grid the others are drawn on (#7053)', () => {
    const house = PHOSPHOR_WEIGHTS.map((w) => ICONS[phosphorValue('house', w)]);
    expect(new Set(house.map((d) => JSON.stringify(d))).size).toBe(6);
    for (const d of house)
      for (const [tag, attrs] of d) {
        expect(tag).toBe('path');
        expect(attrs).toMatchObject({ fill: 'currentColor', stroke: 'none', transform: 'scale(0.09375)' });
      }
    // Only a duotone has a back layer, fainter than the lines over it.
    const faint = (d: (typeof house)[number]) => d.filter(([, a]) => a.opacity === 0.2).length;
    expect(house.map(faint)).toEqual([0, 0, 0, 0, 0, 1]);
    // Neighbours in the data are not taken for each other.
    expect(ICONS['ph:house']).not.toEqual(ICONS['ph:house-line']);
  });

  it('reads a value as one icon in one weight, and refuses any other spelling of it', () => {
    expect(phosphorIcon('ph:house')).toEqual({ name: 'house', weight: 'regular' });
    expect(phosphorIcon('ph:house-line-duotone')).toEqual({ name: 'house-line', weight: 'duotone' });
    expect(iconFamily('house')).toBe('lucide');
    expect(iconFamily('ph:house-bold')).toBe('phosphor');
    expect(iconFamily('instagram')).toBe('brands');
    for (const v of [
      'ph:house-regular',
      'ph:house-heavy',
      'ph:house-bold-bold',
      'ph:',
      'ph:bold',
      'ph:-bold',
      'house-bold',
      'constructor',
      '__proto__',
      'ph:constructor',
      '',
      3,
      null
    ])
      expect(isIconName(v), String(v)).toBe(false);
    expect(iconDrawing('constructor')).toBeUndefined();
    expect(shownDrawing('ph:nope')).toEqual(ICONS.sparkles);
  });

  it('keeps a brand’s mark and Lucide’s own icon of that name apart', () => {
    for (const [brand, own] of [
      ['signal', 'signal-bars'],
      ['rss', 'rss-waves']
    ]) {
      expect(iconFamily(brand)).toBe('brands');
      expect(iconFamily(own)).toBe('lucide');
      expect(ICONS[brand]).not.toEqual(ICONS[own]);
      expect(searchIcons(brand)).toEqual(expect.arrayContaining([brand, own]));
    }
  });

  it('has a mark for every platform the issue names, and keeps X the brand apart from x the cross', () => {
    for (const k of PLATFORMS) {
      expect(Object.hasOwn(ICONS, k), k).toBe(true);
      expect(ICONS[k].length, k).toBeGreaterThan(0);
    }
    // Every mark is its own drawing, not another's copied under a new name.
    expect(new Set(PLATFORMS.map((k) => JSON.stringify(ICONS[k]))).size).toBe(PLATFORMS.length);
    expect(ICONS.x).not.toEqual(ICONS['x-twitter']);
    expect(Object.keys(ICONS).length).toBeGreaterThan(250);
  });

  it('draws the brand marks filled in the current colour, inside the outline icons’ live area', () => {
    for (const k of PLATFORMS) {
      for (const [, attrs] of ICONS[k]) {
        expect(attrs.fill, k).toBe('currentColor');
        expect(attrs.stroke, k).toBe('none');
        expect(attrs.transform, k).toMatch(/^translate\(2 2\) scale\(0\.83/);
      }
    }
  });

  it('uses only elements the generated site’s Icon component draws', () => {
    const drawn = new Set([...iconSvelte().matchAll(/tag === '([a-z]+)'/g)].map((m) => m[1]));
    const used = new Set(Object.values(ICONS).flatMap((nodes) => nodes.map(([tag]) => tag)));
    expect(used.has('ellipse')).toBe(true);
    for (const tag of used) {
      expect(drawn.has(tag), tag).toBe(true);
      // The branch draws the element with the drawing's own attributes, not an empty one.
      expect(iconSvelte()).toMatch(new RegExp(`tag === '${tag}'\\}<${tag}\\s+\\{\\.\\.\\.attrs\\}`));
    }
  });

  it('gives each drawing only the attributes an SVG shape takes, as plain values', () => {
    for (const [k, nodes] of Object.entries(ICONS))
      for (const [, attrs] of nodes)
        for (const [name, v] of Object.entries(attrs)) {
          expect(name, k).toMatch(/^[a-z][a-z-]*[a-z0-9]?$/);
          expect(['string', 'number'], k).toContain(typeof v);
        }
    // Each shape has the geometry it is drawn from.
    const needs: Record<string, string[]> = {
      path: ['d'],
      polygon: ['points'],
      polyline: ['points'],
      circle: ['r'],
      ellipse: ['rx', 'ry'],
      line: ['x1', 'x2', 'y1', 'y2'],
      rect: ['width', 'height']
    };
    for (const [k, nodes] of Object.entries(ICONS))
      for (const [tag, attrs] of nodes) for (const a of needs[tag] ?? []) expect(attrs[a], `${k} ${tag} ${a}`).toBeTruthy();
  });
});

describe('icon picker search', () => {
  it('lists every icon in exactly one group', () => {
    expect([...ICON_ORDER].sort()).toEqual([...LUCIDE_NAMES, ...BRAND_NAMES, ...PHOSPHOR_NAMES.map((n) => `ph:${n}`)].sort());
    expect(new Set(ICON_ORDER).size).toBe(ICON_ORDER.length);
    for (const g of ICON_GROUPS) for (const k of g.icons) expect(iconFamily(k), k).toBe(g.family);
    // The common icons by what they are for come before the rest.
    expect(ICON_GROUPS.slice(-2).map((g) => g.name)).toEqual(['More from Lucide', 'Phosphor']);
    expect(ICON_GROUPS.at(-2)!.icons.length).toBeGreaterThan(1500);
  });

  it('gives no two icons the same name', () => {
    const names = ICON_ORDER.map((k) => iconTitle(k).toLowerCase());
    expect(names.filter((n, i) => names.indexOf(n) !== i)).toEqual([]);
  });

  it('finds icons in both families from one search, and in one family alone (#7053)', () => {
    for (const word of ['leaf', 'tooth', 'scissors']) {
      const families = new Set(searchIcons(word).map(iconFamily));
      expect(families, word).toEqual(new Set(['lucide', 'phosphor']));
      expect(new Set(searchIcons(word, 'phosphor').map(iconFamily)), word).toEqual(new Set(['phosphor']));
      expect(new Set(searchIcons(word, 'lucide').map(iconFamily)), word).toEqual(new Set(['lucide']));
    }
    expect(searchIcons('leaf').slice(0, 2)).toEqual(['leaf', 'ph:leaf']);
    expect(searchIcons('', 'brands').sort()).toEqual([...BRAND_NAMES].sort());
    expect(searchIcons('email')[0]).toBe('mail');
  });

  it('lists a Phosphor icon once whatever its weights, and finds it by its stored value', () => {
    expect(searchIcons('ph:house-bold')).toEqual(['ph:house']);
    expect(searchIcons('ph:house-bold', 'lucide')).toEqual([]);
    expect(searchIcons('phosphor house')[0]).toBe('ph:house');
    expect(searchIcons('house').filter((k) => phosphorIcon(k)?.name === 'house')).toEqual(['ph:house']);
    expect(iconTitle('ph:house-bold')).toBe('House, Phosphor bold');
    expect(iconTitle('ph:house')).toBe('House, Phosphor');
  });

  it('finds an icon by a name Lucide has given it, before or since', () => {
    expect(searchIcons('home')[0]).toBe('house');
    expect(searchIcons('edit')).toContain('square-pen');
  });

  it('finds a platform by its name first, with its proper spelling', () => {
    expect(searchIcons('tiktok')[0]).toBe('tiktok');
    expect(searchIcons('map')[0]).toBe('map');
    expect(searchIcons('arrow left')[0]).toBe('arrow-left');
    expect(searchIcons('Apple Podcasts')[0]).toBe('apple-podcasts');
    expect(searchIcons('whatsapp')[0]).toBe('whatsapp');
    expect(iconName('tiktok')).toBe('TikTok');
    expect(searchIcons('social')).toEqual(expect.arrayContaining(PLATFORMS));
  });

  it('finds icons by what a business does', () => {
    expect(searchIcons('plumber')).toContain('wrench');
    expect(searchIcons('solicitor')).toEqual(expect.arrayContaining(['scale', 'gavel']));
    expect(searchIcons('salon')).toContain('scissors');
    expect(searchIcons('podcast')).toEqual(expect.arrayContaining(['mic', 'apple-podcasts']));
    expect(searchIcons('vet')).toContain('paw-print');
  });

  it('finds an icon by either spelling of a word', () => {
    for (const word of ['defense', 'defence']) expect(searchIcons(word)).toContain('shield');
    for (const word of ['license', 'licence']) expect(searchIcons(word)).toContain('id-card');
    for (const word of ['call center', 'call centre']) expect(searchIcons(word)).toContain('headset');
  });

  it('finds an icon from the symbol it draws', () => {
    expect(searchIcons('$')).toEqual(['dollar-sign', 'ph:currency-dollar']);
    expect(searchIcons('£')).toEqual(['pound-sterling', 'ph:currency-gbp']);
    expect(searchIcons('?')).toEqual(['circle-question-mark', 'ph:question']);
    expect(searchIcons('@')[0]).toBe('at-sign');
    expect(searchIcons('❤️')).toEqual(['heart', 'ph:heart']);
  });

  it('puts the common icons a name finds before the rest, and matches by meaning after them', () => {
    const arrows = searchIcons('arrow');
    expect(arrows.slice(0, 5).sort()).toEqual(['arrow-down', 'arrow-left', 'arrow-right', 'arrow-up', 'arrow-up-right']);
    const named = arrows.map((k) => k.includes('arrow'));
    expect(named.indexOf(false)).toBeGreaterThan(100);
  });
});

describe('unknown icon refusal', () => {
  it('names close icons rather than the whole catalogue', () => {
    const msg = unknownIconMessage('phone-ringing');
    expect(msg).toMatch(/^"phone-ringing" is not an available icon\. Close names: phone/);
    expect(msg).toContain('read_project with sections ["icons"]');
    expect(msg).toContain('iconQuery');
    expect(msg.length).toBeLessThan(300);
    // One that asks for a Phosphor icon is answered with Phosphor's, each once.
    expect(closeIcons('ph:house-heavy')[0]).toBe('ph:house');
    expect(closeIcons('ph:house-heavy').every((k) => k.startsWith('ph:'))).toBe(true);
    expect(closeIcons('ph:zzz')).toEqual([]);
    expect(closeIcons('instagram-logo')).toContain('instagram');
    expect(closeIcons('blue-sky')).toContain('bluesky');
    // A short word counts only whole: "tv" finds the TV, and "set" is no reason to offer it Settings first.
    expect(closeIcons('tv-set')[0]).toBe('tv');
  });

  it('falls back to common icons when nothing is close', () => {
    expect(unknownIconMessage('flux-capacitor')).toMatch(/Icons include sparkles/);
    expect(unknownIconMessage(3)).toMatch(/^expected an icon name, such as sparkles.*sections \["icons"\]/);
    expect(unknownIconMessage('flux-capacitor').length).toBeLessThan(300);
  });

  it('reads a family’s name as where to look, and ranks by the rest', () => {
    expect(searchIcons('phosphor phone')[0]).toBe('ph:phone');
    expect(searchIcons('arrow right phosphor')[0]).toBe('ph:arrow-right');
    expect(searchIcons('ph:phone c')).toEqual(searchIcons('phone c', 'phosphor'));
    expect(searchIcons('lucide arrow')).toEqual(searchIcons('arrow', 'lucide'));
    expect(searchIcons('lucide')).toEqual(searchIcons('', 'lucide'));
    expect(searchIcons('phosphor phone', 'lucide')).toEqual([]);
    expect(searchIcons('phosphor logo')[0]).toBe('ph:phosphor-logo');
    // Two letters start a name; they are not the family.
    expect(searchIcons('ph').slice(0, 5)).toContain('phone');
  });

  it('keeps each weight’s own drawings: a bold line is wider than a thin one', () => {
    // The minus sign is one bar, whose height is its line's width.
    const bar = (w: string) =>
      Math.max(...(iconDrawing(`ph:minus${w}`)![0][1].d as string).match(/a(\d+)/gi)!.map((n) => Number(n.slice(1))));
    expect(['-thin', '-light', '', '-bold'].map(bar)).toEqual([4, 6, 8, 12]);
  });
});
