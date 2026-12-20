const text = { type: 'string' };
const flag = { type: 'boolean' };
const object = (properties: Record<string, unknown>, required = Object.keys(properties)) => ({
  type: 'object',
  properties,
  required,
});
const array = (items: unknown) => ({ type: 'array', items });
const plan = object({
  id: text,
  kind: { enum: ['task', 'service', 'pipeline'] },
  dependencies: array({ type: 'object' }),
  steps: { type: 'object' },
});
const result = object({ state: text, durationMs: { type: 'number' }, timedOut: flag });
const preview = { plan, cache: array(object({ enabled: flag, reason: text })) };
const execution = { id: text, result };
const envelope = (properties: Record<string, unknown>) =>
  object({ formatVersion: { const: 1 }, ...properties });

export function outputSchema(command: string) {
  const schemas: Record<string, object> = {
    // Preserve the array consumed by existing 0.9 scripts and the VS Code extension.
    list: array(object({ id: text, kind: { enum: ['command', 'pipeline'] }, name: text })),
    check: envelope({ valid: flag, commands: { type: 'integer' }, directory: text }),
    plan: envelope({ plan }),
    doctor: envelope({
      ok: flag,
      checks: array(object({ id: text, status: text, message: text })),
    }),
    ci: envelope({ ...execution, errors: array(text) }),
    run: {
      oneOf: [
        envelope(execution),
        envelope(preview),
        envelope({ previews: array(object(preview)) }),
        envelope({ results: array(object(execution)) }),
      ],
    },
  };
  if (!Object.hasOwn(schemas, command))
    throw new Error(
      `No output schema for ${command}. Available: ${Object.keys(schemas).join(', ')}`,
    );
  return { $schema: 'https://json-schema.org/draft/2020-12/schema', ...schemas[command] };
}
