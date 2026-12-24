---
id: code.components
title: Write a component in Svelte
summary: Create a code component, connect it to the canvas, copy a theme’s Svelte source and convert a visual component to code.
aliases:
  - svelte component
  - new code component
  - custom component code
  - edit code
  - view source
  - make an editable copy
  - so_o
  - data-so-text
---

A code component is one Svelte 5 file with properties that people fill in from the Inspector. Use one for behavior or markup that the visual tools don’t offer. If you want to design without code, see [make a component visually](help:components.create).

You need [Developer mode](help:code.developer-mode) for everything here.

## Create a component from Svelte code {#create}

1. In **Components**, choose **New code component**. The command menu has **New code component…** too.
2. Enter a **Name**, such as "Booking widget".
3. Edit the starter code under **Svelte source**.
4. Open **Properties** to declare the fields people fill in. See [code component properties](help:code.properties-and-styles).
5. Choose **Create and insert**, or press Cmd+S (Ctrl+S on Windows and Linux).

Studio checks the code before it adds the component to the page. If it finds errors, nothing is created and the errors are listed above the buttons. Choose one to go to its line. When errors show up as you type, the button reads **Review errors** instead, and choosing it lists them.

If the selected place can’t hold the component, Studio still creates it and tells you to add it from **Insert**.

The file is saved in `src/lib/siteorigin/custom/`. Every placement on every page uses that one file.

## What a code component file looks like {#example}

This component has a heading, a paragraph, a place for other elements and a button with its own state:

```svelte
<script>
  let {
    heading = 'Hello',
    text = 'A custom component.',
    class: className = '',
    so_o,
    so_text,
    slot_content
  } = $props();

  let count = $state(0);
</script>

<section class={['custom', className]}>
  <h2 class={so_o?.heading} data-so-part="heading" data-so-text={so_text?.('heading')}>
    {heading}
  </h2>
  <p>{text}</p>
  <div class="content">{@render slot_content?.()}</div>
  <button type="button" onclick={() => count++}>Clicked {count} times</button>
</section>

<style>
  .custom {
    padding: var(--so-space-section) var(--so-container-gutter);
  }
  h2 {
    font-family: var(--so-text-h2-family);
    font-size: var(--so-text-h2-size);
  }
</style>
```

