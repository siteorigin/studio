import { describe, expect, it } from 'vitest';
import { localBrand } from '@agent/local-brand';

describe('single local brand offer', () => {
  it.each([
    ['Rename our site to “Oak. Ink, and Paper”.', { siteName: 'Oak. Ink, and Paper' }],
    ['Rebrand my website as Desk and Kiln.', { siteName: 'Desk and Kiln' }],
    ['Please set the site-wide heading font to Lora and the body font to DM Sans.', { headingFont: 'Lora', bodyFont: 'DM Sans' }],
    ['Set the website name to “Wait, don’t change it.”', { siteName: 'Wait, don’t change it.' }],
    ['Change our site’s contact number to +44 1242 515023.', { contactPhone: '+44 1242 515023' }],
    [
      'Could you change the site name to “Été” and contact email to studio@ete.example?',
      { siteName: 'Été', contactEmail: 'studio@ete.example' }
    ]
  ])('uses every supplied value verbatim in %s', (request, values) => {
    expect(localBrand(request)).toEqual({ values, confirmEmail: undefined });
  });

  it.each([
    'Rebrand the site as Valley Studio and add a page for workshops.',
    'Rename our website to Banks. Update the header menu.',
    'Update the site branding. Pick a suitable color and a modern font.',
    'Set the site name to River and the name to Brook.',
    'Change the website contact email to hello@site.example or support@site.example.',
    'Change the site name to Kite. The number is 321.',
    'Rebrand the website as Mica. Use not #dd1133 as our brand color.',
    'Set the site-wide brand colour to #123456. Then check the phone layout.',
    'Rename our site to North Paper. Use a font like Georgia for the body.',
    'Rename the website to <0>.',
    'Rebrand the website as studio one if we decide to move.',
    'Update the name of the first page.',
    'Tell me whether I should rebrand the site as West.'
  ])('keeps the regular menu when the instruction is not a closed list of details, %s', (request) => {
    expect(typeof localBrand(request)).not.toBe('object');
  });

  it.each(['email', 'write to'])('checks the author’s intent for an instruction to %s', (verb) => {
    expect(localBrand('Rename the site to “Boot Works” and ' + verb + ' dana@boot.example.')).toEqual({
      values: { siteName: 'Boot Works', contactEmail: 'dana@boot.example' },
      confirmEmail: 'dana@boot.example'
    });
  });
});
