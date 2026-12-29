/**
 * The search of a website for the private values in the project's .env files, made before it is published, exported or
 * pushed to a repository. The author is told which variable's value is in which file, never the value: beside an export
 * once it is made, and before a publish or a push sends anything, which stops until they say to go ahead (kept on this
 * computer, outside the project, for that variable in that file of that folder alone). It reads each file as a publish
 * reads one for the user's saved secrets, compressed ones included (hosting/publish.ts, deploy-scan.ts).
 */
import { createHash } from 'node:crypto';
import { promises as fs } from 'node:fs';
import { join, relative, sep } from 'node:path';
import { canonicalDir } from '../runtime/policy';
import { contentSecret, isPrecompressed } from './hosting/deploy-scan';
import { filesHolding } from './hosting/publish';
import { readPrivateEnvValues, type PrivateEnvValue } from './project/endpoint-env';
import { redactSecrets } from './sources/redact';
import { secretForms } from '@shared/sources';
import type { PrivateValuesFound } from '@shared/private-values';
import type { SiteDoc } from '@shared/types';
import { atomicWrite } from './project/fsutil';
import type { ProjectSession } from './project/session';

/** Shorter values turn up in ordinary text and code by chance. */
export const MIN_SEARCHED_LENGTH = 8;

/** Settings many projects give a variable, which no one keeps to themselves. */
const COMMON = new Set([
  'production',
  'development',
  'undefined',
  'localhost',
  '127.0.0.1',
  'disabled',
  'password',
  'changeme',
  'postgres',
  'required',
  'optional',
  'verbose',
  'warning',
  'example.com'
]);

/** An address with nothing of its own in it: no sign-in, path or query. */
function plainOrigin(value: string): boolean {
  try {
    const u = new URL(value);
    return /^https?:$/.test(u.protocol) && !u.username && !u.password && !u.search && !u.hash && u.pathname === '/';
  } catch {
    return false;
  }
}

/** Whether finding `value` in a website says anything: not a short or everyday setting, nor what the site says of itself. */
export function tellingValue(value: string, site?: Pick<SiteDoc, 'name' | 'baseUrl' | 'identity'>): boolean {
  const v = value.trim();
  if (v.length < MIN_SEARCHED_LENGTH || COMMON.has(v.toLowerCase())) return false;
  // Whole numbers (a port, a date, a size), one character over and over, and a region such as eu-west-1.
  if (/^\d{1,15}$/.test(v) || /^(.)\1*$/s.test(v) || /^[a-z]{2,4}(-[a-z]{2,10}){1,2}-?\d$/.test(v)) return false;
  // A web address with no more than its host, a host name, and an email address: pages show and link to them.
  if (plainOrigin(v) || /^([a-z][a-z-]*\.)+[a-z]{2,}(:\d+)?$/.test(v) || /^[^\s@:/]+@[^\s@:/]+\.[a-z]{2,}$/i.test(v)) return false;
  // A folder or an address within the site.
  if (/^\.{0,2}\/[a-z/_.-]*$/.test(v)) return false;
  const own = [site?.name, site?.identity?.name, site?.baseUrl].filter((s): s is string => !!s);
  return !own.some((s) => s.trim().toLowerCase() === v.toLowerCase());
}

/** A file to search: `path` as the author is told it, its own among those searched together. */
export interface SearchedFile {
  path: string;
  abs: string;
}

export interface EnvFinding {
  /** The variable, and the file that sets it. */
  name: string;
  from: string;
  /** The files that hold its value, in order. */
  paths: string[];
  /** Each of those files with this variable, by an ID that says neither. */
  ids: string[];
}

const digest = (...parts: string[]) => createHash('sha256').update(JSON.stringify(parts)).digest('hex');

/** Pictures, fonts, video and sound: nothing a build or an author writes a setting into. */
const MEDIA = /\.(png|jpe?g|gif|webp|avif|ico|heic|woff2?|ttf|otf|eot|mp4|webm|mov|mp3|wav|ogg|m4a|wasm)$/i;

