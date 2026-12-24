---
id: health.responsive
title: Check a page on phones, tablets and desktops
summary: Run the responsive layout check to find sideways scrolling, cut-off text and buttons too small to tap.
aliases:
  - mobile friendly test
  - responsive check
  - page scrolls sideways on phone
  - horizontal scrollbar
  - text cut off on mobile
---

The responsive layout check opens one page at three widths and measures what a visitor would see. It finds faults that are hard to spot by eye.

## Run the responsive layout check {#run}

1. Open **Project health** and choose **Responsive layout**.
2. Under **Page to check**, choose a page, post or entry.
3. Choose **Check responsive layout**.

Studio measures the page as a phone (390 pixels wide), a tablet (834) and a desktop (1280). Choose **Cancel** to stop it.

The check runs only when you ask, and covers one page at a time. Check each different kind of page, such as Home, a contact page and one post. After you edit a page, its results are marked as out of date. Choose **Check again**.

A guest in a live session can't run the check. The person hosting it can.

## What each responsive finding means {#findings}

- **The page scrolls sideways**: something is wider than the screen. Look for a fixed width, a long word or a wide table.
- **Goes past the edge of the screen**: this element is outside the page. Give it a maximum width, or let its row wrap.
- **Text is wider than its box**: a word or line doesn't fit. Use a smaller size on phones, or a wider box.
- **Text is cut off**: the box hides part of its text. Remove the fixed height, or let the box grow.
- **Overlaps another element**: two things sit on top of each other. Check positions, negative margins and fixed heights.
- **Too small to tap**: a link or button is hard to press with a finger. Make it at least 44 by 44 pixels, or add padding. This is checked only at phone width.
- **Text too close to its background**: the colors are too alike to read.
- **Picture didn’t load**: the file is missing or its address is wrong. Choose the picture again.
- **Check this text’s contrast by eye**: the text sits on a photo or gradient, so Studio can't measure it. Look at it yourself.

## Fix a problem at one screen size only {#fix-one-size}

Choose **Show on page** beside the finding. The page opens at the width where the fault shows.

Before you change a style, look at **Edit styles for** in the **Inspector**, under **Style**. The preview width doesn't always set it, and with **All sizes** chosen a change reaches every screen:

- **Found on phones alone, or tablets alone**: when the element can be styled there, Studio chooses that size for you. Your changes leave desktop as it is.
- **Found at more than one size, or on desktop**: only the preview width changes. Choose **Phone** or **Tablet** yourself first, unless you want the change everywhere.

See [screen sizes](help:editing.screen-sizes).

While AI features are on, **Fix with AI** gives the finding to the assistant with its measurements. For a finding to check by eye, the button is **Review with AI**.

If the element is gone when you follow a finding, the page changed since the check. Run it again.

## The check couldn't measure a page {#incomplete}

If one width says the page could not be measured, wait for the preview to finish loading and choose **Check again**. If the page shows an error in the preview, fix that first.

- **More text to check at** a width: there were more pieces of text on photos or gradients than one check lists. Look at the others yourself.
- **The page has more to measure than one check covers**: on a very long page, some elements aren't checked. Finding no problems then means none in the part that was measured.

Closing Project health stops a check that is running. Results from a finished check stay until you run another.

The check opens the page as it first appears. It doesn't open menus, dialogs or accordions, submit forms or scroll through carousels. Try those yourself in Preview, and on a real phone before a launch.
