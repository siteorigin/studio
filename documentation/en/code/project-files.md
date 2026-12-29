---
id: code.project-files
title: Project folders, npm scripts and building without Studio
summary: See what each file in a project is for, which ones are safe to edit, and how to run, build and host the SvelteKit project yourself.
aliases:
  - project structure
  - folder structure
  - SvelteKit
  - npm run dev
  - npm run build
  - SITEORIGIN_ADAPTER
  - CI build
  - build without Studio
---

A Studio project is a normal SvelteKit folder. You can run and build it with Node.js alone, and the finished website has no Studio code to load.

## What is in a project folder? {#structure}

- `src/routes/`: the site’s pages. Studio writes them, and you can add pages and endpoints of your own.
- `src/lib/siteorigin/`: generated components, styles, fonts and helpers.
- `src/lib/siteorigin/custom/`: your code components.
- `src/lib/`: a good place for your own helper files.
- `src/hooks.server.js`: the generated server hook.
- `src/env.js`: the names of the environment variables your code reads.
- `static/`: files copied to the website as they are. Pictures and documents are in `static/assets/`. Icons, `robots.txt`, the sitemap and most hosting rules are here too.
- `siteorigin.project.json` and `siteorigin/`: the pages, components, styles and content as Studio edits them. The website files are generated from these. Keep them if you want to open the project in Studio again. Pages are in `siteorigin/pages/` and entries in `siteorigin/collections/`, drafts included.
- `.siteorigin/`: history, saved versions, conversations and caches on this computer.
- `.env`: secret values on this computer.
- `package.json`, `package-lock.json` and `vite.config.js`: the packages and the build.
- `vercel.json` on a static site, or `_headers` on a site with a server: rules for the host.

A build writes `build/` and `.svelte-kit/`. You can delete both, and `node_modules/`, because they can be made again.

## Which files can I edit safely? {#yours}

These are yours, and Studio never makes them again from your pages:

- Code components in `src/lib/siteorigin/custom/`. Studio writes one when you save it, undo a change to it, restore a version, or let the assistant edit it.
- Files you add in `src/lib/` or `src/routes/`.
- Your own `src/hooks.server.ts`.

