---
id: seo.crawlers-and-ai
title: Control crawlers, AI bots and site verification
summary: Decide which search engines and AI services may read the site, publish llms.txt, and verify it with Google and Bing.
aliases:
  - robots.txt
  - llms.txt
  - block AI bots
  - GPTBot
  - ClaudeBot
  - AI training opt out
  - Google Search Console
  - Bing Webmaster Tools
---

A crawler is a program that reads websites, for a search engine or an AI service. The settings here are in **Site settings**, under **Visibility**. They reach the live site when you publish.

## Block AI training on your content {#crawler-policy}

Open **Site settings**, **Visibility**, **Crawlers** and choose a **Crawler policy**:

- **Allow search and AI**: every crawler may read the site. This is the default.
- **Allow AI search and citations, block AI training**: AI services may find and cite your pages, but are asked not to train on them.
- **Traditional search engines only**: search engines such as Google and Bing may read the site, and AI crawlers may not.
- **Custom**: set each group, or each crawler, yourself.

**Ask AI services not to train on pages** adds the same request to every page. It is on with the policies that block AI training. Once you turn it on or off yourself, your choice stays when you change the policy.

These are requests in a public file called `robots.txt`. Well-behaved crawlers follow them, but nothing forces a crawler to. To keep content private, use [a password](help:site.visibility-and-passwords).

## Allow or block one crawler {#custom-crawlers}

Choose **Custom** as the crawler policy. **Starts from** sets the policy it builds on. For each group, choose **Use preset**, **Allow** or **Block**. A crawler follows its group until you choose **Allow** or **Block** for it alone:

- **Search engines**: Googlebot, Bingbot, DuckDuckBot, Applebot.
- **AI search**: OAI-SearchBot, Claude-SearchBot, PerplexityBot. They find pages to cite in answers.
- **AI assistants**: ChatGPT-User, Claude-User, Perplexity-User. They open a page when someone asks about it.
- **AI training**: GPTBot, ClaudeBot, Google-Extended, Applebot-Extended, CCBot, Bytespider, Meta-ExternalAgent.

To block a crawler that isn't listed, write its name under **Also block**, one on each line. You can name up to 64 crawlers in all, counting both these and any listed crawler you gave a choice of its own.

Blocking a search engine takes the site out of its reach, so Project health warns you when a custom choice does that. The line under **Starts from** lists your changes, and **Reset** beside a group or crawler undoes that one.

## Keep crawlers out of a folder {#closed-paths}

Closed paths are part of the **Custom** policy. In **Crawlers**, set **Crawler policy** to **Custom**. Then, under **Closed paths**, choose a kind, enter the path and choose **Add**:

- **Folder and everything inside**: such as `/private/`.
- **Exact page**: one address only.
- **Starts with**, **Ends with** or **Contains**: such as every address ending `.pdf`.
- **robots.txt pattern**: a pattern in the file's own syntax.

Studio shows how many pages the path closes. **Matches no page of the site** usually means a typing mistake. You can add up to 64 paths. If a project edited outside Studio holds more, choose **Remove all** and add back the ones you need. If you go back to another policy, your closed paths and your choices for each crawler are cleared.

Use this for areas not worth crawling. To take a page out of search results, use [Hide from search engines](help:seo.pages-and-entries#hide) and leave its path open, so crawlers can read that request.

**robots.txt preview** shows the whole file. If your site lives in a folder of a domain, crawlers read only the file at the domain's root, so copy the lines into that one. A crawler named in your lines then follows only its own group, and no longer the domain's general rules. Copy the domain's rules for that crawler into each group you add, or areas the domain keeps closed become open to it.

## A crawler name or path isn't accepted {#not-accepted}

Under **Also block**:

- Write the name alone, such as `GPTBot`, with no `User-agent:`, spaces or version number. Letters, hyphens and underscores are allowed, up to 128 characters.
- A crawler that already has a row is refused. Choose **Block** on its row.
- `*` means every crawler and is refused. Close a path to all of them, or [hide the site](help:site.visibility-and-passwords).

Under **Closed paths**:

- Leave out the domain and anything after a `#`.
- **Ends with** and **Contains** take plain text, such as `.pdf`. For the other kinds in plain words, Studio adds the first `/` and writes spaces correctly.
- A **robots.txt pattern** must start with one `/`. Write a space in it as `%20`.
- Write a percent sign as `%25` in every kind.
- For an address with a `?`, choose **Starts with** and not **Folder and everything inside**.
- In a **robots.txt pattern**, `*` stands for any characters. `$` may only come last, and marks where the address ends.
- A path can be up to 1,600 characters. Letters with accents, and letters of other alphabets, count as several.

A path that is **closed already** needs no second rule. If Studio says some pages are hidden from search engines already, remove the path. Crawlers have to open those pages to read that request.

## Publish an llms.txt file for AI tools {#llms-txt}

Some AI tools look for a short index of a site at `/llms.txt`. The settings are in **Site settings**, **Visibility**, **AI agents**:

- **Page index for AI tools**: writes `llms.txt`, a list of your pages and posts with their descriptions. It starts on, unless your crawler policy blocks all AI search and assistants. **Index summary** is the text at its top. It can be up to 320 characters. Left empty, it is the site's description.
- **All page text in one file**: writes `llms-full.txt`, with the text of every listed page. Off to start.
- **Text copy of each page**: writes a Markdown copy, a plain text version, beside each page, without the header and footer. Off to start.

Each of the three works on its own, whether or not the others are on.

Pages that are drafts, hidden from search or password protected are left out. So are pages under a path closed in **Crawlers**, and pages whose **Canonical URL** names another address. **The file as written** shows the result, with a button beside it to copy the text. Its links have no domain until the site has a [public URL](help:seo.overview#public-url). Nothing is written while the whole site is hidden from search engines.

## Let browser assistants use forms and search {#webmcp}

Some browsers have an AI assistant that can act on a page. Turn on **Forms and search for browser assistants** in **AI agents** to let one search your site, or fill in a contact or signup form for the visitor.

The visitor still checks the form and sends it. A form that can’t send isn’t offered, and a copy of a theme’s form with edited code may not be. You can [name and describe each form](help:site.forms-reference#agents). The setting is off to start. It uses a new standard called WebMCP that few browsers support, and it changes nothing for other visitors.

## Verify the site with Google Search Console {#verification}

Verifying proves the website is yours, so Google or Bing will show you its search reports.

1. In Google Search Console or Bing Webmaster Tools, add your site and choose to verify with an HTML tag. In Google Search Console, add it as a URL prefix.
2. Copy the code, or the whole `<meta>` tag.
3. In Studio, open **Site settings**, **Visibility**, **Search engine verification** and paste it beside that service's name.
4. Publish the site.
5. Go back to the service and choose its verify button.

Leave the code in place afterward, because the service checks again from time to time.

If Studio doesn't accept the text:

- **It is a DNS record**: you copied the code for a different method. Choose the HTML tag method, or add that record where you manage your domain.
- **It is another service's tag**: paste it beside that service's name.
- **It is not a code**: copy only the code, or one whole tag with nothing before or after it.

If verification fails, open the live site and make sure your latest publish has finished.