/** Every plain file below `root`, by its path there after `prefix`. */
export async function websiteFiles(root: string, prefix = ''): Promise<SearchedFile[]> {
  const out: SearchedFile[] = [];
  const walk = async (dir: string): Promise<void> => {
    for (const e of await fs.readdir(dir, { withFileTypes: true })) {
      const abs = join(dir, e.name);
      if (e.isDirectory()) await walk(abs);
      else if (e.isFile()) out.push({ path: prefix + relative(root, abs).split(sep).join('/'), abs });
    }
  };
  await walk(root);
  return out;
}

/**
 * Which of `values` are in `files`, in their text or their names. A compressed copy (page.html.gz) of a file that holds
 * the value too goes with that file; one that holds it alone is named itself.
 */
export async function findEnvValues(
  files: readonly SearchedFile[],
  values: readonly PrivateEnvValue[],
  signal?: AbortSignal
): Promise<EnvFinding[]> {
  if (!values.length || !files.length) return [];
  const searched = files.filter((f) => !MEDIA.test(f.path));
  const holding = new Set(
    await filesHolding(
      searched,
      values.map((v) => v.value),
      signal
    )
  );
  const found = values.map((v) => ({ name: v.name, from: v.from, paths: [] as string[], ids: [] as string[] }));
  // Each file before its compressed copies.
  const holders = values.map(() => new Set<string>());
  for (const f of [...files.filter((f) => !isPrecompressed(f.path)), ...files.filter((f) => isPrecompressed(f.path))]) {
    const bytes = holding.has(f.path) ? await fs.readFile(f.abs) : null;
    // A value in a file's name is never shown to the author.
    const shown = redactSecrets(
      f.path,
      values.map((v) => v.value)
    );
    values.forEach((v, i) => {
      if (
        secretForms(v.value).some((form) => f.path.includes(form)) ||
        (bytes && contentSecret(f.path, bytes, [v.value]).verdict === 'held')
      ) {
        holders[i].add(f.path);
        if (isPrecompressed(f.path) && holders[i].has(f.path.slice(0, -3))) return;
        found[i].paths.push(shown);
        found[i].ids.push(digest(v.name, v.from, f.path));
      }
    });
  }
  return found.filter((f) => f.paths.length > 0);
}

/** Where the website goes, for what the author is told to do. */
export type EnvSearchFor = 'publish' | 'export' | 'push';

const placeOf = (f: EnvFinding) => {
  const others = f.paths.length - 1;
  return others ? `${f.paths[0]} and ${others} more ${others === 1 ? 'file' : 'files'}` : f.paths[0];
};

/** What the author is told of one variable's value: its name and where it is, never the value. */
export function envFindingNote(f: EnvFinding, what: EnvSearchFor): string {
  const others = f.paths.length - 1;
  const place = placeOf(f);
  const read =
    what === 'push'
      ? `which ${others ? 'were' : 'was'} pushed to the repository, so anyone who can read the repository can read it`
      : `which ${others ? 'go' : 'goes'} out with the website, so visitors may be able to read it`;
  return `The value of ${f.name} in ${f.from} is written in ${place}, ${read}. If it is private, take it out of the site’s content or code, ${what} again, and replace the key or password itself.`;
}

const UNREAD = (files: string[], what: EnvSearchFor) =>
  `${files.join(' and ')} couldn’t be read, so what you ${what === 'push' ? 'pushed' : `${what}ed`} wasn’t searched for its private values.`;

/**
 * The private values of the project at `dir` that `files` hold, and what is said of a search that couldn't be made. It
 * never throws, and says nothing of why, since an error's words could quote a file.
 */
async function searchWebsite(
  dir: string,
  files: () => Promise<readonly SearchedFile[]>,
  site: SiteDoc,
  what: EnvSearchFor,
  signal?: AbortSignal
): Promise<{ found: EnvFinding[]; notes: string[] }> {
  const { values, unread } = await readPrivateEnvValues(dir);
  const notes = unread.length ? [UNREAD(unread, what)] : [];
  const telling = values.filter((v) => tellingValue(v.value, site));
  if (!telling.length) return { found: [], notes };
  try {
    return { found: await findEnvValues(await files(), telling, signal), notes };
  } catch {
    return { found: [], notes: signal?.aborted ? notes : [...notes, 'The website couldn’t be searched for the private values in .env.'] };
  }
}

