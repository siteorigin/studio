---
id: start.glossary
title: Words Studio uses
summary: Short definitions of the terms in Studio, from alt text to workspace.
aliases:
  - glossary
  - terminology
  - what does it mean
  - definitions
  - jargon
  - vocabulary
---

## Words for the parts of a page {#page-words}

- **Page**: one address on your website, such as Home or Contact.
- **Section**: a full-width band of a page, such as a banner or a price list. Pages are built from sections.
- **Element**: a single thing on a page, such as a heading, a picture or a button.
- **Stack**: an element that holds others in a row or column.
- **Component**: a reusable piece with settings of its own. [Components](help:components.overview).
- **Placement**: one use of a component on a page. Changing the component changes every placement.
- **Slot**: a place inside a component where you can put other things.
- **Property**: a setting of a component, such as its heading or picture.
- **Pattern**: a ready-made arrangement of sections or elements you can insert and then change freely.
- **Layer**: a row in the **Layers** panel. Each section and element is one.

## Words for the look of a site {#style-words}

- **Theme**: the package your site’s design comes from, with its sections, styles and designs.
- **Design**: a finished set of pages made with a theme, which you can start a project from. Some screens call it a site kit.
- **Site styles**: colors, fonts and spacing for the whole site.
- **Token**: a named style value, such as a brand color, that many places share. Change it once and they all change.
- **Palette**: the set of colors a site uses.
- **Tone**: a choice of background and matching colors that some sections offer.
- **Breakpoint**: a screen width at which a page’s layout can change, for tablets or phones.
- **Dark colors**: a second version of the site’s colors, shown to visitors whose device is set to dark, or who choose it with a switch.

## Words for content {#content-words}

- **Collection**: a set of similar items, such as blog posts, events or team members. [Collections](help:editing.collections).
- **Entry**: one item in a collection, such as one post.
- **Field**: one piece of information in an entry, such as its date or price.
- **Slug**: the last part of a page or entry’s address, such as `about-us`.
- **Draft**: a page or entry visitors can’t see yet.
- **Alt text**: a description of a picture, for people who can’t see it and for search engines.
- **Asset**: a picture, font, document or other file in the project.
- **Source**: a place outside the project that a collection’s content comes from, such as a CMS or a spreadsheet.
- **Sample content**: words, pictures and contact details that came with the design, to be replaced with yours.

## What the publishing terms mean {#publishing-words}

- **Project**: the folder on your computer that holds everything in one website.
- **Host**: the company or server that visitors’ browsers load your pages from.
- **Publish**: build the pages and send them to your host.
- **Export**: build the finished files, or a copy of the project, on your computer.
- **Deployment**: one published version of the site at a host.
- **Domain**: a web address you own, such as `example.com`.
- **DNS**: the settings that send visitors from your address to your host.
- **HTTPS**: the secure form of a web address. Most hosts turn it on for you.
- **Static site**: one made of finished files, which any host can serve.
- **Server**: a program at the host that runs code for each visit. Only some features need one.
- **Redirect**: a rule that sends visitors from an old address to a new one.
- **Environment variable**: a value, often a secret, kept at the host instead of in the published files.

## Words for undoing, versions and backups {#history-words}

- **Undo**: take back your last change. A project remembers the last 100.
- **Saved version**: a copy of the site at one moment, which you can name and restore.
- **Backup**: a copy of the project kept somewhere else, in case the original is lost.
- **Git snapshot**: a saved version also kept in Git, a tool for tracking files.
- **Project health**: the list of problems and warnings Studio found in the project.
- **Read-only**: open to look at, but not to change. [Why a project is read-only](help:start.projects#read-only).
- **Trust**: your decision to let a project’s code run on your computer. [Trusting a project](help:start.projects#trust).

## Words for AI and working together {#together-words}

- **Model**: the AI that answers. It can run at a provider or on your computer.
- **Provider**: a company whose models you use with your own key, such as OpenAI or Anthropic.
- **API key**: a private code that lets Studio use your account with a service.
- **Studio One**: SiteOrigin’s own models, which run on your computer.
- **Branch**: a separate conversation and design that starts from the one you have. While it is on the canvas, **Publish** and **Export** use the branch’s design. [Which branch am I editing?](help:ai.branches-and-variations#current-branch)
- **Variations**: several designs of the same thing, to compare side by side.
- **Live session**: working in one project at the same time as other people.
- **Host**, in a live session: the person whose computer holds the project. Everyone else is a guest.
- **Relay**: the service that passes a live session between the people in it.
- **Viewer**, **Copy editor** and **Collaborator**: what a guest in a live session may do. [Live roles](help:together.live-roles).
- **Author** and **Client**: names in **View as**. Author is your own editor. Client is what someone sees when the design is locked.
- **Content mode**: a project whose design is locked, so only its words, pictures, search details and entries can change.
- **Handover**: giving the editable project to its owner.

## Words you may meet in Developer mode {#code-words}

- **Developer mode**: a switch in **App settings** that shows code tools.
- **Svelte**: the language components are written in.
- **Code component**: a component written as code.
- **Code workspace**: the screen where you see and open the project’s code files.
- **Package**: code by someone else that a project can use, from the npm registry.
- **Endpoint**: an address on your site that runs code instead of showing a page.
- **Build**: turning the project into the finished website.
