import { describe, expect, it } from 'vitest';
import { phoneRequest } from '@agent/local-component-goal';

describe('isolated component requests on device', () => {
  it.each([
    'Explain why the card does not fit on a phone.',
    'The panels will not fit on phones. What would you do?',
    'The caption is not readable on a small screen. Give me suggestions only.',
    'Please do not fit this card to the mobile viewport.',
    'Do not fix the card that does not fit on mobile.',
    'The phone banner is intentionally wide. Please do not change it.',
    'Repair the phone width. On second thought, leave it alone.',
    'Repair the phone width. Actually leave it alone on phones.',
    'Fix the mobile width but leave it unchanged on desktop and mobile.',
    'Fix the phone contrast. Actually, never mind.',
    'Fix it on mobile? No, leave it as it is.',
    'The mobile width was broken. Please do not fix it.',
    'Fix the mobile overflow if I approve. For now just review it.',
    'Please fix the width on phones tomorrow.',
    'Fix the issue on mobile later. For now I need a diagnosis.',
    'Please fix the mobile width next month. Today I need only advice.',
    'The phone view is too wide. Don’t correct it.',
    'The mobile label is not readable. Do not fix this just yet.',
    'It is not legible on a phone. Can you tell me how I could repair just that?',
    'Fix the contrast on phones. Stop, I changed my mind.',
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
    ['Inspect the phone version and repair anything that does not fit or is hard to read.', true, true],
    ['Fix the rail that will not fit on mobile, without altering the colours.', true, false],
    ['Please correct any panels that do not fit on narrow screens.', true, false],
    ['Fix the phone notice that won’t fit and the label that isn’t readable.', true, true],
    ['On mobile, fix any captions that are not legible.', false, true],
    ['Fix the mobile heading if it is not readable. Keep the width.', false, true],
    ['The panel does not fit on a phone. Fix it.', true, false],
    ['The title is not readable on phones. Please fix that.', false, true],
    ['The box does not fit on mobile. Fix only the contrast.', false, true],
    ['The text is not legible on phones. Fix only the layout.', true, false],
    ['Fix the contrast on mobile. Do not fit this to the screen.', false, true],
    ['Please fix the mobile width. The color is intentional, not a mistake.', true, false],
    ['Do not repair the mobile contrast. Make the card fit the screen.', true, false],
    ['Fix the mobile contrast and leave it alone on desktop.', false, true],
    ['Repair the overflow on phones but leave this unchanged on the desktop.', true, false],
    ['Fix the width on mobile, not the label that is not legible.', true, false],
    ['On phones the caption isn’t legible. Repair only that.', false, true],
    ['The rail does not fit. Please correct this for narrow screens.', true, false],
    ['The mobile panel is too wide. Please fix it.', true, false],
    ['The text has poor contrast on mobile. Please fix that.', false, true],
    ['Overflow on phones and a faint title. Repair this.', true, true],
    ['The box spills over the phone edge. Fix only that, please.', true, false],
    ['The title is hard to read on small screens. Could you correct just that?', false, true],
    ['The layout looks great on mobile. Fix the faded lettering.', false, true],
    ['The line does not fit on phones. Fix this but ignore the low contrast.', true, false],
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