/** What an export says of the private values it holds: it is made all the same. */
export async function envValueNotes(...args: Parameters<typeof searchWebsite>): Promise<string[]> {
  const { found, notes } = await searchWebsite(...args);
  return [...notes, ...found.map((f) => envFindingNote(f, args[3]))];
}

/** Where the choices are kept, in userData: the IDs allowed in each project folder, by a digest of the project and where it is. */
const CHOICES = 'private-values.json';
const folderKey = (s: ProjectSession) => digest(s.state.manifest.projectId, canonicalDir(s.dir));
/** What each open project was last stopped for: only that can be allowed. */
const asked = new WeakMap<ProjectSession, Set<string>>();

/** The choices kept on this computer: none when there is no readable file, so the author is asked again. */
async function choices(userData: string): Promise<Map<string, string[]>> {
  try {
    const raw: unknown = JSON.parse(await fs.readFile(join(userData, CHOICES), 'utf8'));
    const lists = raw && typeof raw === 'object' ? Object.entries(raw) : [];
    return new Map(lists.flatMap(([key, ids]) => (Array.isArray(ids) ? [[key, ids.filter((id) => typeof id === 'string')]] : [])));
  } catch {
    return new Map();
  }
}

/** Why a publish or push of `files` stops before anything is sent (null: it doesn't), and what else is said of the search. */
export async function privateValuesStop(
  userData: string,
  s: ProjectSession,
  files: () => Promise<readonly SearchedFile[]>,
  site: SiteDoc,
  what: 'publish' | 'push',
  signal?: AbortSignal
): Promise<{ stop: PrivateValuesFound | null; message: string; notes: string[] }> {
  const { found, notes } = await searchWebsite(s.dir, files, site, what, signal);
  const kept = new Set(found.length ? (await choices(userData)).get(folderKey(s)) : []);
  const left = found
    .map((f) => {
      const at = f.ids.flatMap((id, i) => (kept.has(id) ? [] : [i]));
      return { ...f, paths: at.map((i) => f.paths[i]), ids: at.map((i) => f.ids[i]) };
    })
    .filter((f) => f.ids.length > 0);
  if (!left.length) return { stop: null, message: '', notes };
  const ids = left.flatMap((f) => f.ids);
  asked.set(s, new Set(ids));
  const said = (f: EnvFinding, place: string) => `The value of ${f.name} in ${f.from} is written in ${place}.`;
  return {
    // Every file, as going ahead allows each; the message, said where there is no question, is short.
    stop: { ids, lines: left.map((f) => said(f, f.paths.join(', '))) },
    message: `Nothing was ${what === 'push' ? 'pushed' : 'published'}, because the website holds private values. ${left.map((f) => said(f, placeOf(f))).join(' ')} Take ${ids.length === 1 ? 'it' : 'them'} out of the site’s content or code, then ${what} again.`,
    notes
  };
}

/** One change to the choices at a time. */
let saving: Promise<unknown> = Promise.resolve();

/** Keep the author's choice to let `ids`, which the last stop named, go out. Whether it was kept. */
export async function allowPrivateValues(userData: string, s: ProjectSession, ids: unknown): Promise<boolean> {
  const named = asked.get(s);
  if (!named || !Array.isArray(ids) || !ids.length || !ids.every((id) => typeof id === 'string' && named.has(id))) return false;
  const save = async () => {
    const all = await choices(userData);
    const key = folderKey(s);
    all.set(key, [...new Set([...(all.get(key) ?? []), ...(ids as string[])])]);
    await atomicWrite(join(userData, CHOICES), `${JSON.stringify(Object.fromEntries(all), null, 2)}\n`, { mode: 0o600 });
  };
  const saved = saving.then(save);
  saving = saved.catch(() => undefined);
  await saved;
  return true;
}
