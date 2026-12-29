---
id: components.foundation
title: Foundation theme reference, start here
summary: What the Foundation theme contains, the options its sections share, and its page layouts, patterns, site kits and style variations.
aliases:
  - foundation theme
  - list of sections
  - which sections are there
  - theme section reference
  - page templates
---

Foundation is one of SiteOrigin's themes, made for service businesses, studios and personal sites. If your site uses another theme, its sections have their own names and settings, and these pages don't describe them. Open **Insert** to see what your theme has.

A later release of Foundation can add or change sections, and **Insert** shows what yours has. Your site keeps its release until you [update it](help:styles.theme-updates).

## Find a Foundation section by what it does {#index}

Each group has its own reference:

- [Heroes and content sections](help:components.foundation-content): page openings, services, features, tabs, steps, events, text, tables, posts and site search.
- [Proof, pricing and contact sections](help:components.foundation-business): logos, figures, testimonials, team, prices, questions, calls to action, contact details, opening hours and forms.
- [Media sections, layout sections and blocks](help:components.foundation-blocks): pictures, before and after comparisons, video, audio, maps, embeds, empty sections, and the cards and checklists that go inside columns.
- [Shop sections and blocks](help:components.foundation-shop): products and collections from a Shopify store.

The shared header and footer are covered in [header and footer](help:site.header-and-footer).

A section goes straight onto a page. A block goes inside a column, a grid cell or a slot. Everything in Foundation is written in code, so you change its content, options and styles in the **Inspector**. To change how one is built, [make it your own](help:components.theme-sections).

## Fields and options most Foundation sections share {#shared}

- **Eyebrow**: a short line above the heading.
- **Heading** and **Supporting text**: leave either empty to hide it.
- **Heading level**: where the heading sits in the page's outline, for screen readers. It doesn't change how it looks. Heroes, **Page introduction** and **Product details** start at Heading 1, other sections at Heading 2, and blocks and **Product card** at Heading 3. Use Heading 1 once on a page. In a section with cards or rows, it [sets their titles too](help:components.foundation#heading-levels).
- **Tone**: the section's colors. Most offer **Default**, **Soft background** and **Dark**.
- A label and a link for each button. A button needs both.

The words and links are under **Content**. **Tone** is under **Design** with any other options. The references list only what a section adds to these. A number such as "up to 12" is the most items its list can hold.

You can also style parts of a section, such as its heading or cards. See [style one part](help:design.style).

## Why can't I set a card title's heading level? {#heading-levels}

In a section with cards, rows or people, the section's **Heading level** sets the level of their titles too. They usually sit one level below the section's own heading, so a section at Heading 2 has card titles at Heading 3. Heading 6 is the lowest. The look stays the same.

Select the section and open **Content**. Under **Heading level**, **Headings it sets** lists the section's heading and its card titles with the level each has. Point at the field to see them marked on the page. A warning shows there if the page gets a second Heading 1 or a level is skipped, with the level to choose instead.

If you select a card's title, the **Inspector** shows its level and says **Set in** and the section's name. You can't change it there. Choose the **Change in** button, which names the section, to go to the setting. **Back to**, with the title's words, returns you. See [headings and accessibility](help:health.accessibility#headings).

## Change how two columns share the width {#widths}

Many Foundation sections put a heading, some words or a picture beside something else. You choose how much of the width each side takes.

1. Select the section on the page, at a screen size where the two sides sit next to each other.
2. Drag the divider between them. With the keyboard, move focus to the divider, press the left or right arrow key, then press Enter to save. Escape puts it back.

The same setting is a slider. Select the part of the section that holds both sides, often called **Container**, and open **Layout** under **Style**. The slider is named after the side it measures, such as **Heading width** or **Picture width**, and usually counts in twelfths of the width. Buttons below it set common sizes, and **Reset** puts it back to the theme's own.

It is saved for the screen size you are editing, like any other style. See [screen sizes](help:editing.screen-sizes). The divider shows only while the two sides are next to each other. A few sections have the slider alone.

## Foundation page layouts for a new page {#page-layouts}

A page layout fills a new page with sections and sample content. Choose one when you [add a page](help:editing.pages).

- **Page introduction**: the title alone, ready for your own sections.
- **Home: studio**, **Home: centred** and **Home: product**: three different home pages.
- **Landing page**: one offer. It leaves out the shared header.
- **Services** and **Single service**: everything you do, or one service in detail.
- **How we work** and **Before a visit**: who does what, and what to have ready.
- **About**, **About: a letter** and **Team**: who you are.
- **Portfolio**: your projects.
- **Pricing** and **Questions**: your prices, and the questions people ask.
- **Contact**, **Contact: visit us** and **Contact: a letter**: ways to reach you.
- **Blog**: the latest posts.
- **Policy**: key points and a text, for privacy or terms.

Look at each layout's picture to see how it is arranged.

## Foundation patterns: ready-made groups of sections {#patterns}

A pattern adds a ready-made part of a page, with sample content. Find them under **Patterns** in **Insert**. After that, what it added is yours to change, move or delete.

- **Hero with logos**, **Hero with numbers** and **Floor plan**, which opens a page beside a drawing of a house.
- **Services and a call to action**, **Process and a call to action** and **Questions and a call to action**.
- **Story and numbers** and **Team and story**.
- **Latest posts**, from your blog.
- **Testimonial band** and **Closing call to action**.
- **Numbers and logos** and **Gallery and a quote**.
- **Pricing and questions** and **Contact details and form**.
- **Facts beside a callout**: key facts with a next step.
- **Newsletter sign-up**: a sign-up form in a section of its own.

A form still has to be connected before it can send. See [set up a contact form](help:editing.contact-form).

## Foundation site kits and color variations {#kits}

A site kit is a set of pages with a menu, for starting a site:

- **Business**: Home, First visit, One room, Whole house, About and Contact.
- **Studio**: Home, Work, Light study, Process, About, Open studio and Contact, for a portfolio. It starts with the Dusk colors.
- **Journal**: Home, At home, About, Write for us and Contact, with a collection of articles. It starts with the Harbour colors.

A style variation changes the site's colors, heading sizes, corners, borders and shadows, and some of its spacing. Monochrome and Harbour change the heading font too. It leaves the content of your pages alone. Find these under **Style variations** in **Site styles**:

- **Night**: light text on deep green-black, with mint buttons.
- **Dusk**: light text on evening blue, with lamplight yellow buttons.
- **Terracotta**: plaster pink with fired-clay brown, and tight corners.
- **Monochrome**: white and black, with sans-serif headings, square pictures and no shadows.
- **Harbour**: pale blue and navy, with a softer serif for headings.

For a collection such as a blog, Foundation has four [layouts](help:content.layouts). **Article** and **Notebook page** are for an entry's own page. **Index** and **Open notebook** are for the page that lists the entries.
