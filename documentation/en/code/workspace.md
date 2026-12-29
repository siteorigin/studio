---
id: code.workspace
title: Work on several files in the code workspace
summary: Edit components and project files together, preview unsaved work, compile the site’s Svelte, run tests and use an outside editor.
aliases:
  - code editor
  - IDE
  - vitest
  - run tests
  - svelte check
  - create a file
  - helpers.ts
  - VS Code
---

The code workspace is Studio’s editor for code components and the other code you add to a project. It needs [Developer mode](help:code.developer-mode).

## Open your project’s code in Studio {#open}

Choose **Code workspace…** from the project menu in the toolbar or from the command menu. **Edit code** on a component opens it too.

The buttons across the top show or hide each area:

- **Files**: your code components and project files.
- **Preview**: the component or a page. For an endpoint, this is **Preview and endpoint tools**.
- **Checks**: Svelte compile results, tests and the preview’s log.
- **Open in editor** and **Open project**: hand the file or folder to an [outside code editor](help:code.developer-mode#code-editor). Until you choose an editor in **App settings**, the second is called **Open project folder**.
- **Packages**: the project’s [npm packages](help:code.packages).

Under **Code components** you see every component you own. **Project files** lists the code you added yourself under `src/`, grouped by folder. Files Studio generates aren’t listed. The list is read again whenever you come back to Studio, or when you choose **Refresh files**.

In a read-only project you can open files, run **Svelte check** and read the log, but not change files, run tests or use an outside editor from here.

When you arrive from a package’s **Used in** list and the file uses it more than once, a counter such as “1 of 3” steps through the places.

## Add a helper, endpoint or server hook file {#new-file}

1. Choose **New file**.
2. Enter the **Path of the new file**, or pick a suggestion such as `src/lib/helpers.ts`.
3. Choose **Create**. Save or revert your changes to the open file first, or Studio won’t make the new one.

Files go under `src/` and can end in `.svelte`, `.js`, `.mjs`, `.cjs`, `.ts`, `.mts`, `.cts`, `.css` or `.json`. Put shared code in `src/lib/`. Pages and endpoints of your own go in `src/routes/`. A new helper starts empty. For example, put this in `src/lib/helpers.ts` and save it:

```ts
export const formatPrice = (amount: number) => '$' + amount.toFixed(2);
```

Then import it in a component with `#lib`:

```js
import { formatPrice } from '#lib/helpers.ts';
```

Studio refuses a path in `src/lib/siteorigin/`, because it writes that folder itself. It also refuses names already in use, names that look like credential files, links and hidden files. A file can hold up to 512 KB. If the project has more than 2,000 code files, use your own editor for the rest.

An ordinary saved version doesn’t hold these files. See [how to keep older copies](help:code.workspace#manage).

## Save, rename or delete a project file {#manage}

Saving replaces the file, and an ordinary saved version doesn’t hold project files. Before a large change, make a [backup](help:history.backups) with **Back up now**, or commit the files to [your own Git repository](help:code.project-files#git). Both hold project files, and so does an editable project export. [Git snapshots](help:history.git-snapshots#what-it-adds) record them too, but restoring one doesn’t put them back. Code components are different: every saved version holds them.

**Save**, or Cmd+S (Ctrl+S on Windows and Linux), writes straight to the file, as an outside editor would. Unlike a code component, a project file isn’t checked before it is saved. Problems show in the editor, in **Checks** and in the preview.

**Rename** and **Delete** need the file to have no unsaved changes. **Delete** asks first, then moves the file to the Trash (the Recycle Bin on Windows). Neither one updates imports in other files, so run **Svelte check** afterward.

If another program saves the file while you are editing, Studio says “This file changed on disk since you started editing it.” Choose **Use the newer version** to load it, or **Keep my edits**. If you load the newer version by mistake, Undo in the editor brings your edits back.

If Studio stops before you save, your edits are offered again when you reopen the file.

## Editor shortcuts for searching and fixing code {#editor}

- **Find**: Cmd+F (Ctrl+F on Windows and Linux).
- **Replace**: Option+Cmd+F (Ctrl+H on Windows and Linux).
- **Next match**: Cmd+G (Ctrl+G on Windows and Linux), or F3. Add Shift for the previous match.
- **Next problem**: F8. Shift+F8 goes to the previous one.
- **Add selected code to a chat message**: Cmd+J (Ctrl+J on Windows and Linux).
- **Leave the editor with the keyboard**: Escape, then Tab. Tab alone indents.

Search has buttons for **Match case**, **Match whole word** and **Use regular expression**. With **Use regular expression** on, the replacement can hold `$1` for the first group (`$2` for the second, and so on), `$&` for the whole match, `$$` for a dollar sign, `\n` for a new line, `\r` for a carriage return, `\t` for a tab and `\\` for a backslash.

**Wrap**, in the bar under the code, wraps long lines. **Add to chat** appears there when you select code, and puts the selected lines in your message without sending it.

## What the code editor checks and suggests as you type {#suggestions}

The checks depend on the kind of file:

- **JavaScript and TypeScript files**: type checks, plus suggestions from TypeScript. Point at a name to see its type. Type an opening bracket after a function to see its parameters.
- **Code components**: Studio’s own check, which compiles the component and applies the [component rules](help:code.diagnostics). It doesn’t check types.
- **Svelte files of your own**, such as pages: nothing is checked as you type. Run [Svelte check](help:code.workspace#svelte-check).

In all of them, Studio suggests names from your project: `--so-` variables with a sample of each color, CSS classes, and the paths of files and packages to import.

The bar under the code counts the problems. “Type checks unavailable” and “Too large to check” don’t stop you saving. Type checks also pause while packages or website tools are being set up.

## Preview a component before saving its properties {#preview}

With a code component open, **Preview** shows it on its own. Changes to defaults under **Properties** appear at once, marked **Draft defaults**. Changes to the Svelte source appear after you save. Until then, the preview says that it shows the saved code.

With another file open, the preview shows a page. Type an address that starts with `/`, such as `/about`, and press Enter. This is how to check a route you wrote yourself.

If the page fails, choose **Open preview log** to see the error. **Reload** loads the page again.

With an endpoint open, use the **Request**, **Variables** and **Page** tabs. See [testing an endpoint](help:code.endpoints#test).

## Compile every Svelte file in the site {#svelte-check}

Open **Checks**, then **Svelte check**, and choose **Check Svelte files**. Studio compiles the saved version of every Svelte file in the site, both generated and your own, as the website build does.

Choose a problem to open its file at that line. A problem marked **Generated** is in a file made from your pages, so fix the page or component on the canvas instead.

This check finds code that doesn’t compile. It doesn’t load pages, check types or run your scripts, so test important pages in the preview too.

## Write and run tests {#tests}

Create a test file such as `src/lib/helpers.test.ts`. For a project’s first test, Studio adds Vitest to the project and a `test` script to `package.json`. This one tests the `formatPrice` helper from [adding a file](help:code.workspace#new-file):

```ts
import { expect, test } from 'vitest';
import { formatPrice } from './helpers.ts';

test('formats a price', () => {
  expect(formatPrice(5)).toBe('$5.00');
});
```

Open **Checks**, then **Tests**, and choose **Run tests**. This runs the `test` script in `package.json`, as `npm test` does. You don’t need Node.js installed, because Studio uses its own copy. **Stop** ends the run, and Studio ends one that takes longer than five minutes.

If your project already has a `test` script that uses another test runner, Studio leaves it alone and runs that.

## Read server logs and page errors {#log}

Open **Checks**, then **Preview log**. It shows what the preview’s server prints, including `console.log` from your endpoints, and errors that pages throw. It keeps the last 300 lines. **Clear** empties it.

If the preview won’t start at all, open [Project health](help:health.overview). When the website tools are the cause, it offers to reinstall them.

## Edit the same project in VS Code while Studio is open {#outside-editor}

Choose **Open project** to open the folder in your code editor. You can keep both open:

- A saved change to your own files appears in the preview.
- A saved change to a code component is checked and loaded by Studio. If the code has an error, Studio keeps using the version it had and tells you.
- A change to a generated file is kept as a conflict for you to settle. See [files you can edit](help:code.project-files#yours).

Save or close a file in one program before you edit it in the other. Studio warns you when both have changed the same file.

Don’t edit the JSON files in `siteorigin/` by hand while the project is open. Use Studio or the [project command line](help:code.command-line).
