import { afterEach, describe, expect, it } from 'vitest';
import { closeRigs, rig } from './helpers/agent-gateway';
import { makeCatalogue } from '../../src/main/agent-gateway/gateway';

afterEach(closeRigs);

describe('asking for just the input fields an agent needs', () => {
  it('indexes every input shape without changing its required keys', () => {
    const catalogue = makeCatalogue();
    type Shape = { properties?: Record<string, unknown>; required?: string[] };
    const keys = (shape: Shape) => ({
      names: Object.keys(shape.properties ?? {}),
      ...(shape.required ? { required: shape.required } : {})
    });
    for (const { id } of catalogue.all()) {
      const shape = catalogue.describe(id)!.input as Shape & { oneOf?: Shape[]; anyOf?: Shape[] };
      const expected = shape.oneOf ? { oneOf: shape.oneOf.map(keys) } : shape.anyOf ? { anyOf: shape.anyOf.map(keys) } : keys(shape);
      const index = catalogue.describeFields(id, [])!;
      expect(index.inputFields, id).toEqual(expected);
      expect(index).not.toHaveProperty('input');
    }
  });

  it('distinguishes an index and a partial contract from the complete schema', async () => {
    const r = await rig();
    const operations = ['upsert_managed_component', 'site.update'];
    const full = (await r.call('studio_describe', { operations })).body.operations as object[];
    const index = (await r.call('studio_describe', { operations, fields: [] })).body.operations as object[];
    expect(index).toMatchObject([
      {
        id: operations[0],
        partial: true,
        previewable: true,
        effect: 'edit',
        inputFields: { names: expect.arrayContaining(['name', 'nodes', 'properties']), required: ['name'] }
      },
      { id: operations[1], partial: true, inputFields: { names: expect.arrayContaining(['privacyConsent', 'integrations']) } }
    ]);
    expect(JSON.stringify(index).length).toBeLessThan(JSON.stringify(full).length / 20);
    expect(index[0]).not.toHaveProperty('input');
    expect(index[0]).not.toHaveProperty('inputFields.properties');
    const subset = await r.call('studio_describe', { operations, fields: ['name', 'privacyConsent', 'unavailable', 'constructor'] });
    expect(subset.body.operations).toMatchObject([
      {
        id: operations[0],
        inputFields: { properties: { name: expect.anything() }, notFound: ['privacyConsent', 'unavailable', 'constructor'] }
      },
      {
        id: operations[1],
        inputFields: {
          properties: { name: expect.anything(), privacyConsent: expect.anything() },
          notFound: ['unavailable', 'constructor']
        }
      }
    ]);
    expect(JSON.stringify(subset.body)).not.toContain('"integrations":');
    expect((await r.call('studio_describe', { operations })).body.operations).toEqual(full);
  });

  it('keeps alternative inputs separate and reports unknown operations and fields independently', async () => {
    const r = await rig();
    const { body } = await r.call('studio_describe', { operations: ['draft_site_copy', 'not_an_operation'], fields: ['task', 'picks'] });
    expect(body.notFound).toMatchObject([{ id: 'not_an_operation' }]);
    const [draft] = body.operations as { inputFields: { oneOf: { properties: object }[] } }[];
    expect(draft.inputFields.oneOf).toHaveLength(4);
    for (const item of draft.inputFields.oneOf)
      expect(item).toMatchObject({ required: expect.arrayContaining(['task']), properties: { task: expect.anything() } });
    expect(draft.inputFields.oneOf.filter((x) => Object.hasOwn(x.properties, 'picks'))).toHaveLength(1);
    expect(draft.inputFields).not.toHaveProperty('notFound');
  });

  it('returns every field tied to a name with its own transitive definitions, and no others', async () => {
    const r = await rig();
    const catalogue = makeCatalogue();
    const op = 'upsert_managed_component';
    const schema = catalogue.describe(op)!.input as { properties: Record<string, unknown>; $defs: Record<string, unknown> };
    for (const [field, original] of Object.entries(schema.properties)) {
      const { body } = await r.call('studio_describe', { operations: [op], fields: [field] });
      const [picked] = body.operations as { inputFields: { properties: Record<string, unknown>; $defs?: Record<string, unknown> } }[];
      expect(picked.inputFields.properties, field).toEqual({ [field]: original });
      const reached = new Set<string>();
      function visit(value: unknown) {
        if (!value || typeof value !== 'object') return;
        for (const [key, obj] of Object.entries(value)) {
          if (key !== '$ref') visit(obj);
          else {
            const name = String(obj).split('/').at(-1)!;
            if (reached.has(name)) continue;
            reached.add(name);
            expect(picked.inputFields.$defs?.[name], field).toEqual(schema.$defs[name]);
            visit(schema.$defs[name]);
          }
        }
      }
      visit(original);
      expect(new Set(Object.keys(picked.inputFields.$defs ?? {}))).toEqual(reached);
    }
  });
});
