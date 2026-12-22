import { describe, expect, it } from 'vitest';
import { createStarterState } from '@catalogue/starters';
import { matchingRow } from '@agent/editor-message';
import { starterPartMarks } from '@shared/starter-parts';
import type { InstanceNode } from '@shared/types';
import {
  answerGuidance,
  appearanceAdvice,
  checkDeviceAnswer,
  draftFromBrief,
  openingPhoto,
  photoCheck,
  pickedHeadline,
  readCurrentPageFirst,
  revisedOption,
  revisingDraft
} from '@agent/device-answer';

describe('checking a short local answer', () => {
  it('only highlights a unique short row beginning with a substantial name from the question', () => {
    const intro = 'Waiting for delivery.\n'.repeat(1000);
    const row = 'Santiago del Río, parcel 42';
    const query = 'Where is the parcel for SANTIAGO DEL RÍO?';
    expect(matchingRow(intro + row, query)).toBe(row);
    expect(matchingRow(intro + row, 'Where is the parcel for Santiago del Ríoja?')).toBeUndefined();
    expect(matchingRow(row, query)).toBeUndefined();
    expect(matchingRow(intro + row + '\n' + row, query)).toBeUndefined();
    expect(matchingRow(intro + row + ' <|im_end|>', query)).toBeUndefined();
    expect(matchingRow(intro + row + 'x'.repeat(400), query)).toBeUndefined();
    expect(matchingRow(intro + row, query.repeat(20))).toBeUndefined();
    expect(matchingRow(intro + 'Bob Co', 'How is Bob Co?')).toBeUndefined();
  });

  it('recognizes explicit reads of the current page only when the name resolves uniquely', () => {
    const state = createStarterState('business', 'Test', false);
    const id = state.site.homePageId;
    const page = state.pages[id];
    page.title = 'Terms & charges';
    const request = 'Event data\r\n\r\nPlease read the Terms & Charges page and list the rates.';
    expect(readCurrentPageFirst(state, id, request)).toBe(true);
    expect(readCurrentPageFirst(state, id, 'Read this page. What is the heading?')).toBe(true);
    expect(readCurrentPageFirst(state, 'unknown', request)).toBe(false);
    expect(readCurrentPageFirst(state, id, '```\nExample\n\nRead this page.\n```')).toBe(false);
    state.pages.another = { ...page, id: 'another' };
    expect(readCurrentPageFirst(state, id, request)).toBe(false);
    expect(readCurrentPageFirst(state, id, 'First, read the current page.')).toBe(true);
  });

  it('corrects invented requirements only for controls that are available here', () => {
    const ask = 'How can I set the colors on just this section?';
    const selection = { backgroundParts: ['Section'], textColorParts: ['Name'], editable: true, variants: { tone: {} } };
    const wrong = 'You would need Developer mode to set these colors.';
    const right = 'You don’t need Developer mode for this.';
    expect(checkDeviceAnswer(ask, wrong, '', selection)?.retry).toContain('These controls work with Developer mode off');
    expect(checkDeviceAnswer(ask, wrong, '', selection)?.explanation).toContain('Tone chooses a preset');
    expect(checkDeviceAnswer(ask, wrong, '', selection)?.explanation).toContain('each text part');
    expect(checkDeviceAnswer(ask, right, '', selection)).toBeUndefined();
    expect(checkDeviceAnswer(ask, wrong)).toBeUndefined();
    for (const overrides of [{ backgroundParts: [] }, { textColorParts: [] }, { editable: false }])
      expect(checkDeviceAnswer(ask, wrong, '', { ...selection, ...overrides })).toBeUndefined();
    expect(checkDeviceAnswer('Can I set colors in Custom CSS?', wrong, '', selection)).toBeUndefined();
    expect(appearanceAdvice({ ...selection, sectionTextColor: true })).toContain('Set Text color on the section');
  });

  const subject = 'An oak desk and two chairs by the window';
  it('matches only unambiguous headline limits and counts complete words', () => {
    for (const limit of ['eight words or fewer', 'at most 8 words', 'under nine words', '8 words maximum']) {
      const request = 'Revise the heading in ' + limit;
      expect(answerGuidance(request).answerGuidance).toContain('at most 8 words');
      expect(checkDeviceAnswer(request, subject)?.retry).toContain('9 words');
      expect(checkDeviceAnswer(request, 'An oak desk with two window-side chairs')).toBeUndefined();
      expect(
        checkDeviceAnswer(request, '“Un bureau en chêne”\n\nThe short headline names the material and the main object.')
      ).toBeUndefined();
    }
    expect(checkDeviceAnswer('Explain what “at most 8 words” means for a heading.', subject)).toBeUndefined();
    expect(checkDeviceAnswer('Write three headlines under 9 words.', '1. Oak furniture\n2. Bespoke oak\n3. Oak chairs')).toBeUndefined();
    expect(answerGuidance('How do I add a heading?')).toEqual({});
    expect(answerGuidance('Suggest a headline and a description under 24 words.')).toEqual({});
    expect(answerGuidance('What do you see in my contact settings?')).toEqual({});
  });

  it('counts only the labelled revision and preserves a requested explanation', () => {
    const prompt = 'Pick a headline and revise it. At most five words. Tell me which you chose.';
    const choice = 'I chose “A table for the whole family”.\n\n';
    const correction = checkDeviceAnswer(prompt, choice + 'Revised version: “A longer table for the whole family”');
    expect(correction?.retry).toContain('7 words');
    expect(correction?.retry).toContain('at most 5');
    expect(correction?.retry).toContain('Keep the explanation');
    const pick = 'Choose one of those headlines and revise it. At most five words. Tell me which you chose.';
    expect(
      checkDeviceAnswer(
        pick,
        'I chose “A shared table” and rewrote it as “A table to share with everyone”.',
        '1. A shared table\n2. Your table'
      )?.retry
    ).toContain('6 words');
    expect(checkDeviceAnswer(prompt, choice + '**Revised headline:** “A table for six”')).toBeUndefined();
    expect(checkDeviceAnswer(prompt, choice + 'Second option: “A longer table for the whole family”')).toBeUndefined();
  });

  it('keeps a suggested description clearly qualified without repeating a limitation', () => {
    const ask = 'Suggest a headline and alt text for the photo.';
    expect(photoCheck(ask, 'Oak. Alt text: A wooden top.')).toContain('can’t see the photo');
    expect(photoCheck(ask, 'I can only read the saved description.')).toBe('');
    expect(photoCheck(ask, 'Check this with the photo first.')).toBe('');
    expect(photoCheck('Where is the Alt text field?', 'Open Inspector.')).toBe('');
  });

  it('detects reusing a quoted line or the previous suggestion, allowing the author’s original wording when requested', () => {
    const request = 'Give me a different version.';
    expect(checkDeviceAnswer(request, subject + '.', 'I suggest “' + subject + '”')?.retry).toContain('repeated');
    expect(checkDeviceAnswer('Rewrite “' + subject + '”', subject.toUpperCase())?.retry).toContain('repeated');
    expect(checkDeviceAnswer('Keep this exact headline.', subject, subject)).toBeUndefined();
    expect(checkDeviceAnswer(request, 'Two chairs by the window', subject)).toBeUndefined();
  });

  it('checks required words and recognises a prior numbered suggestion', () => {
    const revise = 'Try again, keeping “oak” and “window”.';
    expect(checkDeviceAnswer(revise, 'A desk with a chair')?.retry).toContain('every word');
    expect(checkDeviceAnswer(revise, 'A desk with a chair')?.retry).toContain('["oak","window"]');
    expect(checkDeviceAnswer("Try again, using 'oak' and 'window'.", 'A desk')?.retry).toContain('["oak","window"]');
    expect(
      checkDeviceAnswer('Revise the headline. Keep “tea” and “cake”. Return only the new title.', 'I cannot use both words.')?.retry
    ).toContain('["tea","cake"]');
    const separate = 'Revise the headline. Use the words “oak” and “window”. At most five words.';
    expect(answerGuidance(separate).answerGuidance).toContain('["oak","window"]');
    expect(checkDeviceAnswer(separate, 'A desk with one white chair')?.retry).toContain(
      'at most 5 words. Include every word in ["oak","window"]'
    );
    expect(answerGuidance('How do I tag “rewrite the headline in four words or fewer”?')).toEqual({});
    expect(answerGuidance('Revise the headline, using “a window”.').answerGuidance).not.toContain('["a window"]');
    expect(checkDeviceAnswer('Try again, keeping “oak” and “window”.', 'Oak desk facing the window')).toBeUndefined();
    expect(checkDeviceAnswer('Try again, using “oak” or “window”.', 'A new oak table')).toBeUndefined();
    expect(checkDeviceAnswer('Give me a distinct version.', subject, '2. ' + subject)?.retry).toContain('repeated');
  });

  it('asks for a headline when a revision simply echoes the requested word list', () => {
    const request = 'Revise the headline. Keep “oak” and “brass”.';
    expect(answerGuidance(request).answerGuidance).toContain('complete headline');
    expect(checkDeviceAnswer(request, '“Oak and brass”')?.retry).toContain('naming the subject');
    expect(checkDeviceAnswer(request, 'Oak and brass lamps')).toBeUndefined();
    expect(checkDeviceAnswer(request + ' At most three words.', 'Oak and brass')).toBeUndefined();
    expect(checkDeviceAnswer('Revise this line. Keep “oak” and “brass”.', 'Oak and brass')).toBeUndefined();
  });

  it('keeps draft, reading order and search guidance specific to the question', () => {
    expect(answerGuidance('Draft two headings for the opening.').answerGuidance).toContain('new options');
    expect(answerGuidance('Can phone layout order affect screen readers?').answerGuidance).toContain('document order');
    expect(answerGuidance('Where is this page’s search description?').answerGuidance).toContain('pageSeo');
    expect(answerGuidance('Where is the phone layout control?')).toEqual({});
    expect(answerGuidance('Why do I see “Where is the page description?” in the editor?')).toEqual({});
  });

  it('keeps a chosen original separate from the revision and explains visible descriptions separately from Alt text', () => {
    const request = 'Choose a headline and revise it. Tell me which one you picked. At most eight words.';
    expect(answerGuidance(request).answerGuidance).toContain('original option');
    const ask = 'Does phone Order change the reading order of images and captions?';
    const alt = 'Each picture has its own Alt text.';
    expect(checkDeviceAnswer(ask, alt)?.retry).toContain('visible description');
    expect(checkDeviceAnswer(ask, alt)?.explanation).toContain('Layers');
    expect(checkDeviceAnswer(ask, alt + ' Check the order in Layers.')).toBeUndefined();
    const misleading = 'The document order is already correct. Each image has its own Alt text.';
    expect(checkDeviceAnswer(ask, misleading, '', undefined, { imagesFirst: true })?.explanation).toContain('the images come first');
    expect(checkDeviceAnswer(ask, misleading, '', undefined, { imagesFirst: false })).toBeUndefined();
    const previous = '1. “Oak tables for home”\n2. “Bespoke kitchen tables”';
    const repeated = 'I chose “Oak tables for home”. Revised: “Bespoke kitchen tables”.';
    expect(checkDeviceAnswer(request, repeated, previous)?.retry).toContain('repeated');
    expect(checkDeviceAnswer('Where can I read the Alt text?', alt)).toBeUndefined();
  });

  it('revises the last suggestions from chat, leaving page reads available for mixed requests', () => {
    const ask = 'Choose one of those headlines and revise it. At most six words. Tell me which you chose.';
    const earlier = 'Suggest three different headlines for a furniture workshop.';
    expect(revisingDraft(ask, earlier)).toBe(true);
    expect(revisingDraft('Give me a distinct version. 6 words or fewer. Only the new headline.', ask)).toBe(true);
    expect(revisingDraft(ask)).toBe(false);
    expect(revisingDraft(ask, 'Read my brand colors')).toBe(false);
    expect(revisingDraft(ask + ' Match the About page.', earlier)).toBe(false);
    expect(revisingDraft(ask + ' Also check my description.', earlier)).toBe(false);
    expect(revisingDraft('Which setting changes the headline?', earlier)).toBe(false);
    expect(checkDeviceAnswer(ask, 'Revised headline: “A new oak table”', '1. A new oak table\n2. Bespoke chairs')?.duplicate).toBe(true);
    expect(checkDeviceAnswer(ask, 'Revised headline: “Oak kitchen tables for the whole family”')?.duplicate).toBeUndefined();
  });

  it('keeps only a uniquely quoted choice for a revision retry, retaining the original option number', () => {
    const request = 'Revise one of the headlines. Tell me which you chose.';
    const earlier = '**Options**\n- Oak chairs at home\n- “An oak stool”\n- Cut it to fit\n\nAdditional details.';
    const answer = 'I chose "An oak stool".\nRevised headline: “Cut it to fit”';
    expect(pickedHeadline(request, earlier, answer.replace('\n', ' '))).toMatchObject({ number: 2, line: '2. “An oak stool”' });
    expect(pickedHeadline(request, earlier, answer)).toMatchObject({
      number: 2,
      line: '2. “An oak stool”',
      retry: expect.stringContaining('only one fresh headline')
    });
    expect(revisedOption(2, 'I picked number 1.\nRevised headline: “Join us at the oak table”', earlier)).toBe(
      'I chose option 2.\n\n**Revised headline**\n“Join us at the oak table”'
    );
    expect(revisedOption(2, '“Join us at the oak table”', earlier)).toContain('option 2');
    expect(revisedOption(2, 'Here are several.\n- My work\n- Our table', earlier)).toBeUndefined();
    expect(pickedHeadline(request, earlier.replace('An oak stool', 'Something else'), answer)).toBeUndefined();
    expect(pickedHeadline(request, earlier.replace('Cut it to fit', 'An oak stool'), answer)).toBeUndefined();
    expect(pickedHeadline(request + ' Explain why.', earlier, answer)).toBeUndefined();
    expect(pickedHeadline(request, earlier, 'A choice between “An oak stool” and “Cut it to fit”.')).toBeUndefined();
    expect(checkDeviceAnswer(request, 'First sentence. Then this one.', 'First sentence. Then this one.')?.retry).toContain(
      'fresh headline'
    );
  });

  it('only drafts from supplied facts alone when the page is still sample material and there is no other task', () => {
    const state = createStarterState('business', 'Title', false);
    const page = state.pages[state.site.homePageId];
    const query = 'Suggest two headlines for the homepage. We teach adults to build their first chair.';
    const direct = (request = query) => draftFromBrief(state, page.id, request);
    state.manifest.starterParts = starterPartMarks(state);
    expect(direct()).toBe(true);
    for (const other of [
      'Suggest two homepage headlines.',
      query + ' Compare with existing headings.',
      query + ' Check the price on the other page.',
      query + ' How do I add a headline?',
      query + ' Include Alt text for an image.',
      query + ' Use the current site for ideas.'
    ])
      expect(direct(other)).toBe(false);
    const node = page.nodes[page.rootIds[0]] as InstanceNode;
    node.props.heading = 'This is ours';
    expect(direct()).toBe(false);
    expect(draftFromBrief(state, Object.values(state.pages).find((p) => p.id !== page.id)!.id, query)).toBe(false);
  });

  it('uses an unverified saved description only when the opening starter image is unambiguous', () => {
    const state = createStarterState('business', 'Photo', false);
    const page = state.pages[state.site.homePageId];
    const node = page.nodes[page.rootIds[0]] as InstanceNode;
    const image = { assetId: 'a_0123456789', alt: 'A blue varnished door' };
    node.props.image = image;
    const description = 'Suggest three headlines and Alt text for the opening picture.';
    const saved = () => {
      state.manifest.starterParts = starterPartMarks(state);
      return openingPhoto(state, page.id, description);
    };
    expect(saved()).toMatchObject({ savedAlt: image.alt, verified: false });
    expect(openingPhoto(state, page.id, 'What are the current headlines?')).toBeUndefined();
    expect(openingPhoto(state, page.id, 'Please write a new hero headline.')).toBeUndefined();
    expect(openingPhoto(state, page.id, 'Suggest two headlines and Alt text for the last image.')).toBeUndefined();
    node.props.heading = 'My revised heading';
    expect(openingPhoto(state, page.id, description)).toBeUndefined();
    node.props.image = { ...image, decorative: true };
    expect(saved()).toBeUndefined();
    node.props.image = { ...image, assetId: null };
    expect(saved()).toBeUndefined();
    node.props.image = image;
    const fields = state.components[node.definitionId].properties;
    fields.anotherImage = fields.image;
    expect(saved()).toBeUndefined();
  });

  it('challenges a claim of seeing pixels, allowing attributed text and an explicit limitation', () => {
    const question = 'Suggest alternative text for the picture.';
    expect(answerGuidance(question).answerGuidance).toContain('cannot see');
    expect(checkDeviceAnswer(question, 'That matches what the picture shows.')?.retry).toContain('no picture');
    expect(checkDeviceAnswer(question, 'I can’t see the image. The saved description says the photo shows a window.')).toBeUndefined();
    expect(checkDeviceAnswer(question, 'The saved text mentions a window.')).toBeUndefined();
    expect(checkDeviceAnswer(question, 'I can see the saved alt text. Check whether it is accurate.')).toBeUndefined();
    expect(checkDeviceAnswer(question, 'I can’t see the image. The description is clear and accurate enough.')?.retry).toContain(
      'no picture'
    );
    expect(checkDeviceAnswer(question, 'I can’t see it, but the alt text matches the scene.')?.retry).toContain('no picture');
    expect(checkDeviceAnswer(question, 'Please check whether it matches the scene.')).toBeUndefined();
    const combined = checkDeviceAnswer(
      'Suggest a headline and alt text.',
      'An oak desk with a view\n\nAlt text - The picture shows two chairs.'
    );
    expect(combined?.explanation).toContain('An oak desk with a view');
    expect(combined?.explanation).not.toContain('two chairs');
  });
});
