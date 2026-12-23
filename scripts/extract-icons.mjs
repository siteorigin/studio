// Writes the icon catalogue the editor and the generator read, into src/shared/icon-data/: every Lucide icon (ISC), every
// Phosphor icon in its six weights (MIT), and the brand marks in icon-brands.mjs (Simple Icons, CC0).
// Run from the repository root: node scripts/extract-icons.mjs
//
// Lucide's drawings are the installed lucide-react's. Its search words (lucide-static, the same version) and Phosphor's
// drawings and words are fetched from npm into .tmp/icons, so neither is a dependency of the app.
import { execFileSync } from 'node:child_process';
import { existsSync, mkdirSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { BRAND_PATHS } from './icon-brands.mjs';

const PHOSPHOR_VERSION = '2.1.1';
const OUT = 'src/shared/icon-data';
const LUCIDE = 'node_modules/lucide-react';
const WEIGHTS = ['regular', 'thin', 'light', 'bold', 'fill', 'duotone'];

/** Lucide icons a brand mark's name would hide, under a name of their own. */
const RENAMED = { signal: 'signal-bars', rss: 'rss-waves' };

/** The icons the picker groups by what they are for, first in the catalogue; every other Lucide icon follows by name. */
const CURATED = [
  'arrow-right',
  'arrow-left',
  'arrow-up',
  'arrow-down',
  'arrow-up-right',
  'chevron-right',
  'chevron-left',
  'chevron-up',
  'chevron-down',
  'external-link',
  'link',
  'download',
  'upload',
  'share-2',
  'search',
  'funnel',
  'settings',
  'refresh-cw',
  'log-in',
  'log-out',
  'power',
  'ban',
  'info',
  'circle-question-mark',
  'circle-exclamation-point',
  'triangle-exclamation-point',
  'check',
  'circle-check',
  'square-check',
  'list-checks',
  'badge-check',
  'circle',
  'circle-dot',
  'star',
  'star-half',
  'heart',
  'thumbs-up',
  'thumbs-down',
  'sparkles',
  'sparkle',
  'quote',
  'plus',
  'minus',
  'x',
  'menu',
  'layers',
  'layout-grid',
  'grid-3x3',
  'list',
  'briefcase',
  'chart-line',
  'chart-bar',
  'chart-pie',
  'trending-up',
  'target',
  'lightbulb',
  'rocket',
  'compass',
  'award',
  'trophy',
  'medal',
  'crown',
  'shield-check',
  'shield',
  'lock',
  'lock-open',
  'key',
  'zap',
  'handshake',
  'heart-handshake',
  'presentation',
  'calculator',
  'scale',
  'gavel',
  'landmark',
  'file-text',
  'clipboard-list',
  'clipboard-check',
  'id-card',
  'megaphone',
  'newspaper',
  'percent',
  'badge-percent',
  'shopping-cart',
  'shopping-bag',
  'store',
  'tag',
  'tags',
  'credit-card',
  'wallet',
  'banknote',
  'coins',
  'piggy-bank',
  'receipt',
  'dollar-sign',
  'euro',
  'pound-sterling',
  'ticket',
  'gift',
  'package',
  'package-check',
  'box',
  'warehouse',
  'factory',
  'forklift',
  'truck',
  'phone',
  'phone-call',
  'headset',
  'mail',
  'mail-open',
  'send',
  'at-sign',
  'inbox',
  'message-circle',
  'message-square',
  'messages-square',
  'contact',
  'map-pin',
  'map',
  'navigation',
  'route',
  'globe',
  'earth',
  'clock',
  'alarm-clock',
  'hourglass',
  'timer',
  'history',
  'calendar',
  'calendar-check',
  'calendar-days',
  'users',
  'user',
  'users-round',
  'circle-user',
  'user-check',
  'user-plus',
  'house',
  'building',
  'building-2',
  'hotel',
  'castle',
  'church',
  'school',
  'hospital',
  'flag',
  'bell',
  'bookmark',
  'accessibility',
  'life-buoy',
  'hammer',
  'wrench',
  'drill',
  'hard-hat',
  'shovel',
  'axe',
  'paint-roller',
  'paintbrush',
  'brush',
  'spray-can',
  'brush-cleaning',
  'palette',
  'pen-tool',
  'pencil',
  'ruler',
  'scissors',
  'plug',
  'battery-charging',
  'solar-panel',
  'door-open',
  'lamp',
  'armchair',
  'sofa',
  'bed',
  'bath',
  'shower-head',
  'camera',
  'image',
  'printer',
  'code',
  'laptop',
  'monitor',
  'smartphone',
  'tablet',
  'watch',
  'wifi',
  'cloud',
  'database',
  'server',
  'cpu',
  'bot',
  'keyboard',
  'mouse-pointer-click',
  'mic',
  'video',
  'film',
  'clapperboard',
  'play',
  'headphones',
  'radio',
  'tv',
  'music',
  'guitar',
  'piano',
  'drum',
  'gamepad-2',
  'puzzle',
  'dices',
  'book',
  'book-open',
  'notebook-pen',
  'library',
  'languages',
  'type',
  'coffee',
  'utensils',
  'chef-hat',
  'pizza',
  'cake',
  'cookie',
  'croissant',
  'wine',
  'beer',
  'cup-soda',
  'ice-cream-cone',
  'apple',
  'carrot',
  'soup',
  'sandwich',
  'salad',
  'fish',
  'egg',
  'stethoscope',
  'heart-pulse',
  'activity',
  'pill',
  'syringe',
  'brain',
  'eye',
  'ear',
  'smile',
  'baby',
  'dumbbell',
  'bike',
  'footprints',
  'hand-heart',
  'hand-helping',
  'graduation-cap',
  'car',
  'bus',
  'plane',
  'train-front',
  'ship',
  'sailboat',
  'fuel',
  'ambulance',
  'mountain',
  'waves',
  'tent',
  'flame',
  'snowflake',
  'droplet',
  'umbrella',
  'thermometer',
  'wind',
  'cloud-sun',
  'sun',
  'moon',
  'leaf',
  'sprout',
  'flower',
  'flower-2',
  'trees',
  'tree-pine',
  'tree-deciduous',
  'clover',
  'recycle',
  'dog',
  'cat',
  'paw-print',
  'bird',
  'bone',
  'shirt',
  'glasses',
  'gem',
  'diamond',
  'ribbon',
  'party-popper'
];

const failed = [];

/** The npm package `spec` unpacked under .tmp/icons, fetched once; `only` limits what is unpacked. */
function fetched(name, version, only = []) {
  const dir = resolve('.tmp/icons', `${name.replace(/[@/]/g, '_')}-${version}`);
  if (existsSync(join(dir, 'done'))) return join(dir, 'package');
  rmSync(dir, { recursive: true, force: true });
  mkdirSync(dir, { recursive: true });
  const [{ filename }] = JSON.parse(
    execFileSync('npm', ['pack', `${name}@${version}`, '--json', '--pack-destination', dir], { encoding: 'utf8' })
  );
  execFileSync('tar', ['xzf', filename.replace(/^@/, '').replace('/', '-'), ...only], { cwd: dir });
  writeFileSync(join(dir, 'done'), '');
  return join(dir, 'package');
}

// ---- Lucide ----
const icons = `${LUCIDE}/dist/esm/icons`;
const sources = new Map();
/** Renamed icons are re-exports of their new name. */
const aliases = new Map();
for (const file of readdirSync(icons)
  .filter((f) => f.endsWith('.mjs') && f !== 'index.mjs')
  .sort()) {
  const src = readFileSync(join(icons, file), 'utf8');
  const alias = src.match(/export \{ default \} from '\.\/([a-z0-9-]+)\.mjs'/);
  if (alias) aliases.set(file.slice(0, -4), alias[1]);
  else sources.set(file.slice(0, -4), src);
}
function drawing(name) {
  const m = sources.get(name)?.match(/const __iconData = (\{[\s\S]*?\});\n/);
  if (!m) return void failed.push(`${sources.has(name) ? 'unparsed' : 'missing'} ${name}`);
  // oxlint-disable-next-line typescript/no-implied-eval -- reads the installed lucide package's own icon data
  return Function(`return ${m[1]}`)().node.map(([tag, { key: _key, ...attrs }]) => [tag, attrs]);
}
const tags = JSON.parse(
  readFileSync(
    join(fetched('lucide-static', JSON.parse(readFileSync(`${LUCIDE}/package.json`, 'utf8')).version, ['package/tags.json']), 'tags.json'),
    'utf8'
  )
);
const drawings = {};
const words = {};
const add = (name, from) => {
  if (Object.hasOwn(drawings, name)) failed.push(`${name} twice`);
  drawings[name] = drawing(from);
  // The names it has had before find it too.
  words[name] = [...(tags[from] ?? []), from, ...[...aliases].filter(([, to]) => to === from).map(([old]) => old)];
};
for (const n of CURATED) add(n, aliases.get(n) ?? n);
// An icon the catalogue has under its older name is not listed again under its new one.
const listed = new Set(CURATED.map((n) => aliases.get(n) ?? n));
for (const n of sources.keys()) if (!listed.has(n)) add(RENAMED[n] ?? n, n);

// Lucide 1.x no longer ships brand icons. The brands' own single-colour marks come from Simple Icons (CC0), filled and
// inset to Lucide's 20px live area so a row of marks sits with the outline icons around it.
for (const [k, d] of Object.entries(BRAND_PATHS)) {
  if (Object.hasOwn(drawings, k)) failed.push(`brand ${k} shadows an icon`);
  drawings[k] = [['path', { d, fill: 'currentColor', stroke: 'none', transform: 'translate(2 2) scale(0.8333)' }]];
}

// ---- Phosphor ----
const phosphor = fetched('@phosphor-icons/core', PHOSPHOR_VERSION);
const { icons: meta } = await import(pathToFileURL(join(phosphor, 'dist/index.mjs')).href);
const family = meta.map((i) => i.name).sort();
for (const n of family) {
  const weight = WEIGHTS.find((w) => n.endsWith(`-${w}`));
  if (weight) failed.push(`phosphor ${n} reads as a weight of another icon`);
}
/** An icon's paths in one weight, tab-separated; "~" marks the faint back layer of a duotone. */
function paths(name, weight) {
  const svg = readFileSync(join(phosphor, 'assets', weight, `${name}${weight === 'regular' ? '' : `-${weight}`}.svg`), 'utf8');
  const found = [...svg.matchAll(/<path d="([^"]+)"( opacity="0\.2")?\/>/g)];
  const bare = found.reduce((s, m) => s.replace(m[0], ''), svg);
  if (!found.length || bare !== '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 256 256" fill="currentColor"></svg>')
    failed.push(`unparsed phosphor ${name} ${weight}`);
  return found.map((m) => (m[2] ? '~' : '') + m[1]).join('\t');
}
const weights = Object.fromEntries(WEIGHTS.map((w) => [w, family.map((n) => paths(n, w)).join('\n')]));

/** The words an icon is searched by beside its name, each once. */
const searched = (name, list) => {
  const own = new Set(name.split('-'));
  return [...new Set(list.flatMap((t) => t.toLowerCase().split(/[^a-z0-9]+/)))].filter((w) => w && !own.has(w)).join(' ');
};

// Never overwrite the catalogue with a partial set.
if (failed.length) {
  console.error(failed.join('\n'));
  process.exit(1);
}

const text = (s) => `'${s.replace(/\\/g, '\\\\').replace(/'/g, "\\'").replace(/\n/g, '\\n').replace(/\t/g, '\\t')}'`;
const NOTE = '// Generated by scripts/extract-icons.mjs.';
const LUCIDE_NOTE =
  '/* Icon data from Lucide (https://lucide.dev), ISC licence, Copyright (c) Lucide contributors; brand marks from Simple Icons (https://simpleicons.org), CC0 1.0. */';
const PHOSPHOR_NOTE = '/* Icon data from Phosphor Icons (https://phosphoricons.com), MIT licence, Copyright (c) 2023 Phosphor Icons. */';
mkdirSync(OUT, { recursive: true });
const lucideNames = Object.keys(drawings).filter((n) => !Object.hasOwn(BRAND_PATHS, n));
writeFileSync(
  `${OUT}/names.generated.ts`,
  `${NOTE}\nexport const LUCIDE: string = ${text(lucideNames.join(' '))};\nexport const BRANDS: string = ${text(Object.keys(BRAND_PATHS).join(' '))};\nexport const PHOSPHOR: string = ${text(family.join(' '))};\n`
);
// Strings read when first needed: the compiler and the app's start only scan past them.
writeFileSync(
  `${OUT}/lucide.generated.ts`,
  `${NOTE}\n${LUCIDE_NOTE}\nexport const DRAWINGS: string = ${text(JSON.stringify(drawings))};\n`
);
for (const w of WEIGHTS)
  writeFileSync(`${OUT}/phosphor-${w}.generated.ts`, `${NOTE}\n${PHOSPHOR_NOTE}\nexport const PATHS: string = ${text(weights[w])};\n`);
const byName = new Map(meta.map((i) => [i.name, i]));
writeFileSync(
  `${OUT}/words.generated.ts`,
  `${NOTE} Each icon's search words, one line an icon, in the order of names.generated.ts.\n${LUCIDE_NOTE}\n${PHOSPHOR_NOTE}\n` +
    `export const LUCIDE_WORDS: string = ${text(lucideNames.map((n) => searched(n, words[n])).join('\n'))};\n` +
    `export const PHOSPHOR_WORDS: string = ${text(
      family
        .map((n) => {
          const i = byName.get(n);
          return searched(n, [...i.tags.filter((t) => t !== '*new*' && t !== '*updated*'), i.alias?.name ?? '']);
        })
        .join('\n')
    )};\n`
);
console.log(
  `${lucideNames.length} Lucide, ${Object.keys(BRAND_PATHS).length} brands, ${family.length} Phosphor in ${WEIGHTS.length} weights`
);
