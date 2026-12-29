import { CODE_TEXT_NOTE } from '@shared/ops';

/**
 * What new source must be to compile (the checks compile in runes mode), said before the first draft so it is not
 * learned from a refused one (#1113). In the instructions, since a grammar-constrained model reads no schema descriptions.
 */
export const CODE_SOURCE_BASICS = `Writing a code component's source (component.createCode): it compiles in Svelte 5 runes mode. Take props with let { title = 'Hello' } = $props(); export let, $$props, $$restProps and $: statements are rejected. Keep state that changes in $state(), computed values in $derived() and side effects in $effect(). Handle events with attributes such as onclick={...}, not on:click.`;

/** Shared by the in-app source writer and an external agent asking how to create a code component. */
export const CODE_CANVAS = `Render elements in the Svelte template. For downloads use <a href={url} download={filename}>Save</a>. Use browser-only objects like localStorage in onMount or $effect after server rendering. ${CODE_TEXT_NOTE} For lists, key the loop by item.id and mark the text itself, e.g. <span data-so-text={so_text?.('items.title', item.id)}>{item.title}</span>. Give each row its own article, li or tr so the editor can capture its controls too. Take class: className = '' in $props() and apply className to the outer element. Import SoImage from '../runtime/Image.svelte' for <SoImage image={photo} /> and SoLink from '../runtime/Link.svelte' for <SoLink link={destination} appearance="plain">{label}</SoLink>. Pass the image and link props through directly. For a cover, take so_eager = false from $props() and set eager={so_eager} on the first photo only. Give each photo a sizes value that matches its layout.`;

/** CODE_MOTION in brief, for a small site run widened for a component. */
export const CODE_MOTION_SHORT = `Motion in code: use the helpers from '../runtime/motion.js' (use:reveal with effect, from and delay 1 to 3, or stagger: true for a short list; use:revealWords; use:scrollProgress; use:marquee), never an observer of your own, content hidden until a script shows it, or a transition or animation with no prefers-reduced-motion path. Say that the motion's timing was not checked.`;
