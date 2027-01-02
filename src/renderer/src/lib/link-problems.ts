/**
 * What is wrong with a link destination the author typed, in words for the field it was typed in, so the field
 * can say so and keep the text rather than the project refusing it afterwards.
 */
import type { LinkValue, ProjectState } from '@shared/types';
import { linkFromTarget, type RichIndexes, type RichPages, type RichRoutes } from '@shared/richtext';
import { normalizeLink } from '@engine/values';
import { paymentLinkProblem } from '@shared/payment-links';
import { richLinkTables } from './rich-link-entries';
import { typedHref, typedLink } from './richtext-commands';

const SECTION = /^[A-Za-z][\w-]*$/;
const NOWHERE = 'Use a page address such as /about/, a web address, an email address or a phone number.';

/**
 * A destination typed in the link field on the canvas (⌘K while editing rich text), as the text's link will be
 * read when the edit is saved: a page address, a web address, mailto:, tel: or #section. Null when it goes
 * somewhere the site can link to.
 */
export function inlineLinkProblem(href: string, pages: RichPages, indexes: RichIndexes = {}, routes: RichRoutes = {}): string | null {
  const t = href.trim();
  if (!t) return 'Type where the link goes.';
  // An entry's page or a term's archive, by its address, as the page reads its links back (#2278).
  const link = linkFromTarget(t, pages, false, undefined, indexes, routes);
  // A collection by its ID is one the site has an index for.
  if (link && (link.type !== 'collection' || Object.hasOwn(indexes, link.target))) return null;
  if (link) return 'That collection has no index on the website to link to. Link to one of the site’s pages instead.';
  if (/^https?:/i.test(t)) return 'That web address is not complete. Use a full address, such as https://example.com.';
  if (/^mailto:/i.test(t)) return 'That is not a complete email address, such as hello@example.com.';
  if (/^tel:/i.test(t)) return 'A phone number has at least 3 digits and uses only digits, spaces and + ( ) . -';
  const hash = t.indexOf('#');
  if (hash >= 0 && !SECTION.test(t.slice(hash + 1))) return 'A section name starts with a letter and uses only letters, numbers, - and _.';
  const path = hash < 0 ? t : t.slice(0, hash);
  if (path.startsWith('/') && !path.startsWith('//'))
    return `No page has the address ${path.length > 60 ? `${path.slice(0, 59)}…` : path}. Check the spelling, or link to one of the site’s pages.`;
  return NOWHERE;
}

/** The longest destination the canvas link field takes, its scheme included, and so the longest typed here. */
const MAX_TYPED = 2000;
const tooLong = (text: string) => typedHref(text).length > MAX_TYPED;

/**
 * A destination typed in the Inspector's link control, read as the canvas link field reads it, so the same text makes
 * the same link in both: a page (with its section), a collection's index, an entry, an archive or a file by its address,
 * #section, a web address, an email address or a phone number, the last three with or without their scheme. Otherwise
 * what is wrong with it.
 */
export function typedDestination(text: string, state: ProjectState): { link: LinkValue } | { problem: string } {
  const t = text.trim();
  if (tooLong(t)) return { problem: 'This address is longer than 2,000 characters. Shorten it to use this link.' };
  const { indexes, routes } = richLinkTables(state);
  const link = typedLink(t, state.pages, false, undefined, indexes, routes);
  // A page's ID or `entry:` and the like are how links are written down, never what an author types as an address.
  if (link && (link.type === 'url' || link.type === 'email' || link.type === 'tel' || /^[/#]/.test(t)) && storable(link, state))
    return { link };
  return { problem: (link ? null : inlineLinkProblem(t, state.pages, indexes, routes)) ?? NOWHERE };
}

/** Whether the project can store a link as it is. */
function storable(link: LinkValue, state: ProjectState): boolean {
  try {
    normalizeLink(link, state, 'Link');
    return true;
  } catch {
    return false;
  }
}

/**
 * The link text typed in one kind of link's own field makes, or what is wrong with it. The web address field takes
 * whatever the canvas link field does; the email and phone fields take their own kind alone, with or without its scheme
 * (and the shortest numbers, which on the canvas need theirs).
 */
export function fieldDestination(
  type: 'url' | 'email' | 'tel' | 'storefront',
  text: string,
  state: ProjectState
): { link: LinkValue } | { problem: string } {
  const t = text.trim();
  const own: LinkValue = { type, target: t };
  if (type === 'storefront')
    return storable(own, state)
      ? { link: own }
      : { problem: 'Use shop, search, cart, products/handle or collections/handle, with the handle as Shopify shows it.' };
  const read = typedDestination(t, state);
  if ('link' in read && (type === 'url' || read.link.type === type)) return read;
  // Read as another kind of address, it is not this one's, whatever its characters would pass for.
  const other = 'link' in read;
  if (type === 'email')
    return !other && !/^mailto:/i.test(t) && storable(own, state)
      ? { link: own }
      : { problem: 'Use a complete email address, such as hello@example.com.' };
  if (type === 'tel' && !other && storable(own, state)) return { link: own };
  if (type === 'tel')
    return { problem: 'A phone number uses only digits, spaces and + ( ) . -, from 3 to 30 characters with at least 3 digits.' };
  return 'problem' in read && (/^[/#]/.test(t) || tooLong(t)) ? read : { problem: 'Use a full web address, such as https://example.com.' };
}

/**
 * What is wrong with a destination typed in the Inspector for a web address, email, phone, storefront or payment link.
 * Null when the project can store it; an empty field is not a problem (it changes nothing).
 */
export function linkFieldProblem(type: LinkValue['type'], target: string, state: ProjectState): string | null {
  const t = target.trim();
  // A hosted checkout says what kind of address it needs (#5508).
  if (t && type === 'payment') return paymentLinkProblem(t);
  if (!t || (type !== 'url' && type !== 'email' && type !== 'tel' && type !== 'storefront')) return null;
  const read = fieldDestination(type, t, state);
  return 'problem' in read ? read.problem : null;
}
