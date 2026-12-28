import { readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import Ajv2020 from 'ajv/dist/2020.js';
import { describe, expect, it } from 'vitest';
import { makeCatalogue } from '../../src/main/agent-gateway/gateway';
import { SURFACE, type SurfaceTool } from '../../src/main/agent-gateway/surface';
import { runbookTool } from '../../src/main/project-cli/runbook';

const guide = 'docs/mcp.md';
const pages = [
  guide,
  ...readdirSync('docs/mcp')
    .filter((f) => f.endsWith('.md'))
    .map((f) => join('docs/mcp', f))
];
const catalogue = makeCatalogue();
const ajv = new Ajv2020({ strict: false, validateFormats: false });
const runbook = ajv.compile(runbookTool.inputSchema as object);

function examples(file: string) {
  const text = readFileSync(file, 'utf8').replaceAll('\r\n', '\n');
  const blocks = [...text.matchAll(/^\*\*(Arguments|Input) for `(\w+)`\*\*\n\n```json\n([\s\S]*?)\n```$/gm)];
  expect(blocks.length, file).toBe(text.match(/^```json$/gm)?.length ?? 0);
  return blocks.map(([, kind, name, body]) => ({ kind, name, args: JSON.parse(body) as Record<string, unknown> }));
}

describe('the examples in the MCP guide', () => {
  it('covers full calls and individual operation inputs', () => {
    const blocks = pages.flatMap(examples);
    expect(blocks.filter((block) => block.kind === 'Arguments').length).toBeGreaterThanOrEqual(18);
    expect(blocks.filter((block) => block.kind === 'Input').map((block) => block.name)).toEqual(
      expect.arrayContaining(['draft_site_copy', 'patch_code_file'])
    );
  });
  it.each(pages)('matches the public tools and operation inputs in %s', (file) => {
    const operation = (id: string, input: unknown, effect?: string) => {
      const entry = catalogue.get(id);
      expect(entry, id).toBeDefined();
      if (effect) expect(entry!.effect, id).toBe(effect);
      entry!.schema.parse(input ?? {});
    };
    for (const { kind, name, args } of examples(file)) {
      if (kind === 'Input') {
        operation(name, args);
        continue;
      }
      if (name === runbookTool.name) {
        expect(runbook(args), ajv.errorsText(runbook.errors)).toBe(true);
        continue;
      }
      expect(Object.hasOwn(SURFACE, name), name).toBe(true);
      SURFACE[name as SurfaceTool].schema.parse(args);
      if (name === 'studio_read' || name === 'studio_act')
        operation(args.operation as string, args.input, name === 'studio_read' ? 'read' : 'act');
      if (name === 'studio_edit' && Array.isArray(args.changes))
        for (const change of args.changes) operation(change.operation, change.input, 'edit');
    }
  });
});
