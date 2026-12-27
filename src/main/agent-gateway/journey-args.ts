/** Studio and the optional local guide validate the same path before rendering any page. */
import { z } from 'zod';
import { OUTLINE_ARGS } from './outline-args';

const name = z.string().trim().min(1).max(180);
const occurrence = z.number().int().positive();
const choice = z.union([
  name,
  z.strictObject({
    name,
    occurrence: occurrence.optional(),
    role: z.string().trim().min(1).max(50).optional().describe('Match the role from inspect_outline, e.g. textbox or button.'),
    required: z.boolean().optional().describe('Match whether this field is marked required in the accessibility tree.')
  })
]);
const step = z.strictObject({
  name: name.describe('Accessible link name in inspect_outline.'),
  occurrence: occurrence.optional().describe('One-based reading order across links and controls of that name.'),
  openDisclosure: OUTLINE_ARGS.shape.openDisclosure,
  to: OUTLINE_ARGS.shape.pageId.optional().describe('If supplied, stop unless the link reaches this page ID, entry ID or route.')
});
export const JOURNEY_ARGS = z.strictObject({
  pageId: OUTLINE_ARGS.shape.pageId,
  viewport: OUTLINE_ARGS.shape.viewport.default('phone'),
  scheme: OUTLINE_ARGS.shape.scheme,
  steps: z.array(step).min(1).max(4),
  heading: name.optional().describe('Require this accessible heading on arrival.'),
  controls: z.array(choice).min(1).max(8).optional().describe('Require these named controls in the arrival page’s native Tab order.')
});

export type JourneyArgs = z.infer<typeof JOURNEY_ARGS>;
