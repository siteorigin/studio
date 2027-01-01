import { describe, expect, it } from 'vitest';
import type { EditOperation } from '@shared/ops';
import type { InstanceNode, LinkValue, ProjectState } from '@shared/types';
import { createStarterState } from '@catalogue/starters';
import { applyOperations } from '@pipeline/apply';
import { normalizeLink, normalizeRichText } from '@engine/values';
import { linkFromTarget } from '@shared/richtext';
import { resolveLink } from '@generator/index';
import { fieldDestination, typedDestination } from '../../src/renderer/src/lib/link-problems';
import { richLinkTables } from '../../src/renderer/src/lib/rich-link-entries';
import { typedLink } from '../../src/renderer/src/lib/richtext-commands';

const fresh = () => createStarterState('business', 'Test Studio', false);
const aboutOf = (s: ProjectState) => Object.values(s.pages).find((p) => p.title === 'About')!;
const headerOf = (s: ProjectState) => s.site.shell.header.nodes[s.site.shell.header.rootIds[0]] as InstanceNode;

describe('page links written as text', () => {
  it('takes a page route or page ID with a section anchor, as rich text links do', () => {
    const s = fresh();
    const about = aboutOf(s);
    const team = { type: 'page', target: about.id, anchor: 'team' };
    expect(about.route).toBe('/about/');
    for (const v of ['/about/#team', '/about#team', 'about#team', `${about.id}#team`]) {
      expect(normalizeLink(v, s, 'Link'), v).toEqual(team);
      // Rich text takes a route only with its leading slash.
      expect(linkFromTarget(v, s.pages), v).toEqual(v === 'about#team' ? null : team);
    }
    // Any valid id is a section, on any page.
    const contact = Object.values(s.pages).find((p) => p.route === '/contact/')!;
    expect(normalizeLink('/contact/#Team_2-next', s, 'Link')).toEqual({ type: 'page', target: contact.id, anchor: 'Team_2-next' });
    // Without an anchor, as before.
    expect(normalizeLink('/about/', s, 'Link')).toEqual({ type: 'page', target: about.id });
    expect(normalizeLink('about', s, 'Link')).toEqual({ type: 'page', target: about.id });
    expect(normalizeLink(about.id, s, 'Link')).toEqual({ type: 'page', target: about.id });
    // The home page's route takes an anchor too.
    expect(normalizeLink('/#contact', s, 'Link')).toEqual({ type: 'page', target: s.site.homePageId, anchor: 'contact' });
    // A web address keeps its own fragment, and a section on this page stays one.
    expect(normalizeLink('https://example.com/about/#team', s, 'Link')).toEqual({ type: 'url', target: 'https://example.com/about/#team' });
    expect(normalizeLink('#team', s, 'Link')).toEqual({ type: 'anchor', target: 'team' });
  });

  it('reads internal addresses in page and url link objects as the shorthand does', () => {
    const s = fresh();
    const about = aboutOf(s);
    const team = { type: 'page', target: about.id, anchor: 'team' };
    for (const o of [
      { type: 'page', target: `${about.id}#team` },
      { type: 'page', target: '/about/#team' },
      { type: 'url', target: '/about/#team' }
    ]) {
      expect(normalizeLink(o, s, 'Link'), JSON.stringify(o)).toEqual(team);
    }
    expect(normalizeLink({ type: 'page', target: '/about/' }, s, 'Link')).toEqual({ type: 'page', target: about.id });
    expect(normalizeLink({ type: 'url', target: '/#classes' }, s, 'Link')).toEqual({
      type: 'page',
      target: s.site.homePageId,
      anchor: 'classes'
    });
    expect(normalizeLink({ type: 'url', target: '#classes' }, s, 'Link')).toEqual({ type: 'anchor', target: 'classes' });
    expect(normalizeLink({ type: 'page', target: '/about/#team', newTab: true }, s, 'Link')).toEqual({ ...team, newTab: true });
    expect(() => normalizeLink({ type: 'page', target: `${about.id}#9x` }, s, 'Link')).toThrow('is not a valid anchor');
    expect(normalizeLink({ type: 'page', target: '/about/', anchor: 'team' }, s, 'Link')).toEqual(team);
    expect(() => normalizeLink({ type: 'page', target: '/about/', anchor: '9x' }, s, 'Link')).toThrow('is not a valid anchor');
    expect(() => normalizeLink({ type: 'page', target: 'https://example.com/#x' }, s, 'Link')).toThrow('does not exist');
    expect(() => normalizeLink({ type: 'url', target: '//evil.com' }, s, 'Link')).toThrow('full http(s) URLs');
  });

  it('refuses an anchor that is empty or not a valid id, and a page that does not exist', () => {
    const s = fresh();
    expect(aboutOf(s).route).toBe('/about/');
    for (const [v, anchor] of [
      ['/about/#', ''],
      ['/about/##team', '#team'],
      ['/about/#9team', '9team'],
      ['/about/#te am', 'te am']
    ]) {
      expect(() => normalizeLink(v, s, 'Link'), v).toThrow(`Link: "${anchor}" is not a valid anchor.`);
      expect(linkFromTarget(v, s.pages), v).toBeNull();
    }
    expect(() => normalizeLink('/missing/#team', s, 'Link')).toThrow(
      'Link: "/missing/#team" is not a page ID, route (with an optional #anchor)'
    );
    expect(linkFromTarget('/missing/#team', s.pages)).toBeNull();
  });

  it('stores an anchored route sent to a link property as the page and its section', () => {
    const s = fresh();
    const about = aboutOf(s);
    const header = headerOf(s);
    const r = applyOperations(s, [
      { type: 'instance.setProp', owner: { kind: 'shell', id: 'header' }, nodeId: header.id, prop: 'ctaLink', value: '/about/#team' }
    ]);
    expect(headerOf(r.state).props.ctaLink).toEqual({ type: 'page', target: about.id, anchor: 'team' });
  });
});

