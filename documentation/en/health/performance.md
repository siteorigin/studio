---
id: health.performance
title: Make the website load faster
summary: Measure each page's download, see which files are too large and learn what to do about them.
aliases:
  - page speed
  - site is slow
  - Lighthouse
  - PageSpeed Insights
  - Core Web Vitals
  - largest contentful paint
  - performance budget
---

Studio measures every page when you export the website, and shows the result in **Project health** under **Performance**. It counts what a visitor downloads on a first visit.

## Measure how much each page downloads {#measure}

1. Open **Project health** and choose **Performance**.
2. Choose **Export website…** and finish the export. Later, the button says **Export again…**.
3. Come back to **Performance**.

Pages with warnings come first. The others are folded under the number of pages **with no warnings**. Open a page to see its **Downloads** by kind, its largest files, its fonts and the **Largest picture on the first screen**.

Each page is opened in a window 1280 pixels wide with nothing stored from earlier visits. Sizes are before your host compresses files, so real downloads of scripts and styles are smaller. The report doesn't measure your host's speed. For that, test the live address in a tool such as PageSpeed Insights.

If you change the project, the report is marked **Out of date** until you export again. A page Studio couldn't open says **Not measured** with the reason. A page marked as measured in part means some files were still arriving, or the pictures couldn't be read, so the real figures may be higher.

A guest in a live session doesn't see **Performance**.

## The download budgets {#budgets}

A page gets a warning when one kind of file goes over its budget:

- **Scripts**: 300 KB
- **Styles**: 100 KB
- **Fonts**: 200 KB
- **Images**: 1 MB

A page over its budget still works and can still be published. The warning names the largest files, so you know where to start. You can't change the budgets, but you can [turn off the check](help:health.overview#turn-off).

## Make a page over budget smaller {#reduce}

- **Images**: replace the largest one with a smaller file, or convert it. See [picture sizes](help:editing.pictures#size). Use fewer pictures on the first screen.
- **Fonts**: use fewer font families and weights. Remove languages you don't need. See [fonts](help:styles.fonts).
- **Scripts**: look for code components that bring in large packages, and for sections you don't need.
- **Styles**: remove custom CSS you no longer use.

Choose **Improve with AI** to have the assistant work through the findings. The button shows only while AI features are on, there are warnings and the report is up to date, so export again first if it says **Out of date**. Export again afterward to check the difference.

## What the performance warnings mean {#warnings}

- **Main pictures not preloaded**: the largest picture on the first screen starts downloading late. Ask the assistant to load it first. This is a note, not a warning, when the browser didn't confirm which part of the page is largest.
- **Preloaded files the page doesn’t use**: the browser is told to fetch a file early and then doesn't show it. Often the preloaded picture isn't the one shown.
- **Pictures sized differently from their space**: a code component tells the browser the wrong width, so it picks the wrong copy.
- **Pictures larger than shown**: the file is more than twice as wide as its space. A smaller one would look the same.
- **Pictures smaller than shown**: a note. The picture is stretched and may look soft. Use a larger original.
- **Off-screen pictures that load early**: a picture below the first screen downloads before anyone scrolls to it. If a code component shows it, set its loading to lazy.

Pictures added through Assets and shown by an Image element get smaller copies and the right settings by themselves.

## Have the host cache files {#caching}

When a visitor opens a second page, the browser can reuse files it already has, if the host allows it. The files in `/_app/immutable/` never change under the same name, so they are safe to keep for a year.

The report reads the caching rules for one host. After you publish from Studio, that is the host you published to. After a plain export, it is always Cloudflare Pages, so the note may not fit another host. A site exported as a Node.js server gets no caching note, because the server sets this itself.

- **Files the host doesn’t cache**: no rule covers them. Browsers check each file again on every visit.
- **Files the host caches briefly**: the rule keeps them for less than a year, or makes browsers check them again each time.
- **Caching that couldn’t be checked**: the rules are in a form Studio can't read.

Where your host lets you set a header, give `/_app/immutable/*` the value `Cache-Control: public, max-age=31536000, immutable`. These are notes. The website works without the change.
