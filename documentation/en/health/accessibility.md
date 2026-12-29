---
id: health.accessibility
title: Make the website accessible
summary: What Studio does for keyboard and screen reader users, what it checks, and what only you can check.
aliases:
  - a11y
  - WCAG
  - ADA compliance
  - color contrast checker
  - skip link
  - heading structure
  - reduced motion
---

An accessible website works for people who use a keyboard, a screen reader or larger text, or who find low contrast or movement hard. Studio builds in part of this and checks more of it, but your words and design choices matter as much.

## What every website includes {#built-in}

You don't have to turn any of this on:

- A **Skip to content** link. It is the first thing a keyboard user reaches, and jumps past the header. You can change its words in [visitor text](help:site.visitor-text).
- The language of each page, so a screen reader pronounces it correctly.
- Real page structure: one main area, with the header and footer apart from it, and real links, buttons, lists and headings.
- Studio's own animations, which stay still for visitors who ask their device to reduce motion.
- Names for the controls Studio writes, such as menu, carousel and video buttons. They are ready in English, Spanish, French, German, Portuguese, Italian, Dutch, Japanese, Korean, Chinese, Arabic and Hebrew. On a page in another language they are in English until you write your own in visitor text.

Code components, custom HTML and embedded content from other sites are as accessible as their authors made them.

## Check the heading outline of a page {#headings}

Screen reader users often move through a page by its headings, so the levels should read like a table of contents.

Open **Layers** and choose the **Headings** tab. It lists each heading with its level, H1 to H6, including those in the shared header and footer. A line at the top says whether the outline is sound, and **Go to warning**, or **Go to first warning** when there are several, leads to the first fault.

- Have one Heading 1, the title of the page.
- Start each section with a Heading 2, and use Heading 3 for parts within it.
- Don't skip from Heading 2 to Heading 4.

Choose a heading to select it on the page. Unless the project is read-only, a flagged heading you can change there has a button such as **Make Heading 2**. Changing a level doesn't change how a heading looks, except for a subheading inside rich text. For some headings, the level is set by their section or component, and the panel says where. In a section with cards or other items, the section’s **Heading level** also sets their titles, one level lower. **Headings it sets**, under that setting, lists them.

Headings inside custom code components aren't listed. Check those in Preview.

## Fix text that is hard to read against its background {#contrast}

Contrast is how far apart two colors are in brightness, written as a ratio. Normal text needs at least 4.5 to 1, and large text at least 3 to 1, from the WCAG 2.2 AA guidelines.

Project health reports contrast in three ways:

- **Colors too close to read**: two of your site colors don't work together. Change them in Site styles, so the fix reaches every page. The finding says whether it is the light or the dark palette.
- **Text too close to its background**: one element is hard to read. Choose another text or background color for it.
- **Text contrast that can’t be checked**: the text is on a photo or gradient. Add a solid overlay to the picture, or check it by eye across the whole picture.

Check at each screen size, because a photo can move behind the text.

## Describe your pictures for screen readers {#pictures}

A picture with no alt text is silent or confusing to someone who can't see it. Project health lists them as **Images with no description**. Write what the picture shows in that place, or mark it as decorative if it adds nothing. **Write with AI** beside a picture in that list writes a description for you to check. **Review every image’s alt text** opens one list of all of them. That list won’t save an empty description for a picture that has none, so use **Show on page** there to mark it decorative. See [reviewing alt text](help:editing.first-edits#alt).

A picture that is the only thing in a link needs alt text that says where the link goes.

## Name links, buttons and videos {#names}

A screen reader can read links out of context, so "Read more" five times in a row is no help.

- Say where a link goes: "Read about loft conversions" or "Book a table".
- Give every button words in its **Label**. A button or linked icon with no words needs an accessible name, which only screen readers say. The Inspector has no field for it on a basic element, so ask the assistant to add one.
- Give each video, map and embed a title. The title is what a screen reader calls it.
- Give every form field a label. A hint inside the field disappears when someone types.

Project health lists links, buttons, videos and embeds with no name, and links with only words such as "click here".

## Respect visitors who turn off motion {#motion}

Phones and computers have a setting to reduce motion, for people who feel ill or distracted when things move. Studio's entrance, scroll and hover animations and page transitions play only for visitors who haven't turned it on. The content is still there for everyone else, in place and still.

To check, turn on **Reduced motion** in the zoom menu, and the page you are editing behaves as it does for those visitors. See [the preview settings](help:design.preview). If you write your own animation in code or custom CSS, put it inside a `prefers-reduced-motion: no-preference` media query.

## Test the website with a keyboard {#test}

Automatic checks find only some problems. Before a launch, spend ten minutes on these:

1. Put the mouse aside. Press Tab through each page. You should always see where you are, in a sensible order, and be able to use every menu, form and dialog.
2. Zoom the browser to 200%. Nothing should overlap or disappear.
3. Turn on a screen reader (VoiceOver on a Mac, NVDA or Narrator on Windows) and listen to the Home page.
4. Send a form with a mistake in it and see if the error is clear.

If the reading order seems wrong, see [reading order](help:editing.screen-sizes#reading-order). Studio's checks don't certify that a website meets a law or standard. For that, ask a specialist.
