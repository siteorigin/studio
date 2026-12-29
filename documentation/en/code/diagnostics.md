---
id: code.diagnostics
title: Fix code errors and warnings
summary: Understand the messages Studio gives about Svelte, imports, CSS, slots and parts, and let AI suggest a fix you can review.
aliases:
  - code won’t save
  - svelte compile error
  - window is not defined
  - syntax error
  - fix my code
  - AI fix code
  - lint
---

Studio checks a [code component](help:code.components) each time you save it. An error stops the save, and your pages keep the last version that worked. A warning doesn’t stop you, but it is worth reading.

## Find the line with the error {#find}

While you type, problems are underlined in the code and counted below it. Press F8 for the next one and Shift+F8 for the previous one.

When a save is refused, the list above the buttons says “Not saved”, or “Not created” for a new component, and gives each problem. Choose one that starts with a line number to go there. Fix the first error first, because a missing bracket or tag can cause several others.

A problem that already reached the site, such as after an edit in another program, is listed in [Project health](help:health.overview). Choose **Edit code** beside it to open the component at that line.

## Let AI fix a code error {#ai-fix}

**Fix with AI** appears when you have unsaved code with errors, in a new component or an existing one. It needs [AI to be set up](help:ai.setup) and AI features to be on.

1. Choose **Fix with AI**.
2. Read the lines it changed. Added and removed lines are marked.
3. Choose **Use the AI’s fix**, or **Keep my code**.
4. Read the code in the editor, then choose **Save**, or **Create and insert** for a new component.
5. Check the result on the page or in the workspace’s **Preview**. Both show the code you last saved.

You can’t save while the AI is working. If you edit the code before you choose, the suggestion is dropped, and undoing the edit doesn’t bring it back. **Use the AI’s fix** only puts the fix in the editor. Nothing is saved until step 4.

A fix has to follow the [stricter rules for the assistant’s code](help:code.diagnostics#assistant), so check that it hasn’t removed something you need. The AI can’t fix code that uses npm packages. Fix that by hand. The button is also missing while the file on disk has changed under your edits. Choose which version to keep first.

This sends the component’s code to your AI provider and may cost you there. With Studio One, it stays on this computer, and the button waits until the model is running. If the AI can’t fix it, your code is unchanged. Choose **Dismiss** to close the message.

## An import isn’t available or the package is missing {#imports}

- **“x” is not a package this project has**: choose **Add “x”** beside the message, or add it under [Packages](help:code.packages).
- **It imports “x”, which is not a file in this project**: check the path, spelling and capital letters.
- **“x” is not available in this project**: a component can’t use Node.js or server-only modules. Move that work to an [endpoint](help:code.endpoints).
- **“$lib” was removed in SvelteKit 3**: write `#lib/…` instead.
- **“$app/environment” is deprecated**: this is a warning. Use `$app/env`.
- **Imports must name a fixed module**: put the module’s name in quotes instead of working it out as the code runs.

## “window is not defined” and other browser-only errors {#browser}

Studio warns that browser-only objects must be used inside `onMount` or `$effect`. Pages are built ahead of time, where `window`, `document` and `localStorage` don’t exist. Code at the top of the script runs then too, and can stop the page from being built.

```svelte
<script>
  import { onMount } from 'svelte';
  let width = $state(0);

  onMount(() => {
    width = window.innerWidth;
  });
</script>

<p>{width} pixels wide</p>
```

If a package needs the browser as soon as it is imported, load it inside `onMount` with `await import('package-name')`.

## Code that components aren’t allowed to use {#not-allowed}

- **Raw HTML ({@html}) is not allowed**: it can put unsafe code on the page. Render the values as text, or use a **Rich text** property.
- **eval and Function are not allowed**: write the code directly.
- **setTimeout must be given a function, not a string of code**: write `setTimeout(() => save(), 500)`.
- **Module scripts are not supported in project components**: move shared code to a file in `src/lib/` and import it.
- **This component is too large**: a component can hold 80,000 characters. Split it.
- **CSS:** followed by a message: a rule in the component’s `<style>` can’t be read. Check its brackets and semicolons.

These rules apply to code components. Files of your own in `src/` are only compiled.

## Warnings about slots, parts and properties {#contract}

These mean that part of the component won’t work in the visual editor:

- **The slot is never shown**: take it from `$props()` and render it with `{@render slot_name?.()}`.
- **The slot holds content on the site, but the code does not show it**: keep rendering it, or move the content out first. This one stops the save.
- **Give the element marked “x” the part’s class**: add `class={so_o?.x}` to it.
- **The “x” part is not in the code**: a part people could style has gone. Put its class back on an element.
- **Give so_o no default of its own**: write `so_o` alone in `$props()`.
- **“x” is not one of the component’s properties**, about `data-so-text`: use a property’s code name. Every problem with `data-so-text` stops the save. See [text on the canvas](help:code.components#text-on-canvas).
- **The code and Properties have different defaults**: see [settling the differences](help:code.properties-and-styles#differences).
- A `--so-` variable the site doesn’t define: check it against the **Reference** tab, or add a fallback.

## Code from the assistant was refused {#assistant}

Code that the assistant writes has more limits than yours, because you may not have read it. A message that starts “Code written by the assistant may not use” names the feature. The limits include:

- npm packages, and modules that belong to Node.js.
- Requests to other websites. It can call the site’s own `/api/` endpoints.
- Stylesheets, pictures or embedded pages loaded from another address.
- Ways to reach the browser’s global objects or load code as it runs.

The assistant normally corrects its own code and tries again. If what you want needs one of these, you can add it yourself: read the code, then save it in the [code workspace](help:code.workspace).

## The code is saved but the component looks wrong {#still-wrong}

- **Nothing changed on the page**: check that you saved, and that the placement has no value of its own that hides your new default.
- **Styles don’t apply**: a component’s `<style>` reaches only the elements written in that file. Content dropped into a slot is outside it.
- **A style set in the Inspector does nothing**: the element needs its class from `so_o`, or `class` on the outermost element.
- **The page shows an error**: open **Checks**, then [Preview log](help:code.workspace#log).
- **It works in the preview but not on the live site**: publish again, then check the [variables](help:publishing.variables) and [site type](help:publishing.static-or-server) if it calls an endpoint.

To look inside a running page, choose **Toggle Developer Tools** in the **View** menu. It is there while Developer mode is on.
