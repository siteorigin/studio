<script>
	/**
	 * A product's pictures, inside Product details: the one of the variant chosen, until the visitor picks another from the
	 * thumbnails, by their arrow keys or by swiping across it. Choosing another variant shows its own picture again. The
	 * picture opens full size (ShopViewer.svelte), and the one looked at last there stays picked.
	 */
	import ShopViewer from './ShopViewer.svelte';
	import { picture, productAround } from './shop.svelte.js';
	import { fill, visitorText } from './visitor-text.js';
	let { showThumbnails = true, beside = false, rootClass = '', imageClass = '', thumbnailsClass = '', thumbnailClass = '' } = $props();
	const text = visitorText();
	const shop = productAround();
	const product = $derived(shop?.product);
	const images = $derived.by(() => {
		if (!product) return [];
		const own = product.images.nodes;
		// In the product's own order, with a variant's picture that is not among them first, and each of them once.
		const extra = [shop.variant?.image, product.featuredImage].filter((i) => i && !own.some((o) => o.url === i.url));
		return [...extra, ...own].filter((i, n, all) => picture(i) && all.findIndex((x) => x.url === i.url) === n);
	});
	const variantImage = $derived(shop?.variant?.image?.url ?? '');
	// Their IDs alone, so the same product read again keeps the visitor's place.
	const variantId = $derived(shop?.variant?.id);
	const productId = $derived(product?.id);
	/** The picture picked, until another variant is chosen. */
	let picked = $state.raw('');
	$effect(() => {
		void variantId;
		picked = '';
	});
	const shown = $derived(images.find((i) => i.url === picked) ?? images.find((i) => i.url === variantImage) ?? images[0]);
	const index = $derived(images.indexOf(shown));
	const strip = $derived(showThumbnails && images.length > 1);
	/** Whether the thumbnails run down beside the picture, as the styles below have them. */
	let vertical = $state(false);
	$effect(() => {
		if (!beside) return;
		const wide = matchMedia('(min-width: 768px)');
		const turn = () => (vertical = wide.matches);
		turn();
		wide.addEventListener('change', turn);
		return () => {
			wide.removeEventListener('change', turn);
			vertical = false;
		};
	});

	let opener = $state();
	let thumbnails = $state();
	/** Whether the viewer is open: for this product only. */
	let open = $state(false);
	$effect(() => {
		void productId;
		open = false;
	});
	/** What a swipe came to, for a screen reader: the thumbnails and the viewer say it themselves. */
	let said = $state('');

	function go(step) {
		picked = images[(index + step + images.length) % images.length].url;
	}
	const rtl = (el) => getComputedStyle(el).direction === 'rtl';

	/** Brings the picked thumbnail into view, by scrolling its strip alone, never the page. */
	function reveal() {
		const picture = thumbnails?.children[index]?.getBoundingClientRect();
		if (!picture) return;
		const box = thumbnails.getBoundingClientRect();
		const past = (start, end, from, to) => (start < from ? start - from : Math.max(0, end - to));
		// Room for its outline and focus ring, which the strip's padding holds.
		thumbnails.scrollBy({
			left: past(picture.left - 6, picture.right + 6, box.left, box.right),
			top: past(picture.top - 6, picture.bottom + 6, box.top, box.bottom),
			behavior: 'instant'
		});
	}
	$effect(reveal);
	// And once the strip is another size, or turned: at another screen width, or as it first shows.
	$effect(() => {
		if (!thumbnails) return;
		const sized = new ResizeObserver(() => reveal());
		sized.observe(thumbnails);
		return () => sized.disconnect();
	});

	/** The arrow keys, Home and End along the thumbnails, which are one stop of the Tab key. */
	function keydown(event) {
		if (event.altKey || event.ctrlKey || event.metaKey || event.shiftKey) return;
		const back = rtl(thumbnails) ? 'ArrowRight' : 'ArrowLeft';
		const forward = back === 'ArrowLeft' ? 'ArrowRight' : 'ArrowLeft';
		const last = images.length - 1;
		const to = { Home: 0, End: last, [back]: index - 1, [forward]: index + 1, ...(vertical ? { ArrowUp: index - 1, ArrowDown: index + 1 } : {}) }[event.key];
		if (to === undefined) return;
		event.preventDefault();
		event.stopPropagation();
		const next = (to + images.length) % images.length;
		picked = images[next].url;
		thumbnails.children[next].querySelector('button').focus({ preventScroll: true });
	}

	// A finger or pen drawn across the picture shows the next one; up or down, it scrolls the page (touch-action below).
	let start = null;
	let swiped = false;
	function pointerdown(event) {
		swiped = false;
		// A second finger is a pinch of the page, and a press something else has taken (the editor's Edit) is no swipe.
		start = !event.defaultPrevented && event.isPrimary && event.pointerType !== 'mouse' && images.length > 1 ? { id: event.pointerId, x: event.clientX, y: event.clientY } : null;
	}
	function pointerup(event) {
		const from = start;
		start = null;
		if (from?.id !== event.pointerId) return;
		const x = event.clientX - from.x;
		if (Math.abs(x) < 40 || Math.abs(x) < Math.abs(event.clientY - from.y) * 1.5) return;
		swiped = true;
		go(x < 0 === rtl(opener) ? -1 : 1);
		said = [shown.altText, fill(text().imageCount, { index: index + 1, count: images.length })].filter(Boolean).join(', ');
	}
	function enlarge(event) {
		// The end of a swipe is not a press; one from the keyboard always is.
		if (swiped && event.detail) return;
		open = true;
	}
	function closed() {
		open = false;
		// The page stays where it was.
		if (opener?.isConnected && document.hasFocus()) opener.focus({ preventScroll: true });
	}
