---
id: editing.code-and-sync
title: Work with an exported project and sync external content
summary: Edit SvelteKit code, add a server endpoint and rebuild pages when a connected source changes, with or without Studio.
aliases:
  - SvelteKit project files
  - code components
  - custom code
  - API endpoints
  - server hooks
  - webhook
  - continuous integration
  - npm run sync
---

A published website keeps working if you stop using Studio or uninstall it. To keep developing the site, save an [editable project](help:editing.publishing#handoff). You can work on that SvelteKit project with a code editor and the tools in its README. Open the project in Studio for visual editing.

## Know which files Studio generates {#files}

Studio writes pages, components and styles in `src/routes/` and `src/lib/siteorigin/`. Look for a comment at the start of a generated source file. If you edit one by hand, Studio keeps your changes and asks before regenerating it. Move the changes you want to keep into your own code before you let Studio replace it.

To add code in Studio, turn on **Developer mode** in **App settings** under **General**.

- In **Components**, choose **New code component**. Its source goes in `src/lib/siteorigin/custom/`. Select the component and choose **Edit code** in the **Inspector** to work on its Svelte code. You can also ask the assistant in **Edit** mode.
- The component’s properties and supported styles determine what you can change visually. **Component Studio** previews a code component and lets you edit the shared design of a [managed component](help:editing.first-edits#component).
- For CSS or code in the page head, open **Site settings**, choose **Integrations and code** and go to **Custom code**.

For each folder’s purpose and how to build the project yourself, see [project folders and npm scripts](help:code.project-files).

## Add an API endpoint or server hook {#server}

With **Developer mode** on, open **Site settings**, choose **Deployment and API endpoints** and open **API endpoints**. Endpoint files go in `src/routes/api/`. To run code on each request, the website needs a server. **Publish to web** handles this for a site with an endpoint. If you host it yourself, export a Node.js server: in the same place, set **Site type** to **Site with server**, then [export the website](help:editing.publishing#website). See [building an API endpoint](help:code.endpoints) for the code.

For your own SvelteKit server hook, use `src/hooks.server.ts`. Follow the import paths in the project README. Combine the site’s hook with yours using SvelteKit’s `sequence(siteoriginHandle, yourHandle)` as the exported `handle`, with the site’s hook first. Remove the generated `src/hooks.server.js` if it is still present.

## Refresh a synced collection and publish its pages {#sync}

In **Content**, open the synced collection and choose **Sync now**. Studio brings in changes and updates the pages in the editor. Check the result and [publish the site again](help:editing.publishing#publish) or upload a fresh website export to update the live site.

To run this from a webhook or a build job without opening Studio, export an **Editable project** with **Published content only** off. That switch would disconnect the sources. Install dependencies as described in the project README.

1. Supply each secret as an environment variable. Use the name in capitals and change hyphens to underscores. For example, `${secret:contentful-token}` reads `CONTENTFUL_TOKEN`.
2. Run `npm run sync && npm run build`. The supplied sync command runs `scripts/sync-sources.mjs` for all sources. If you replaced the script or command, check what your version does first.
3. Deploy the new build to your host. Check the live pages.

Sync updates entries in `siteorigin/collections/`, pictures in `static/assets/` and the affected pages, collection indexes and archives. It also updates the sitemap, RSS feed, language model files and Markdown copies where the site provides them. New pictures use their full size until Studio opens the project and makes smaller copies.

## Publish scheduled entries from your own build job {#due}

A repository that Studio pushed with [scheduled posts turned on](help:publishing.git#scheduled) can add each post when its time comes. GitHub runs this for you. To run it yourself in another job, use this in the repository folder:

```sh
node scripts/sync-sources.mjs --due
```

It writes the pages of each entry whose time has come, and updates the lists, sitemap and feeds. Commit the changed files, then build and deploy. If nothing is due, it changes nothing. In a project that wasn’t pushed this way, it says that the website doesn’t publish its scheduled entries on its own.

## Recover from an interrupted or empty sync {#retry}

Run one sync at a time in a folder. If interrupted, run the same sync again to finish it. If a sync would replace or remove a generated file you changed by hand, it stops before writing. Save your changes elsewhere and resolve the conflict before trying again.

If a source sends no records, check its connection and filters first. When this would take existing entries down, **Sync now** asks first and the supplied command stops without writing. Only after confirming that you intend to remove those entries, use the source’s folder name from `siteorigin/sources/` to allow the empty result. For example, run `npm run sync -- --allow-empty=posts` for a source called `posts`.
