import { z } from 'zod';

/**
 * A fixed argument schema as JSON Schema, without its `$schema` line, converted once: the tools are built again for every
 * step of every run, and several times a step to see which groups a run could still ask for (orchestrator.ts), so
 * converting the same schemas each time was most of what building them cost. Each call gets its own copy, which the
 * caller may change. Only for schemas made once (a module's constants): one built for the run converts as it is.
 */
export function fixedJsonSchema(schema: z.ZodType, options: Parameters<typeof z.toJSONSchema>[1]): Record<string, unknown> {
  const key = JSON.stringify(options ?? {});
  let byOptions = converted.get(schema);
  if (!byOptions) converted.set(schema, (byOptions = new Map()));
  let json = byOptions.get(key);
  if (!json) {
    json = z.toJSONSchema(schema, options) as Record<string, unknown>;
    delete json.$schema;
    byOptions.set(key, json);
  }
  return structuredClone(json);
}

/**
 * `schema` without the limits Zod writes on every whole number that has none of its own: what a computer can count to,
 * which tells a model nothing and takes room from a small one's window. The app still checks each value it is sent.
 */
export function withoutSafeLimits<T>(schema: T): T {
  if (Array.isArray(schema)) return schema.map(withoutSafeLimits) as T;
  if (!schema || typeof schema !== 'object') return schema;
  return Object.fromEntries(
    Object.entries(schema)
      .filter(([k, v]) => !(k === 'maximum' && v === Number.MAX_SAFE_INTEGER) && !(k === 'minimum' && v === Number.MIN_SAFE_INTEGER))
      .map(([k, v]) => [k, withoutSafeLimits(v)])
  ) as T;
}

const converted = new WeakMap<z.ZodType, Map<string, Record<string, unknown>>>();