- `heading` and `text` are properties, declared under **Properties**.
- `class` carries the styles set on a whole placement. Put it on the outermost element.
- `so_o` carries the styles set on each [styleable part](help:code.properties-and-styles#parts).
- `so_text` makes text [editable on the canvas](help:code.components#text-on-canvas).
- `slot_content` is a [slot](help:code.components#slots).

Studio passes the names that start with `so_`. Don’t declare them as properties or give them defaults. The **Reference** tab beside the code shows a short example of most of these.

## Which Svelte features can I use? {#svelte}

Components compile with Svelte 5 in runes mode, so use `$props()`, `$state()`, `$derived()` and `$effect()`, snippets, and event attributes such as `onclick`. Svelte 4’s `export let` and `$:` don’t compile.

A component can import:

- Files of your own inside `src/lib/`, with a relative path or `#lib`, such as `#lib/helpers.ts`.
- `svelte` modules, such as `svelte/transition`.
- SvelteKit modules that work in a browser, such as `$app/state` and `$app/env/public`.
- [npm packages](help:code.packages) you have added to the project.

It can’t use `<script module>`, `{@html}`, `eval` or an import whose address is worked out as the code runs. It also can’t import server-only modules, such as `$app/server` or `$app/env/private`. Put server code in an [API endpoint](help:code.endpoints) and call it with `fetch`.

Pages are built ahead of time, where there is no browser. Read `window`, `document` and `localStorage` inside `onMount` or `$effect`. One component can hold up to 80,000 characters.

## Let people drop other elements into your component {#slots}

Take a property whose name starts with `slot_` and render it. It becomes a slot on the canvas:

```svelte
<script>
  let { slot_content } = $props();
</script>

<div class="content">{@render slot_content?.()}</div>
```

After `slot_`, use letters and digits starting with a lowercase letter. `slot_content` and `slot_cardBody` work. `slot_card_body` doesn’t. A slot needs no row under **Properties**. Svelte’s own `children` isn’t a slot.

Keep the `?.` in the render call. An empty placement passes nothing, and a plain call would make the page fail.

Studio warns when a slot is never rendered. If placements already hold content in a slot, you can’t save code that stops showing it. Move that content out first. For what people can do with slots on a page, see [slots](help:components.slots).

## Make text editable on the canvas {#text-on-canvas}

Mark an element with `data-so-text` and people can type over its text on the page, as they do in visual elements:

```svelte
<script>
  let { heading, features = [], so_text } = $props();
</script>

<h2 data-so-text={so_text?.('heading')}>{heading}</h2>
{#each features as feature (feature.id)}
  <h3 data-so-text={so_text?.('features.title', feature.id)}>{feature.title}</h3>
{/each}
```

- Write the property’s code name in quotes. For a list, use the list and field names, then the item’s ID.
- For one field in a group, use its path, such as `so_text?.('featured.title')`.
- Keep `?.` in the call, because the published site is given no `so_text`.
- The element should show the text and nothing else.

For **Rich text**, put the marker on the component that draws it:

```svelte
<script>
  import RichText from '../runtime/RichText.svelte';
  let { body, so_text } = $props();
</script>

<RichText value={body} data-so-text={so_text?.('body')} />
```

Only **Text** properties and **Rich text** set to **Blocks** can be marked. Other properties are still edited in the **Inspector**. Studio removes these markers when it builds the website.

## Change the code of an existing component {#edit}

Select a placement and choose **Edit code** in the **Inspector**. The component opens in the [code workspace](help:code.workspace), with **Svelte source**, **Properties**, **Layout** and **Reference** tabs. A new component has no **Layout** tab until you create it.

**Save** checks the code, then updates every page that uses the component. If the check finds a problem, the saved version stays in use and the problems are listed. **Revert** asks first, then drops your unsaved edits. Undo in the editor brings back the code, but not changes to properties.

**View source** opens a component you can’t edit. To write the code of a visual component yourself, [convert it](help:code.components#convert). For a theme’s code component, [make a copy](help:code.components#theme-copy).

If Studio stops before you save, your changes to the Svelte source and under **Properties** come back when you reopen the component, still unsaved. For a component you haven’t created yet, its name comes back too when you open **New code component** again. If the project has changed since, Studio doesn’t put them back by itself: choose **Use my changes**, **Copy** or **Discard**. The default of a property whose name suggests a password or key isn’t kept, so enter it again.

## This code changed since you started editing it {#changed}

The assistant, a collaborator or an outside editor can change a component while you have it open. Saving waits until you decide what to do:

- **This code changed since you started editing it**: **Use the newer code** loads the change, and Undo brings your edits back. **Keep my edits** continues with yours, and saving replaces the newer version.
- **These properties changed since you started editing them**: choose **Reload properties**. Your edits to the code stay, and your unsaved property edits are replaced.
- **The file on disk has an edit that was not loaded**: another program saved code with an error. Studio shows the last version that worked. Choose **Show file** to find it, and correct it there.
- **Couldn’t load the latest code**: choose **Try again**. Your edits stay.
- **This component was removed**: you can’t save it any more. Copy your code first if you want to keep it.

## Customize a theme’s section by editing its Svelte code {#theme-copy}

Themes own their components, so you edit a copy.

- From **Components** or **Insert**, choose **Make an editable copy…** in the component’s menu. Enter **Name for the copy** and choose **Make a copy**. Existing placements stay on the theme’s component.
- For one placement on a page, select it and choose **Make unique…** in the **Inspector**. Enter a name and choose **Make unique**. Only this placement moves to the copy.
- For every placement, choose the button that starts with **Switch**, such as **Switch all 3 to a copy…**. It is there when the component is placed more than once. Uses inside other theme sections stay on the original.

Each placement keeps what was filled in. The copy’s source opens in the code workspace.

The copy is yours. A theme update changes the original and never your copy, so you won’t receive later fixes to it. To restyle a section without code, ask the assistant to [make it your own](help:ai.edit-with-ai#make-my-own).

## Convert a visual component to code {#convert}

Select a placement and choose **Convert to code**. Studio writes the design as a new Svelte component, named after the original with "(code)" at the end, and moves this placement to it. The placement keeps its content and the styles set on its parts. The message that follows names the copy. Choose **Open code** in it.

The visual component and its other placements stay as they were, so you can go on editing them in **Component Studio**. To use the code version elsewhere, add it from **Insert**. No button turns the code back into a visual design, but Undo reverses the conversion.

Studio refuses a conversion that would lose something, and says why:

- The component has interactive state that its buttons change.
- It shows entries from a collection. Show its own items instead.
- One of its slots sits inside a card that is a link.
- Its own design uses a background image or an SVG icon from **Assets**.
- This placement has one list item styled on its own. Reset that item to the shared style.

Change that first, or write the component from scratch.
