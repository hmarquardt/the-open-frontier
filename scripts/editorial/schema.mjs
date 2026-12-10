import { zodToJsonSchema } from 'zod-to-json-schema';
import { Handoff } from '../../src/schemas/editorial-handoff.ts';
export const schema = zodToJsonSchema(Handoff, {
  name: 'EditorialHandoffV1',
  $refStrategy: 'none',
});
if (import.meta.main) console.log(JSON.stringify(schema, null, 2));