describe('an address typed in the Inspector’s link control (#7083)', () => {
  const site = () =>
    applyOperations(fresh(), [
      { type: 'collection.create', collectionId: 'news', name: 'News', route: '/news/' },
      { type: 'entry.create', collectionId: 'news', entryId: 'en_first', title: 'First', draft: false, values: {} }
    ] as EditOperation[]).state;

  it('makes the link the canvas link field makes', () => {
    const s = site();
    const about = aboutOf(s);
    const { indexes, routes } = richLinkTables(s);
    const made: Array<[string, LinkValue]> = [
      ['example.com', { type: 'url', target: 'https://example.com' }],
      [' example.com/shop?x=1 ', { type: 'url', target: 'https://example.com/shop?x=1' }],
      ['https://example.com', { type: 'url', target: 'https://example.com' }],
      ['hello@example.com', { type: 'email', target: 'hello@example.com' }],
      ['mailto:hello@example.com', { type: 'email', target: 'hello@example.com' }],
      ['+1 555 0100', { type: 'tel', target: '+1 555 0100' }],
      ['192.168.1.1', { type: 'url', target: 'https://192.168.1.1' }],
      ['#team', { type: 'anchor', target: 'team' }],
      ['/about/', { type: 'page', target: about.id }],
      ['/about/?plan=pro#team', { type: 'page', target: about.id, anchor: 'team', query: '?plan=pro' }],
      ['/news/', { type: 'collection', target: 'news' }],
      ['/news/first/', { type: 'entry', target: 'en_first' }]
    ];
    for (const [text, link] of made) {
      expect(typedDestination(text, s), text).toEqual({ link });
      expect(fieldDestination('url', text, s), text).toEqual({ link });
      expect(typedLink(text, s.pages, false, undefined, indexes, routes), text).toEqual(link);
    }
  });

  it('refuses what the canvas refuses, and how links are written down', () => {
    const s = site();
    const refused: Array<[string, RegExp]> = [
      ['about', /Use a page address such as/],
      ['/missing/', /No page has the address \/missing\//],
      ['/about/#2025', /section name starts with a letter/],
      ['javascript:alert(1)', /Use a page address/],
      [`https://example.com/${'a'.repeat(2000)}`, /longer than 2,000/],
      [aboutOf(s).id, /Use a page address/],
      ['entry:en_first', /Use a page address/]
    ];
    for (const [text, problem] of refused) expect(typedDestination(text, s), text).toEqual({ problem: expect.stringMatching(problem) });
  });

  it('takes its own kind alone in the email and phone fields, short numbers too', () => {
    const s = site();
    expect(fieldDestination('email', 'mailto:hello@example.com', s)).toEqual({ link: { type: 'email', target: 'hello@example.com' } });
    expect(fieldDestination('email', 'example.com', s)).toEqual({ problem: expect.stringMatching(/complete email address/) });
    expect(fieldDestination('tel', '123', s)).toEqual({ link: { type: 'tel', target: '123' } });
    expect(fieldDestination('tel', 'tel:+1 555 0100', s)).toEqual({ link: { type: 'tel', target: '+1 555 0100' } });
    expect(fieldDestination('tel', 'hello@example.com', s)).toEqual({ problem: expect.stringMatching(/phone number/) });
    // Read as a web address everywhere else, so refused here rather than dialled or written to.
    expect(fieldDestination('tel', '192.168.1.1', s)).toEqual({ problem: expect.stringMatching(/phone number/) });
    expect(fieldDestination('email', 'https://user@example.com', s)).toEqual({ problem: expect.stringMatching(/complete email address/) });
  });

  it('counts the scheme it adds towards the longest address, as the canvas does', () => {
    const s = site();
    const at = (length: number) => `example.com/${'a'.repeat(length - 'https://example.com/'.length)}`;
    expect(typedDestination(at(2000), s)).toEqual({ link: { type: 'url', target: `https://${at(2000)}` } });
    for (const read of [typedDestination(at(2001), s), fieldDestination('url', at(2001), s)])
      expect(read).toEqual({ problem: expect.stringMatching(/longer than 2,000/) });
  });
});

describe('telephone links', () => {
  it('refuses a number with fewer than three digits, which would dial nothing', () => {
    const s = fresh();
    for (const target of ['---', '( )', '...', '+1', '1 2', '(1)-2', '123x', '1'.repeat(31)]) {
      expect(() => normalizeLink({ type: 'tel', target }, s, 'Link'), target).toThrow(/is not a valid telephone number/);
      expect(() => normalizeLink(`tel:${target}`, s, 'Link'), target).toThrow(/is not a valid telephone number/);
      expect(linkFromTarget(`tel:${target}`, s.pages), target).toBeNull();
    }
  });

  it('leaves a number saved before the rule unlinked, and still lets the item around it be edited', () => {
    const s = fresh();
    const header = headerOf(s);
    header.props.links = [{ id: 'i_call', label: 'Call', link: { type: 'tel', target: '---' } }];
    // It goes nowhere on the site, where it used to be an empty tel: link.
    expect(resolveLink({ type: 'tel', target: '---' }, { state: s })).toBeNull();
    expect(resolveLink({ type: 'tel', target: '(1)-2' }, { state: s })).toBeNull();
    // A country code and its trunk zero alone dial nothing either (#905).
    for (const target of ['+27 (0)', '+358 (0)', '+358 (0) '])
      expect(resolveLink({ type: 'tel', target }, { state: s }), target).toBeNull();
    const at = { owner: { kind: 'shell' as const, id: 'header' }, nodeId: header.id, prop: 'links', itemId: 'i_call' };
    const r = applyOperations(s, [{ type: 'instance.setProp', ...at, field: 'label', value: 'Call us' }]);
    expect(headerOf(r.state).props.links).toMatchObject([{ id: 'i_call', label: 'Call us', link: { type: 'tel', target: '---' } }]);
    // A number typed now must dial.
    expect(() =>
      applyOperations(r.state, [{ type: 'instance.setProp', ...at, field: 'link', value: { type: 'tel', target: '( )' } }])
    ).toThrow(/is not a valid telephone number/);
  });

  it('keeps numbers that dial', () => {
    const s = fresh();
    const dials: Array<[string, string]> = [
      ['123', 'tel:123'],
      ['+1 (2) 3', 'tel:+123'],
      ['+1 (555) 010', 'tel:+1555010'],
      ['555-0100', 'tel:5550100'],
      ['+44 20 7946 0958', 'tel:+442079460958'],
      // A bracketed trunk zero is left out of an international number, except where numbers keep it (#905).
      ['+27 (0)21 555-0100', 'tel:+27215550100'],
      ['+44 (0) 20 7946 0958', 'tel:+442079460958'],
      ['+39 (0)6 3691 2666', 'tel:+390636912666'],
      ['(0)21 555-0100', 'tel:0215550100'],
      // Only straight after the country code: a "(0)" later in the number is one of its digits.
      ['+1 202 555 (0)142', 'tel:+12025550142'],
      ['1'.repeat(30), `tel:${'1'.repeat(30)}`]
    ];
    for (const [target, href] of dials) {
      expect(normalizeLink({ type: 'tel', target }, s, 'Link')).toEqual({ type: 'tel', target });
      expect(linkFromTarget(`tel:${target}`, s.pages)).toEqual({ type: 'tel', target });
      expect(resolveLink({ type: 'tel', target }, { state: s })).toEqual({ href });
    }
  });

  it('refuses a number in text that dials nothing, never keeping it as its markup', () => {
    const s = fresh();
    // As the Inspector sends text holding a number saved before the rule: it says what is wrong instead.
    expect(() => normalizeRichText('Call [the desk](tel:---) today.', s, 'Text')).toThrow('Text: "---" is not a valid telephone number.');
    expect(normalizeRichText('Call [the desk](tel:555-0100) today.', s, 'Text')).toEqual([
      { type: 'p', spans: [{ text: 'Call ' }, { text: 'the desk', link: { type: 'tel', target: '555-0100' } }, { text: ' today.' }] }
    ]);
  });
});
