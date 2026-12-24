---
id: site.languages
title: Make a site in more than one language
summary: Add translated pages, link versions, show a language switcher and keep translations up to date.
aliases:
  - multilingual
  - translate my website
  - hreflang
  - language switcher
  - second language
  - localization
---

Each language version is a page of its own, linked to the others. You write or paste the translation. Studio keeps the versions connected and tells you when one falls behind.

## Translate a page into another language {#add}

For example, make a Spanish version of your English About page.

1. In **Pages**, open **Page options** for the page and choose **Add translation…**. **Add translation** in **Page settings**, under **Language**, does the same.
2. Choose the **Language**. Type a name, such as French, or a code, such as `fr-CA`.
3. Check the **Title** and **Address**. Studio suggests an address, such as `/fr/about/`.
4. Leave **Keep it out of the website until it is translated** on, unless the text is ready.
5. Choose **Add translation**.

The new page is a copy, still in the original language. Replace its words, then choose **Publish page** in its **Page options**. You can ask the assistant to translate the text, then read it before you publish. See [Edit with AI](help:ai.edit-with-ai).

A copy of a draft is always a draft, so step 4 isn’t shown for one.

If Studio refuses the address:

- **The language has a published Home of its own**: start the address with that page’s address, such as `/fr/`.
- **It is an old address kept working**: choose another, or remove [the redirect](help:site.redirects) first.

Each language can have one version of a page. If one exists, Studio names it.

## Link two pages that are translations of each other {#link}

If both pages already exist:

1. Open **Page settings** for the translated page, then **Language**. Set its **Page language**.
2. Choose **Link a translation** and pick the other page.

The button is missing while every other page is in the same language as this one, or in a language that one of its linked versions already has. Once it shows, a page that can’t be linked is listed with the reason.

To separate them, open the options beside the version and choose **Unlink translation**. Both pages stay. Linked versions tell search engines to show each visitor the right language.

## Show a language switcher to visitors {#switcher}

Open **Site settings**, **Site details**, then **Multiple languages**. There are two switches:

- **Language switcher in the header**: adds a link for each other language at the end of the header menu. It opens the translation of the current page, or that language’s home page if there is none.
- **Language selector**: shows a bar above the header on pages that have published translations.

Drafts are left out. If a language is missing, check that its page is published and linked, then publish the site again.

## Give each language its own menu and wording {#menus}

At first, every language shows the same header and footer. To translate them:

1. Open a page in the other language and select its header or footer.
2. At the top of the **Inspector**, choose the button to give that language its own, such as **Give French pages their own header**.
3. Edit the words and links in the copy. Its links already open the published French pages where they exist.

Only pages in that language show the copy. To go back, select it and choose **Use the shared header on French pages**.

Also check:

- The site’s name and search description for that language, in [Site details](help:site.details#name).
- Built-in words such as the menu button and form messages, in [Visitor text](help:site.visitor-text). Many languages have these already.
- The [not-found page](help:site.error-page#language).

## Check translations after a page changes {#review}

When you change one version, the others get a **Needs review** badge in **Pages**.

1. Open **Page options** for a flagged page and choose **Review translation**.
2. Open the version that changed to compare it. **Back to review** returns you.
3. Update the words that need it.
4. Choose **Mark up to date**. Studio then offers the next page waiting.

**Translation review** in Page settings lists the versions with these badges:

- **Changed**: this version changed after the page you have open was last updated.
- **Changed earlier**: it changed, and you have edited the open page since. The section’s heading then says **Edited here since**. Choose **Mark up to date** when you have finished.
- **Needs review**: this version is itself behind another one.
- **Edited since**: this version was edited after another one changed, but nobody has marked it up to date.

The badges are only for you. A page that needs review is still published. Project health lists every one that is waiting.
