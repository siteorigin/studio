<script>
	/**
	 * A product's picture full size, over the page, opened from its gallery (ShopGallery.svelte). It starts whole, and is
	 * enlarged with its button, a click or tap on the detail, a pinch, or the + key; dragging it, scrolling, or the arrow
	 * keys (Up and Down, and Left and Right with Shift) then move it. Previous and Next, Left and Right, and a swipe across
	 * the whole picture go to the product's other pictures. A larger file is read only as the picture is enlarged.
	 */
	import { untrack } from 'svelte';
	import { picture } from './shop.svelte.js';
	import { fill, visitorText } from './visitor-text.js';
	/** `go(step)` shows another picture, `shows()` is whether the gallery is on screen, and `closed()` hears the viewer close. */
	let { image, index, count, title, go, shows, closed } = $props();
	const text = visitorText();

	let dialog = $state();
	let stage = $state();
	let close = $state();
	let width = $state(0);
	let height = $state(0);
	/** The size of a picture Shopify gives none for, once it is read. */
	let read = $state.raw(null);
	/** The picture whose larger copies would not load: the last copy that did, or a small one, shows in their place. */
	let failed = $state.raw('');
	let loaded = $state.raw('');

	/** The picture whole, never larger than it is: its size on screen before it is enlarged. */
	const whole = $derived.by(() => {
		const w = image.width || read?.width || width || 1;
		const h = image.height || read?.height || height || 1;
		const by = Math.min(width / w, height / h, image.width ? 1 : Infinity);
		return { width: w * by, height: h * by };
	});
	/** As far as it enlarges: to its own pixels, within reason. */
	const most = $derived(Math.min(8, Math.max(3, image.width && whole.width ? image.width / whole.width : 4)));
	let scale = $state(1);
	let x = $state(0);
	let y = $state(0);
	/** How large a copy to read, in steps, so a pinch does not read one after another. */
	let detail = $state(1);
	/** Whether it is following a finger or the wheel, with nothing to ease. */
	let following = $state(false);

	const within = (value, limit) => Math.min(limit, Math.max(-limit, value));
	/** Shows it at a scale and place, its edges never pulled inside the screen's. */
	function place(to, left, top) {
		scale = to;
		x = within(left, Math.max(0, (whole.width * to - width) / 2));
		y = within(top, Math.max(0, (whole.height * to - height) / 2));
		detail = Math.max(detail, 2 ** Math.ceil(Math.log2(to)));
	}
	/** Enlarges it about a point, measured from the middle of the screen, which stays where it is. */
	function zoom(to, at = { x: 0, y: 0 }) {
		const next = Math.min(most, Math.max(1, to));
		place(next, at.x - ((at.x - x) * next) / scale, at.y - ((at.y - y) * next) / scale);
	}
	function press(to, at) {
		following = false;
		zoom(to, at);
	}

	/** Each finger, pen or button down on the picture, by its ID, and where it is. */
	const pointers = new Map();
	// Another picture starts whole.
	$effect.pre(() => {
		void image.url;
		scale = 1;
		x = 0;
		y = 0;
		detail = 1;
		read = null;
		loaded = '';
		following = false;
		// A press begun on the last one does nothing to this one.
		if (pointers.size) moved = true;
		pointers.clear();
	});
	// The screen turned or resized, or the picture's own size read: what is shown stays within it.
	$effect(() => {
		void [width, height, whole.width, whole.height];
		untrack(() => place(Math.min(scale, most), x, y));
	});
	$effect(() => {
		const el = dialog;
		el.showModal();
		close.focus();
		return () => el.close();
	});

	// Fingers, a pen or the mouse: two pinch it; one moves it while enlarged, and swipes to another picture while whole.
	let from = null;
	let moved = false;
	let swiping = false;
	let clicked = -1000;
	/** Where an event is, from the middle of the screen. */
	function point(event) {
		const box = stage.getBoundingClientRect();
		return { x: event.clientX - box.left - box.width / 2, y: event.clientY - box.top - box.height / 2 };
	}
	/** The middle of the fingers down, and how far apart they are. */
	function hand() {
		const [a, b = a] = pointers.values();
		return { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2, apart: Math.hypot(a.x - b.x, a.y - b.y) || 1 };
	}
	const hold = () => (from = { ...hand(), scale, left: x, top: y });
	function pointerdown(event) {
		if (event.button !== 0) return;
		if (!pointers.size) {
			moved = false;
			swiping = scale === 1 && count > 1;
		} else {
			moved = true;
			swiping = false;
		}
		pointers.set(event.pointerId, point(event));
		stage.setPointerCapture(event.pointerId);
		hold();
	}
	function pointermove(event) {
		if (!pointers.has(event.pointerId)) return;
		pointers.set(event.pointerId, point(event));
		const now = hand();
		if (!moved && Math.hypot(now.x - from.x, now.y - from.y) < 8) return;
		moved = true;
		following = true;
		if (pointers.size > 1) {
			const next = Math.min(most, Math.max(1, (from.scale * now.apart) / from.apart));
			place(next, now.x - ((from.x - from.left) * next) / from.scale, now.y - ((from.y - from.top) * next) / from.scale);
		} else if (swiping) x = now.x - from.x;
		else if (scale > 1) place(scale, from.left + now.x - from.x, from.top + now.y - from.y);
	}
	function pointerup(event) {
		if (!pointers.has(event.pointerId)) return;
		const now = hand();
		pointers.delete(event.pointerId);
		if (pointers.size) return void hold();
		following = false;
		if (scale < 1.05) place(1, 0, 0);
		const across = now.x - from.x;
		if (swiping && event.type === 'pointerup' && Math.abs(across) >= 40 && Math.abs(across) > Math.abs(now.y - from.y)) go(across < 0 === rtl() ? -1 : 1);
	}
	const rtl = () => getComputedStyle(dialog).direction === 'rtl';
	function click(event) {
		// The end of a drag is not a press, nor is the second of a double one.
		if (moved || event.timeStamp - clicked < 350) return;
		clicked = event.timeStamp;
		const at = point(event);
		if (scale > 1) press(1);
		else if (Math.abs(at.x) <= whole.width / 2 && Math.abs(at.y) <= whole.height / 2) press(2.5, at);
	}
	function wheel(event) {
		// A trackpad's pinch comes as the wheel with Ctrl.
		if (!event.ctrlKey && scale === 1) return;
		event.preventDefault();
		following = true;
		const by = event.deltaMode ? 16 : 1;
		if (event.ctrlKey) zoom(scale * Math.exp(-event.deltaY * by * 0.01), point(event));
		else place(scale, x - event.deltaX * by, y - event.deltaY * by);
	}
	function keydown(event) {
		if (event.altKey || event.ctrlKey || event.metaKey) return;
		const { key } = event;
		if (key === 'Tab') {
			// Round from the last button to the first, never out to the browser's own, where these keys do nothing.
			const buttons = [...dialog.querySelectorAll('button')];
			const at = buttons.indexOf(document.activeElement);
			if (at > 0 && at < buttons.length - 1) return;
			if (at === (event.shiftKey ? buttons.length - 1 : 0)) return;
			event.preventDefault();
			buttons.at(event.shiftKey ? -1 : 0).focus();
			return;
		}
		const across = { ArrowLeft: 1, ArrowRight: -1 }[key];
		const down = { ArrowUp: 1, ArrowDown: -1 }[key];
		if (across && !event.shiftKey) {
			if (count < 2) return;
			go(across > 0 === rtl() ? 1 : -1);
		} else if (across || down) {
			if (scale === 1) return;
			following = false;
			place(scale, x + (across ?? 0) * 80, y + (down ?? 0) * 80);
		} else if (key === '+' || key === '=') press(scale * 1.6);
		else if (key === '-') press(scale / 1.6);
		else if (key === '0') press(1);
		else return;
		event.preventDefault();
		event.stopPropagation();
	}
	// A gallery hidden at the new screen size would leave a viewer nobody can see over the page: it closes.
	function resized() {
		if (!shows()) dialog.close();
	}
