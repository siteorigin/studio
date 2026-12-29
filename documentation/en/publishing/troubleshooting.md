---
id: publishing.troubleshooting
title: Fix a website that won’t publish
summary: Clear what stops a publish, understand build and host errors, and find out what is live.
aliases:
  - publish failed
  - publishing error
  - build failed
  - changes not showing
  - publish button disabled
  - old version still showing
---

When a publish to Cloudflare, Netlify or Vercel fails before it finishes, your live site stays as it was. On your own web server, [part of the new version may be there](help:publishing.web-server-errors#upload). Read the message first: it usually names the page, file or setting to change.

## Studio won’t let me publish yet {#blocked}

Some things must be settled first:

- **A change isn’t saved**: save or discard it.
- **The AI is making changes or waiting for your answer**: wait for it to finish, answer it, or stop it.
- **A file changed outside Studio**: open **Project health** and choose which version to keep.
- **The project is read-only**: read the notice in the editor for the reason.
- **You’re using View as, or you’re a guest in a live session**: go [back to Author](help:together.content-mode#view-as). In a session, only the host can publish.
- **The site needs a server**: choose **Site with server**, or [remove what needs it](help:publishing.static-or-server#needs).
- **The website tools are being set up**: wait. The first time can take a few minutes and needs a connection.
- **A page links to a draft or a scheduled post**: publish it, change the link or remove it. For a scheduled post, you can also wait for its time.
- **A link goes to a section that’s gone**: choose another section for the link.
- **The demo shop is still connected**: connect your own store, or allow the demo products if the site is itself a demo.
- **Another change is under way at the host**: wait for the publish, preview, domain or variable to finish.
- **A password is needed**: set one under **Site visibility** if the site or a page asks for it. Some hosts [can’t check a password](help:publishing.choose-a-host#features).
- **You’re offline**: publishing needs a connection. You can still work and [export files](help:publishing.export).

## Which publishing warnings can I ignore? {#warnings}

**Before you publish** lists things worth checking. After your first publish it’s called **Worth checking on your website**. These checks don’t prevent publishing, but some affect visitors.

Fix these before customers visit:

- Forms that can’t send messages.
- Sample phone numbers, email addresses and other example details. Choose **Replace everywhere…**, or **Keep it** if it’s real.
- Payment links that lead nowhere or are in test mode.
- Shop sections with no store connected.
- A component that uses an address on this computer.
- Protected pages the host can’t ask a password for. They go online [open to anyone](help:publishing.choose-a-host#features).
- Site search that can’t work yet.
- Buttons that call an API on a static site, which has no server to answer.

Items under **Optional** can wait. They include open to-do tasks, pinned notes, search suggestions, a synced collection whose last sync failed, and a header notice past its end date. Look at the last two first: visitors get the entries from the earlier sync, and still see the notice.

## The website build failed {#build-failed}

Building turns your project into the finished website. It stops when a page can’t be made correctly.

1. Read the page, component or link named in the message.
2. Choose the button beside the message, if there is one, to go to the problem.
3. Fix it and publish again.

Common causes:

- **A link or redirect to a missing section**: choose a section that exists.
- **A page shows an error in place of its content**: look at the custom code component named first.
- **A file is missing**: open **Assets** and locate it.
- **A photo’s location can’t be removed**: replace it with a JPEG, PNG or WebP copy.
- **Head code links outside the website’s address**: this can happen when the **Public URL** ends in a folder, such as `/shop`. Studio doesn’t add the folder to addresses you type in **Head code**. Change the address to the one in the message.
- **Part of the site needs a server**: see [what needs a server](help:publishing.static-or-server#needs).
- **Your own file takes the place of Studio’s rules**: rename or remove the file named, such as `_redirects`.

If you can’t find the cause, choose **Copy details** and send the report to your developer or support. If the failure started after a recent edit, undo that edit and try again.

## A file in the project stops the publish {#files}

These come from files or code someone added to the project. If you don’t know the file, ask your developer before you delete it.

- **A file is at the address of a draft, or copies it**: move or remove the file named in the message, or it would publish the draft.
- **A file is at an old address that redirects**: remove or rename the file, or remove the redirect.
- **The website has its own `.htaccess`, `_redirects` or `404.html`**: delete or rename it so Studio can write its own.
- **A button calls an endpoint that doesn’t exist**: choose another in the **Inspector**, under **When clicked**.
- **A code component’s file was deleted**: put it back, or remove the component in **Project health**.
- **A private file would be published**: remove what puts the key or credential there.
- **A package address holds a password or token**: install the package from an address without one.
- **There are too many files**: Studio can upload a built website of up to 20,000 files. Remove files the site doesn’t use.
- **A file unpacks to more than 64 MB**: this is a compressed file ending in `.gz` or `.br`, too large for Studio to search for your saved keys and passwords. Remove it, then publish again. To offer it as a download, keep it on another service and link to it.
- **Part of the server build is missing**: publish again. If it repeats, look at any changes to the project’s build settings.
- **A script changed the copy of the project**: correct the [publish script](help:publishing.troubleshooting#scripts), so that it doesn’t move files or add links.

## Uploading stopped or the host refused it {#host-errors}

- **The host refused the sign-in or token**: choose **Sign in again** or **Replace token**.
- **The host needs more permission**: choose the button starting with **Allow**, then publish again.
- **The site was deleted at the host**: choose another site or create one.
- **The project changed after the checks**: publish again.
- **A plan or allowance ran out**: check your plan at the host.
- **The host is limiting requests**: wait a minute, then try again.
- **The connection dropped**: check your internet connection and publish again.

For errors from one host, see [Cloudflare](help:publishing.cloudflare#limits), [Netlify](help:publishing.netlify#limits), [Vercel](help:publishing.vercel#limits), [your own web server](help:publishing.web-server-errors), [Git](help:publishing.git#errors) or [domains](help:publishing.domains#errors). For sign-in problems, see [tokens and sign-in](help:publishing.choose-a-host#signin-errors).

You can choose **Cancel publish** until the last stage. At Cloudflare, Netlify and Vercel, the live site then stays unchanged. On your own web server, some new files may already be in place, so publish again to finish.

## Studio asks before it replaces the live site {#replaced}

The host is serving a version that this project didn’t publish. This happens when someone published from another computer, or rolled the site back at the host.

1. From the toolbar, choose **Review live site** to open **Publish**. Then choose **Open live site**, if it’s offered, and look at what is there.
2. If another person published it, ask them first. Their work may not be in your copy of the project.
3. Choose **Replace live site** to publish yours, or **Keep live site** to leave it.

## Studio can’t tell whether the publish finished {#unsure}

Sometimes the connection drops after the host has the files. Studio then says **We couldn’t confirm your changes are live.**, or that the host may or may not have the new version.

1. Choose **Check what’s live**. If you published from the toolbar, choose **View details** first. Studio asks the host and tells you what it found.
2. If your publish is live, you’re done. Studio records it.
3. If the version from before is still there, wait a minute and check again. The host may still be finishing.
4. If it still hasn’t changed, publish again.

If the host serves a version Studio doesn’t recognize, open the live site and look. Publishing again asks before it replaces that version.

A web server can’t be asked. Open the site, then publish again to finish the upload. If Studio says the project could not record a publish, the site is live and nothing is lost. The next publish may ask before it replaces it.

## My changes aren’t on the live site {#not-showing}

1. Check that your changes are on the canvas. If they went when you opened another chat, [bring the newer design back](help:ai.chat#chat-design) first, then publish.
2. Look at the site status in the toolbar. If it says **Edits waiting**, choose **Publish changes**.
3. Check that the page or post is published, not a draft. A scheduled post appears with the first publish after its time.
4. Choose **Open live site** in Studio, so you look at the address it publishes to. An old domain may still lead to another host.
5. Reload the page, or open it in a private window. Your browser may be showing a saved copy.
6. Look for **Later edits are missing.** in the result. It means you saved something while the site was being built.

If Studio says the live site is already up to date but you changed a setting at the host, choose **Publish anyway**. If you published from the toolbar, choose **View details** first to find it.

## Published, but a check found a problem {#checks}

After some publishes, Studio opens the live site as a visitor would. The new version is already online when you see this message, and the toolbar says **Live, check failed**. Open that status to read the problem, then choose **Open live site**.

Studio checks:

- **A site with a server**: that a page loads, a missing address shows the not-found page, an old address redirects and an API endpoint answers.
- **A site that is Password protected as a whole**: that it asks for the password. If only some pages need one, open them yourself in a private window.
- **A static site on Netlify**: that visitors aren’t asked to sign in to Netlify.

It doesn’t check other static sites, including those on a web server. Open those yourself.

What to do:

- **A page didn’t load**: wait a minute, then choose **Publish again**. New sites can take time to start.
- **It may be open to anyone**: turn on the host’s protection for the live address now. See [Netlify](help:publishing.netlify#password) or [Vercel](help:publishing.vercel#password).
- **Visitors are asked to sign in**: make the site public at the host.
- **The server gives an error**: check the site’s [variables](help:publishing.variables) and the host’s log.
- **An old address doesn’t redirect**: check that no page, file or endpoint uses that address.

Studio also checks the home page after a rollback. If visitors see a broken site, [roll back](help:publishing.previews-and-rollback) while you fix it.

## Studio asks for my website’s address, or says it differs {#address}

The **Public URL** in Site settings is the address that search results, shared links and the sitemap use. If it is empty when you publish, Studio fills it in from the host, unless the design is locked.

**What is this website’s address?** appears when the host has no address to give. Enter it and choose **Save and publish**, or choose **Publish without it**. You can set it later and publish again.

**The website has no Public URL yet.** appears instead when the design is locked, even if the host has an address. Choose **Publish without it**, or [unlock the design](help:together.content-mode#unlock) with **Unlock design editing** and set the address first.

If Studio asks **Use** an address **as your website’s address?**, the host serves the site at one address and your Public URL names another.

- Choose the button starting with **Use** to change the Public URL to the live address. Then publish, so your live pages use it.
- Choose the button starting with **Keep** if your own domain will lead to this site, but isn’t connected yet. **Review it again** brings the question back.

If only the folder at the end differs, such as `/shop`, Studio won’t publish until the two agree, because the pages would load without their styles and links. Use the live address, or export the site and put it in that folder yourself.

For your own server, see [when the addresses don’t match](help:publishing.web-server-errors#address).

## Run a script before or after publishing {#scripts}

This is for developers. With [Developer mode](help:code.developer-mode) on, open **Publish scripts** in **Publish**. Add scripts from the project’s `package.json` under **Before publishing** or **After publishing**, up to eight in each.

Scripts under **Before publishing** run after Studio has built the website, and before it checks and uploads it. Those under **After publishing** run once the host has the new version.

They run in a copy of the project, in the order listed. Use the arrow button, **Run earlier**, to move one up. What a script writes stays in that copy. A script that runs for more than two minutes, or prints more than 1 MB, is stopped. If one fails before publishing, the publish stops and the live site stays as it was. If one fails afterward, the new version is already live and the scripts after it still run.

If a script stops your publish, read its output in the result. Fix the script, or choose **Remove** to take it off the list. **Not in package.json** means the script was renamed or deleted.

Turning Developer mode off keeps your choices, but the scripts don’t run. They don’t run for test sites or for [Git publishing](help:publishing.git) either.

## Tell a publish script what is being published {#script-variables}

Studio gives each [publish script](help:publishing.troubleshooting#scripts) these environment variables:

- `SITEORIGIN_PUBLISH_ENV`: `production` for the live site, or `preview` for a preview.
- `SITEORIGIN_PUBLISH_DESTINATION`: the host and its site, such as `netlify:bookshop`.
- `SITEORIGIN_PUBLISH_URL`: the published address. Only scripts that run after publishing get it.

Scripts under **After publishing** run only when a new version goes live, not for a preview or when the live site is already up to date. Scripts under **Before publishing** run for previews too. If one makes something different for `production` than it did for `preview`, **Publish preview live** stops, because the result wouldn’t be what you checked. Publish the site itself instead, or make the script give the same result for both.