</script>

{#if product}
	<div class={['shop-gallery', beside && strip && 'shop-gallery--beside', rootClass]}>
		<div class="shop-gallery__frame">
			{#if shown}
				<button
					type="button"
					bind:this={opener}
					class="shop-gallery__open"
					aria-haspopup="dialog"
					onclick={enlarge}
					onpointerdown={pointerdown}
					onpointerup={pointerup}
					onpointercancel={() => (start = null)}
				>
					<img class={['shop-gallery__image', imageClass]} {...picture(shown, '(min-width: 768px) 50vw, 100vw')} alt={shown.altText || product.title} draggable="false" />
					<span class="so-visually-hidden">{text().imageOpen}</span>
					<span class="shop-gallery__zoom" aria-hidden="true"><svg viewBox="0 0 24 24"><path d="M21 21l-4.3-4.3M11 8v6M8 11h6M19 11a8 8 0 1 1-16 0 8 8 0 0 1 16 0z" /></svg></span>
				</button>
				{#if images.length > 1}<p class="so-visually-hidden" role="status">{said}</p>{/if}
			{:else}<div class={['shop-gallery__image', imageClass]}></div>{/if}
		</div>
		{#if strip}
			<!-- svelte-ignore a11y_no_noninteractive_element_to_interactive_role, a11y_interactive_supports_focus -->
			<ul
				bind:this={thumbnails}
				class={['shop-gallery__thumbnails', thumbnailsClass]}
				role="toolbar"
				aria-label={product.title}
				aria-orientation={vertical ? 'vertical' : 'horizontal'}
				onkeydown={keydown}
			>
				{#each images as image, i (image.url)}
					<li role="none">
						<button
							type="button"
							class={['shop-gallery__thumbnail', thumbnailClass]}
							aria-label={[fill(text().shopImage, { index: i + 1, count: images.length }), image.altText].filter(Boolean).join(', ')}
							aria-pressed={image.url === shown?.url}
							tabindex={image.url === shown?.url ? 0 : -1}
							onclick={() => (picked = image.url)}
						>
							<img {...picture(image, '96px')} alt="" loading="lazy" draggable="false" />
						</button>
					</li>
				{/each}
			</ul>
		{/if}
		{#if open && shown}
			<ShopViewer image={shown} {index} count={images.length} title={product.title} {go} shows={() => !!opener?.getClientRects().length} {closed} />
		{/if}
	</div>
{/if}

<style>
	.shop-gallery {
		display: flex;
		flex-direction: column;
		gap: var(--so-space-sm, 0.75rem);
		min-width: 0;
	}
	.shop-gallery__frame {
		min-width: 0;
	}
	.shop-gallery__open {
		position: relative;
		display: block;
		width: 100%;
		margin: 0;
		padding: 0;
		border: 0;
		border-radius: var(--so-radius-lg, 0);
		background: none;
		color: inherit;
		font: inherit;
		text-align: inherit;
		cursor: zoom-in;
		/* A finger moving up or down scrolls the page and two zoom it; one moving across is a swipe. */
		touch-action: pan-y pinch-zoom;
		-webkit-user-select: none;
		user-select: none;
	}
	.shop-gallery__open:where(:focus-visible) {
		outline: 3px solid var(--so-color-focus, currentColor);
		outline-offset: 3px;
	}
	.shop-gallery__zoom {
		position: absolute;
		inset-block-end: 0.75rem;
		inset-inline-end: 0.75rem;
		display: grid;
		place-items: center;
		width: 44px;
		height: 44px;
		border-radius: 50%;
		background: #fff;
		color: #1a1a1a;
		box-shadow: 0 1px 4px rgb(0 0 0 / 0.3);
		pointer-events: none;
	}
	.shop-gallery__zoom svg {
		width: 22px;
		height: 22px;
		fill: none;
		stroke: currentColor;
		stroke-width: 2;
		stroke-linecap: round;
	}
	.shop-gallery__image {
		display: block;
		width: 100%;
		height: auto;
		aspect-ratio: var(--so-shop-gallery-ratio, 1);
		object-fit: cover;
		border-radius: var(--so-radius-lg, 0);
		background: var(--so-color-surface-alt, color-mix(in srgb, currentColor 6%, transparent));
	}
	/* One row, its thumbnails a little smaller where that fits them all, and scrolled where it does not. The padding, taken
	   back by the margin, is room for the outlines, which the scrolling box would cut off. */
	.shop-gallery__thumbnails {
		display: flex;
		gap: var(--so-space-xs, 0.5rem);
		min-width: 0;
		margin: -6px;
		padding: 6px;
		overflow: auto;
		overscroll-behavior-inline: contain;
		scrollbar-width: thin;
		list-style: none;
	}
	.shop-gallery__thumbnails > li {
		flex: 0 1 auto;
		min-width: 48px;
	}
	.shop-gallery__thumbnail {
		display: block;
		width: 72px;
		max-width: 100%;
		aspect-ratio: 1;
		padding: 0;
		overflow: hidden;
		border: 1px solid color-mix(in srgb, currentColor 20%, transparent);
		border-radius: var(--so-radius-sm, 0);
		background: none;
		color: inherit;
		cursor: pointer;
	}
	.shop-gallery__thumbnail:where([aria-pressed='true']) {
		outline: 2px solid currentColor;
		outline-offset: 1px;
	}
	.shop-gallery__thumbnail:where(:focus-visible) {
		outline: 3px solid var(--so-color-focus, currentColor);
		outline-offset: 3px;
	}
	:where(.shop-gallery__thumbnail) img {
		display: block;
		width: 100%;
		height: 100%;
		object-fit: cover;
	}
	@media (min-width: 768px) {
		.shop-gallery--beside {
			display: grid;
			grid-template-columns: auto minmax(0, 1fr);
			align-items: start;
		}
		:where(.shop-gallery--beside) .shop-gallery__frame {
			grid-area: 1 / 2;
		}
		/* As tall as the picture, whose height alone sets the row's: more thumbnails than fit are scrolled to. */
		:where(.shop-gallery--beside) .shop-gallery__thumbnails {
			grid-area: 1 / 1;
			flex-direction: column;
			box-sizing: border-box;
			height: 0;
			min-height: calc(100% + 12px);
		}
		:where(.shop-gallery--beside) .shop-gallery__thumbnails > li {
			flex: none;
		}
	}
	/* Without JavaScript nothing opens. */
	@media (scripting: none) {
		.shop-gallery__open {
			cursor: auto;
		}
		.shop-gallery__zoom {
			display: none;
		}
	}
</style>
