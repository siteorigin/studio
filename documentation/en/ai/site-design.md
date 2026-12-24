---
id: ai.site-design
title: Plan and design a site with AI
summary: Find a starting design by describing your business, replace its sample words, and work from an existing website.
aliases:
  - AI website builder
  - build a website with AI
  - design ideas
  - copy a website
  - rebuild my old site
  - clone a site
  - Personalize with AI
---

The assistant can help before you have a design, when you first open one, and when you're replacing a website you already have.

## Describe your business and get design suggestions {#finder}

The **Ask AI** panel on the Welcome screen suggests designs to start from. It uses your own OpenAI or Anthropic key or a model server you've connected. Studio One can't do this job.

1. Describe the site: "A plumber in a small town, with services and a way to ask for a quote". A message can be up to 4,000 characters.
2. Look through the designs it suggests, and reply to refine them: "Something warmer, with room for photos".
3. Choose one to preview it and start a project.

You can also ask how to do something in Studio, or ask it to find and open one of your recent projects. To find one, it sends the names of recent projects, and sometimes the start of their descriptions, to the model you're using. With an OpenAI or Anthropic key, that is the provider.

The panel's model menu changes the model for this conversation. **Clear conversation** starts again. A reply in progress stops if you open a project, change the AI settings or turn AI features off.

If it says the model kept searching without answering, ask again in more words. If a reply was cut short or the model declined, choose to try again or word it another way.

When you create a project from a suggestion, **Bring your site brief** carries over what you said about the site's purpose and audience. It fills in **Personalize with AI** and goes with your first message to the assistant. Turn it off if you don't want that. If you leave it on, a **Site brief** chip shows under the message box in the chat. Remove the chip before you send your first message to leave the brief out.

## Replace a design's sample text with your own words {#personalize}

A new project comes with sample words. **Personalize with AI** rewrites them for your business. It runs on [Studio One](help:editing.offline-editor), so nothing is sent online. If Studio One isn't ready, the card or command says what to do first.

1. On the card on your new project's home page, choose **Start**. If you brought your site brief, the questions show at once with your answers filled in.
2. Answer **What do you do, for whom, and where?** and **What should visitors do next?** Give real details. Each answer can be up to 400 characters.
3. If you like, open **Contact details (optional)**, which is there when the whole site can be rewritten. Studio puts these into **Site details** itself, and the AI never sees them. If you've since changed a detail in **Site details**, that newer one is kept, and a note beside the field offers to use yours instead.
4. Choose **Personalize my site**. For only the top of the home page, choose **Home page opening only**. Some designs offer only **Draft my home page**, which writes the opening.

**Personalize my site** leaves sections you've already changed as they are. Afterward, choose **Review sample content** to find anything still left from the design, such as sample prices or names, and **Preview your site** to read it through. **Undo** takes the whole draft back.

**Closing the card clears your answers** and stops a draft that's being written. While the AI writes the whole site, you can edit but don't rename the site. While it writes only the opening, don't change anything in the project. Otherwise the draft is dropped and you have to try again.

If you closed the card, press **Cmd+K** (Ctrl+K on Windows and Linux) and choose **Personalize with AI…**. It's there while sample words are left.

## Have the assistant read an existing web page {#web-page}

The assistant can look at a page of your current website and use what is on it. Put the page's full address in your message: "Use the text from https://example.com/about for our About page". The assistant can read:

- **the content**: its title, headings, links, picture addresses and words
- **the design**: its colors, fonts, text sizes, header, sections and buttons

Limits:

- It reads only addresses you wrote yourself, and links on those pages to the same site.
- The page has to be public. It can't read one that needs a sign-in, or an address on your computer or private network.
- A page can be up to 4 MB, and one request can read up to 40 pages and study the design of two.
- Text that a page builds with scripts may be missing from what it reads.

Reading a page changes nothing on your site or on that one. Use words and pictures only if you have the right to. Ask for a design that takes ideas from another business's website, not a copy of it.

## Rebuild a website you already have {#rebuild}

The assistant can help you redo an old website, several pages at a time.

1. Choose **Whole site** beside **Edit**, or start in **Ask**.
2. Give the site's address and ask for a list first: "Map the pages on https://example.com and suggest which to keep".
3. The assistant finds pages from the site's menu and sitemap. Say what to leave out, such as old news or a forum.
4. Rebuild a few pages at a time and check each one.
5. Ask it to add redirects from old addresses that change, so existing links keep working.

If you can export the site, an import is faster and more exact than rebuilding from its pages. See [Import from WordPress](help:importing.wordpress), [Move from another website builder](help:importing.other-sites) and [Import a website folder](help:importing.website-folder).

## Get ideas for a redesign before changing anything {#ideas}

In **Ask**, try "What makes this home page hard to scan?" or "Suggest three design directions for this site". The assistant can show directions as cards that you try on separate copies. See [ask for design directions](help:ai.branches-and-variations#directions).

To steer the result, say who the site is for, name a site you like by its address, and say which parts to keep. When you've chosen, save the decisions that should last, such as tone and audience, in [working notes](help:ai.context-and-attachments#working-notes).
