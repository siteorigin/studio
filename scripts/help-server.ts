/** Run with npx tsx --tsconfig tsconfig.node.json scripts/help-server.ts [--studio]. */
import { spawn } from 'node:child_process';
import { once } from 'node:events';
import { createRequire } from 'node:module';
import { parseArgs } from 'node:util';
import { compileHelp } from '../src/shared/help-docs/bundle';
import { readHelpCorpus } from '../src/shared/help-docs/corpus';
import { HELP_SOURCE_DIR, readHelpSources } from './help-build';
import { createResponder, fireworks } from './online-help/answer';
import { serveHelp } from './online-help/bridge';

const {
  values: { studio }
} = parseArgs({ options: { studio: { type: 'boolean' } } });
const corpus = readHelpCorpus(readHelpSources(HELP_SOURCE_DIR));
if (corpus.problems.length) throw new Error('Help documents failed validation. Run npm run help:check.');
const provider = fireworks(process.env.FIREWORKS_API_KEY ?? '', (usage) => console.log(JSON.stringify(usage)));
const bridge = await serveHelp(createResponder(compileHelp(corpus).content, provider), studio ? 0 : 8789);
console.log('Development Help is listening at ' + bridge.url);
try {
  if (studio) {
    const env = { ...process.env };
    delete env.FIREWORKS_API_KEY;
    const child = spawn(createRequire(import.meta.url)('electron'), ['.'], {
      stdio: 'inherit',
      env: { ...env, SITEORIGIN_HELP_URL: bridge.url }
    });
    const [code] = await once(child, 'exit');
    process.exitCode = code ?? 1;
  } else {
    await Promise.race([once(process, 'SIGINT'), once(process, 'SIGTERM')]);
  }
} finally {
  await bridge.close();
}