Saved versions hold your code components. An ordinary one doesn’t hold the other two, so [keep older copies](help:code.workspace#manage) of those yourself.

Most source files that Studio generates start with a comment that says so. If you edit one, Studio leaves your version in place and lists the file in **Project health** for you to settle. See [an edited project file](help:code.project-files#edited).

If you move or delete a code component’s file, **Project health** reports it as missing. Choose **Put the file back**, or remove the component and its placements.

## I edited a file that Studio also writes {#edited}

Open **Project health** and choose **Compare versions** beside the file to see both side by side. What you can choose depends on the file.

For a page or component file that Studio generated:

- **Use SiteOrigin Studio’s version**: makes the file again from the page or component. A generated page file can’t keep your edit, so make the change on the canvas or in a code component.
- **Convert to code component**: for a file made from a visual component, turns your version into a code component that its placements use. This needs [Developer mode](help:code.developer-mode).

For a code component’s source or a document in `siteorigin/` that changed both in Studio and outside it:

- **Use SiteOrigin Studio’s version**: puts back the version you had in Studio.
- **Keep the file on disk**: uses the version edited outside.
- **Merge the two versions**, under **Compare versions**: choose a side for each difference, or both, then **Use the merged version**. A difference you don’t settle keeps Studio’s lines. It is offered when both versions are text that can be matched line by line.

A version that isn’t used is kept under **Saved copies**. In a read-only project you can compare the versions but not choose one.

## Run a project with npm on your computer {#commands}

Install Node.js 22.17 or newer. Node.js 24 is recommended. Then, in the project folder:

```sh
npm ci            # install the exact package versions
npm run dev       # start a development server
npm run build     # build the website
npm run preview   # look at the finished build
```

Some projects have more scripts:

- `npm test`: runs your tests, once the project has any. See [tests](help:code.workspace#tests).
- `npm run sync`: updates content from connected sources. See [syncing without Studio](help:editing.code-and-sync#sync).

You can add your own scripts to `package.json`.

The project folder that Studio opens also has your draft pages in it, and a build you run there includes them. To build only what is published, start from an [editable project](help:editing.publishing#handoff) exported with **Published content only** on.

## Build and host the site without Studio {#build}

The result depends on the site type chosen in Studio. See [static site or site with a server](help:publishing.static-or-server).

**Static site**: `npm run build` writes the finished pages to `build/`. Upload everything inside that folder, including files whose names start with a dot. No Node.js is needed at the host.

**Site with server**: `npm run build` writes a Node.js server to `build/`. Start it from the project folder:

```sh
ORIGIN=https://example.com node build/index.js
```

It listens on port 3000 unless you set `PORT`. Set the variables your endpoints read as well. If your code uses npm packages, keep the project’s `node_modules/` beside it. **Node.js server, ready to run** in [Studio’s own export](help:publishing.export) makes a separate folder for a host.

After any build, `.svelte-kit/site-performance.json` lists the pages that were built ahead of time, their size, and the addresses left for the server to answer.

## Build for Vercel, Netlify or Cloudflare with SITEORIGIN_ADAPTER {#adapter}

`SITEORIGIN_ADAPTER` chooses the host that one build of a **Site with server** is made for. Studio sets it for you in **Publish to web**. Set it yourself only when you build on your own computer or in a build service such as GitHub Actions:

```sh
SITEORIGIN_ADAPTER=vercel npm run build
```

- `node`: a Node.js server in `build/`. This is also what you get when the variable isn’t set.
- `vercel`: writes `.vercel/output/`. Deploy it with `vercel deploy --prebuilt`.
- `netlify`: writes `build/` and `.netlify/`.
- `cloudflare`: writes a Worker to `.svelte-kit/cloudflare/`. Deploy it with `npx wrangler deploy --keep-vars`.

In Windows PowerShell, run `$env:SITEORIGIN_ADAPTER = "vercel"` first, then `npm run build`. The variable stays set until you close the window or run `Remove-Item Env:SITEORIGIN_ADAPTER`.

You don’t need it when Vercel, Netlify or Cloudflare Workers builds the site from [your Git repository](help:publishing.git). The build recognizes the host by itself. If you do set it there, it takes priority.

It changes nothing for a **Static site**, which any host can serve. It also doesn’t affect `npm run dev`. Set it for the build, in the terminal or build service. It isn’t one of the [variables your endpoints read](help:publishing.variables).

## The host’s build stops with an adapter error {#adapter-errors}

- **It “needs @sveltejs/adapter-…, which isn’t installed”**: a new project has no host adapters. Studio adds one the first time you publish to that host. Otherwise, run the install command for your host from the project’s `README.md`, which gives the right version. Commit `package.json` and `package-lock.json`.
- **“set it to one of node, vercel, netlify, cloudflare”**: the value is misspelled. Use lowercase, or remove the variable.
- **“Cloudflare Pages cannot run this website’s server code”**: import the repository as a Cloudflare Worker instead.
- **Vercel builds fail on Windows**: the build creates symbolic links. Turn on Windows’ own Developer Mode, or use a command prompt opened as administrator.

## Keep a project in Git {#git}

You can use Git in the project folder with any Git program. Studio’s `.gitignore` already leaves out what shouldn’t be shared: installed packages, build output, `.env` files, `.siteorigin/`, the private brief and task list, and the settings of connected sources.

Commit everything else, including `siteorigin/`, `siteorigin.project.json` and `package-lock.json`. Without the `siteorigin/` folder, nobody can edit the project in Studio.

Before you switch branches, merge or pull, close the project in Studio. Those commands change many files at once, and Studio would read them halfway. Open the project again afterward and check [Project health](help:health.overview).

A merge conflict in a file under `siteorigin/` is hard to settle by hand. Choose one side’s whole file, then repeat the other change in Studio. Generated files in `src/` follow from those documents.

Studio can also [push the site to a repository](help:publishing.git) for you, and make [snapshots with Git](help:history.git-snapshots).

## Add a page or server hook of your own {#own-routes}

Create a SvelteKit page in `src/routes/`, such as `src/routes/calculator/+page.svelte`. It isn’t listed in **Pages**, so link to it by its address. If it uses the same address as a Studio page, change one of them.

A page that reads the visitor’s query, cookies or headers can’t be built ahead of time. Add this to its `+page.server.js` or `+page.js`, and publish the site with a server:

```js
export const prerender = false;
```

For a server hook, create `src/hooks.server.ts` and run the site’s own hook first:

```ts
import type { Handle } from '@sveltejs/kit';
import { sequence } from '@sveltejs/kit/hooks';
import { siteoriginHandle } from '#lib/siteorigin/runtime/handle.server.js';

const yourHandle: Handle = async ({ event, resolve }) => {
  const response = await resolve(event);
  response.headers.set('x-example', 'hello');
  return response;
};

export const handle = sequence(siteoriginHandle, yourHandle);
```

If an endpoint returns the response of a `fetch` or `Response.redirect()` as it is, its headers can’t be changed and `headers.set` fails. For those, have the hook return `new Response(response.body, response)` with your header set on that copy.

The site’s hook provides the not-found page, each page’s language and the security headers. Check the import in the project’s `README.md`. Delete `src/hooks.server.js` if it is still there, because SvelteKit runs only one server hook. On a static site, a hook runs only while pages are being built.