</script>

<svelte:window onresize={resized} />

<!-- svelte-ignore a11y_no_noninteractive_element_interactions -->
<dialog bind:this={dialog} class="shop-viewer" aria-label={title} onclose={closed} onkeydown={keydown}>
	<div class="shop-viewer__bar">
		<button type="button" class="shop-viewer__button" aria-label={text().shopZoomIn} aria-disabled={scale >= most} onclick={() => press(scale * 1.6)}>
			<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M21 21l-4.3-4.3M11 8v6M8 11h6M19 11a8 8 0 1 1-16 0 8 8 0 0 1 16 0z" /></svg>
		</button>
		<button type="button" class="shop-viewer__button" aria-label={text().shopZoomFit} aria-disabled={scale === 1} onclick={() => press(1)}>
			<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M8 3H5a2 2 0 0 0-2 2v3M16 3h3a2 2 0 0 1 2 2v3M8 21H5a2 2 0 0 1-2-2v-3M16 21h3a2 2 0 0 0 2-2v-3" /></svg>
		</button>
		<button type="button" bind:this={close} class="shop-viewer__button" aria-label={text().imageClose} onclick={() => dialog.close()}>
			<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M18 6 6 18M6 6l12 12" /></svg>
		</button>
	</div>
	<!-- What a press here does, the buttons and keys do too. -->
	<!-- svelte-ignore a11y_click_events_have_key_events, a11y_no_static_element_interactions -->
	<div
		bind:this={stage}
		bind:clientWidth={width}
		bind:clientHeight={height}
		class={['shop-viewer__stage', scale > 1 && 'shop-viewer__stage--enlarged']}
		onpointerdown={pointerdown}
		onpointermove={pointermove}
		onpointerup={pointerup}
		onpointercancel={pointerup}
		onclick={click}
		onwheel={wheel}
	>
		{#if width}
			{#key image.url}
				<img
					class={['shop-viewer__image', following && 'shop-viewer__image--following']}
					{...failed === image.url ? { src: loaded || picture(image).src } : picture(image, `${Math.ceil(whole.width * detail)}px`, true)}
					alt={image.altText || title}
					draggable="false"
					style:max-width={image.width ? `${image.width}px` : undefined}
					style:max-height={image.height ? `${image.height}px` : undefined}
					style:transform="translate({x}px, {y}px) scale({scale})"
					onload={({ currentTarget: img }) => {
						if (!img.isConnected) return;
						read = { width: img.naturalWidth, height: img.naturalHeight };
						loaded = img.currentSrc;
					}}
					onerror={(e) => e.currentTarget.isConnected && (failed = image.url)}
				/>
			{/key}
		{/if}
	</div>
	{#if count > 1}
		<div class="shop-viewer__bar shop-viewer__bar--pictures">
			<button type="button" class="shop-viewer__button shop-viewer__button--step" aria-label={text().imagePrevious} onclick={() => go(-1)}>
				<svg viewBox="0 0 24 24" aria-hidden="true"><path d="m15 18-6-6 6-6" /></svg>
			</button>
			<p class="shop-viewer__count" role="status">
				{#if image.altText}<span class="so-visually-hidden">{image.altText}, </span>{/if}{fill(text().imageCount, { index: index + 1, count })}
			</p>
			<button type="button" class="shop-viewer__button shop-viewer__button--step" aria-label={text().imageNext} onclick={() => go(1)}>
				<svg viewBox="0 0 24 24" aria-hidden="true"><path d="m9 18 6-6-6-6" /></svg>
			</button>
		</div>
	{/if}
</dialog>

<style>
	/* The page behind keeps its place, and its scrollbar's room. */
	:global(html:has(dialog.shop-viewer[open])) {
		overflow: hidden;
		scrollbar-gutter: stable;
	}
	.shop-viewer {
		box-sizing: border-box;
		width: 100%;
		max-width: none;
		height: 100%;
		height: 100dvh;
		max-height: none;
		margin: 0;
		padding: 0;
		border: 0;
		overflow: hidden;
		background: rgb(12 12 14 / 0.94);
		color: #f4f4f5;
		font-family: var(--so-font-body, inherit);
		/* Every touch is the viewer's own: none scrolls or zooms the page. */
		touch-action: none;
	}
	.shop-viewer[open] {
		display: flex;
		flex-direction: column;
	}
	.shop-viewer__bar {
		flex: none;
		display: flex;
		align-items: center;
		justify-content: flex-end;
		gap: 0.5rem;
		padding: 12px;
	}
	.shop-viewer__bar--pictures {
		justify-content: center;
		gap: 1rem;
	}
	.shop-viewer__button {
		flex: none;
		display: grid;
		place-items: center;
		width: 44px;
		height: 44px;
		margin: 0;
		padding: 0;
		border: 0;
		border-radius: 50%;
		background: rgb(255 255 255 / 0.12);
		color: inherit;
		cursor: pointer;
	}
	.shop-viewer__button:hover {
		background: rgb(255 255 255 / 0.24);
	}
	/* Off, and still where the keyboard was. */
	.shop-viewer__button[aria-disabled='true'] {
		opacity: 0.45;
		cursor: default;
	}
	.shop-viewer__button:focus-visible {
		outline: 3px solid #fff;
		outline-offset: 2px;
	}
	.shop-viewer__button svg {
		width: 22px;
		height: 22px;
		fill: none;
		stroke: currentColor;
		stroke-width: 2;
		stroke-linecap: round;
		stroke-linejoin: round;
	}
	/* Previous sits at the start of the row: right to left, its arrow and Next's point the other way. */
	.shop-viewer__button--step:dir(rtl) svg {
		transform: scaleX(-1);
	}
	.shop-viewer__count {
		min-width: 4.5em;
		margin: 0;
		text-align: center;
		font-size: 0.9rem;
		font-variant-numeric: tabular-nums;
	}
	.shop-viewer__stage {
		position: relative;
		flex: 1;
		min-height: 0;
		overflow: hidden;
		cursor: zoom-in;
		-webkit-user-select: none;
		user-select: none;
	}
	.shop-viewer__stage--enlarged {
		cursor: grab;
	}
	.shop-viewer__image {
		position: absolute;
		inset: 0;
		width: 100%;
		height: 100%;
		margin: auto;
		border-radius: 0;
		object-fit: contain;
	}
	@media (prefers-reduced-motion: no-preference) {
		.shop-viewer__image:not(.shop-viewer__image--following) {
			transition: transform 0.2s ease-out;
		}
	}
	@media print {
		.shop-viewer[open] {
			display: none;
		}
	}
</style>
