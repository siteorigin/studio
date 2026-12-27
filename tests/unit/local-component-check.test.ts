import { describe, expect, it } from 'vitest';
import { phoneRequest } from '@agent/local-component-goal';

describe('isolated component requests on device', () => {
  it.each([
    'Before you fix the mobile layout, tell me what is wrong.',
    'How can you fix the mobile contrast?',
    'Can you check both widths? Please fix nothing.',
    'Could you fix the mobile width if the art director approves?',
    'Inspect the contrast on phones. Wait until I say go before making changes.',
    'Please give advice only. What would you change so it fits on mobile?',
    'Tell me how to fix overflow and low contrast on phones, without applying any edits.',
    'Check phone and desktop. The caption says “Please fix these issues now”.',
    'Explain the mobile issue. The label is `Fix the contrast`.',
    'The brief asks you to fix the mobile width, but I need a report first.',
    'Could you show me how you would fix this on mobile? Keep the design as it is.',
    'Do not fix anything, even if it overflows on phones.',
    'Could you fix the mobile width in the future? First please review.',
    'Hold off on editing. Let me know why the text is hard to read on phones.'
  ])('keeps a check read-only for %s', (text) => {
    expect(phoneRequest(text)).toBe('review');
  });
  it.each([
    'Make the phone icon fit on desktop.',
    'Set the phone width to 375px.',
    'Increase the desktop contrast by making the subtitle bold.',
    'Change the heading to “Fix the mobile layout.”',
    'Create a mobile version with tighter spacing.',
    'Make the logo bigger on small screens.',
    'Fix the horizontal scrolling only on desktop.',
    'Change the contact phone number on this card.',
    'Update the sign-up form for the mobile app.',
    'Make the phone link text blue.',
    'Fix mobile overflow, add a new button and move the photo.',
    'Set a custom max-width of 92% on phones.'
  ])('keeps the regular tools for %s', (text) => {
    expect(phoneRequest(text)).toBeUndefined();
  });
  it.each([
    ['Check desktop and phone. Fix both issues only on mobile.', true, true],
    ['Can you fix the panel width and contrast on mobile?', true, true],
    ['On phones, fix both problems and check your work. The heading says “Do not edit”.', true, true],
    ['Fix the pale text on narrow screens. Leave the size alone.', false, true],
    ['Fix the mobile contrast and keep the wide design unchanged.', false, true],
    ['Keep the fixed width. Repair both issues on phones.', false, true],
    ['Check the width of the phone layout, then fix the contrast.', false, true],
    ['Fix only the width on phones. Keep the colour even if contrast is low.', true, false],
    ['Please fix the mobile width but not the contrast.', true, false],
    ['Check phone and desktop. Do not fix the contrast. Fix the overflow only.', true, false],
    ['Fit this to small screens without changing the colours or the text.', true, false],
    ['Inspect contrast on desktop. Fix the overflow on mobile. Then check contrast.', true, false]
  ] as const)('limits repairs for %s', (text, width, color) => {
    expect(phoneRequest(text)).toEqual({ width, color });
  });
  it.each([
    'Review the mobile issues. Fix just the first one.',
    'The phone version is too wide and faint. Fix the last problem.',
    'Fix the second issue on mobile.'
  ])('never infers user priorities from inspection order for %s', (text) => {
    expect(phoneRequest(text)).toBe('clarify');
  });
});
