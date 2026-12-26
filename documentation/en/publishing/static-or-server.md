---
id: publishing.static-or-server
title: Static site or site with server
summary: Learn which kind of site you have, what needs a server and which hosts can run it.
aliases:
  - site type
  - do I need a server
  - node.js server
  - static hosting
  - server side
  - deployment setting
---

A static site is a set of finished pages and files. A site with a server also runs code each time someone asks for certain pages. Most business sites, blogs and portfolios are static.

## What needs a server {#needs}

Your site needs one for:

- An API endpoint that works out its answer when it’s asked, such as one that uses a secret key.
- A page with code that reads each visitor’s request.
- A server hook, which is code that runs on every request.
- Studio’s built-in form handler. The exception is Cloudflare, which can run it for a static site if you choose that type yourself.

Contact forms that use a form service, galleries, menus, site search, a blog and visitor animations all work on a static site. So does a [Shopify store](help:site.shopify): products are built into pages, and you publish again to add pages for new ones.

An endpoint whose answer never changes can stay on a static site. In its code, add `export const prerender = true`.

## Choose or change the site type {#choose}

Studio normally picks for you from what the site contains. **Publish** shows **Site type** when your site needs a server, or when Studio’s pick has changed.

You can choose between **Static site** and **Site with server** yourself when [Developer mode](help:code.developer-mode) is on, or when the site is connected to a Shopify store. The same choice is under **Deployment** in Site settings. If the two differ, **Publish** offers a button that starts with **Set Deployment to**. You can’t change the type while the design is locked, the project is read-only or the AI is working.

You can’t choose **Static site** while a page or endpoint needs a server. Remove that code, or change it so it can be built ahead of time.

Studio remembers a separate host site for each type. When you change type, choose where the new one publishes. The site you published before stays online until you delete it at the host.

If some pages ask for a password, stay with a static site on Cloudflare, or export the server and run it yourself. A site with a server that you publish from Studio [leaves those pages open](help:publishing.choose-a-host#features).

## Where a site with a server can run {#hosts}

- **Cloudflare**: runs it as a Worker. Some Node.js features are missing there.
- **Netlify** and **Vercel**: run it as functions, which start when they’re needed.
- **Your own web server**: runs it as a [Node.js app in cPanel](help:publishing.web-server#node-app), with Node.js 22.17.0 or newer.
- **Any other Node.js host**: [export the server](help:publishing.export#node-server) and start it yourself.

The first publish with a server takes longer, because Studio adds the host’s build tools. Content pages are still built ahead of time, so they stay fast.

Check your plan too. Hosts can limit or charge for server requests even when static files are free.
