---
id: styles.text-styles
title: Set text sizes and heading styles
summary: Change heading and body text across the site with a type scale, one text style at a time, or by element.
aliases:
  - typography
  - font size
  - make all headings bigger
  - line height
  - letter spacing
  - fluid type
  - small caps
---

A text style is a named look for words, such as **Heading 1** or **Body**. Change the style and every place that uses it follows. To choose the fonts themselves, see [fonts](help:styles.fonts).

## Change every heading and text size together {#scale}

Open **Site styles**, then **Text**, and open **Type scale**. A scale sets the size, line height and letter spacing of up to eight styles your theme has: Display, Headings 1 to 4, Lead, Body and Small. Fonts, weights and letter case stay as they are.

- **Theme**: the theme's own sizes.
- **Compact**: smaller headings and tighter spacing.
- **Balanced**: even steps and comfortable text.
- **Editorial**: large headings and roomy text.
- **Bold display**: big headlines over steady text.

Point at a scale to see it on the page, then choose it to keep it. The page does not preview it while AI is changing the site. Sizes grow with the window, from narrow phones to wide desktops. Use **Phone** and **Desktop** to change the sample, or open **Exact sizes** for the numbers.

If a style cannot take the new size, a note says it kept its own. Open that style in the list below to fix it.

## Edit one text style {#edit}

In **Site styles**, open **Text** and choose a style from the list. You can change:

- **Font**: one of the site's font styles, such as **Display font** or **Body font**, or **Surrounding text's font**. To use a different font here only, [add a font style](help:styles.tokens#add) in **Yours**, then choose it.
- **Size**: see [setting a size](help:styles.text-styles#size).
- **Weight**: from 100, thin, to 900, heavy.
- **Case**: as typed, uppercase, lowercase, or each word capitalized. **Surrounding text's case** is offered only for styles that have it already in your theme, such as Foundation's Heading 4.
- **Line height**: the distance between lines.
- **Letter spacing**: the distance between letters.
- **OpenType features** and **Variable axes**: extras that [some fonts have](help:styles.text-styles#features).

Each setting you change has its own reset arrow.

Case changes only how words look. The text you typed stays the same.

## Set a fixed size or one that grows with the window {#size}

The **Size** of a text style takes one of three forms:

- **One number, in pixels**: a fixed size, the same on every screen. You can also type a CSS length, such as `1.5rem`.
- **Smallest** and **Largest**, in pixels: a size that grows with the window between the two. Use the same number twice to stop it growing.
- **A CSS value**: a size measured in `em`, which follows the text around it. Foundation's Heading 4 is `1.05em`, slightly larger than the words it sits among.

To make a fixed size grow, type a value such as `clamp(1.5rem, 1rem + 2vw, 2.5rem)` in its field. The three parts are the smallest size, the size in between and the largest size.

For a size with **Smallest** and **Largest**, **Edit as CSS** shows that value, and **Use simple fields** goes back.

## Fix heading sizes that go the wrong way {#warnings}

- **"On a phone, X is bigger than Y"**: a style that should be smaller, such as Heading 3 or Body, outgrows the one above it at that size. Headings are compared with each other, and so are Lead, Body and Small. Lower its **Smallest** or **Largest**, or raise the other style's.
- **"Smallest has to be no larger than Largest"**: type a **Smallest** that is no larger than **Largest**. The size is not saved until then.
- **Zoom error** or **Zoom warning**: see [zoom notes](help:styles.text-styles#zoom).

If a size changes in the panel but not on the page, the element probably sets its own. Select it and look at its [typography](help:design.typography) settings.

## Fix a zoom error or zoom warning on a text size {#zoom}

Readers with low vision enlarge text with the browser's zoom or its font size setting. Accessibility guidelines (WCAG 1.4.4) ask that text can reach twice its size. A size that grows with the window can prevent that, so Studio checks it as you edit.

- **Zoom error**: the largest size is more than 2.5 times the smallest, so zoomed text can't reach 200%. Raise **Smallest**, or lower **Largest**. After **Try**, the note gives a largest size in pixels, to type in **Largest**, and the same size in `rem` for **Edit as CSS**.
- **Zoom warning**: the size in between has no `rem` part, so it ignores the reader's own font size setting. Choose **Edit as CSS** and replace the middle part with the one the note suggests after **Try**. For example, change `clamp(1.5rem, 4vw, 2.5rem)` to `clamp(1.5rem, 0.93rem + 2.5vw, 2.5rem)`. The text still reaches its largest size at about the same window width.

`rem` is a unit based on the reader's font size, and `vw` is based on the width of the window. Text that mixes both responds to each.

The size is still saved while a note shows. The same notes appear beside a text style of your own in **Yours**. Fixed sizes have no zoom notes.

## Choose what H1 to H6, paragraphs and links look like {#elements}

Open **Site styles**, then **Elements**. Choose an element to change its default look:

- **H1** to **H6** and **Text**: a **Text style** and a **Color** for each. **Text** is paragraphs and rich text.
- **Links**: a **Color**, the **Focus ring**, and **Underline on links standing alone**, which is **Always** or **On hover and focus**.
- **Buttons**: the **Focus ring**.

The first choice in each list is the theme's own. An element with a text style or color of its own keeps it. Links inside paragraphs and rich text are always underlined, and links in rich text keep the color of the words around them.

**Focus ring** is the outline keyboard users see. **Stronger** makes it 3px thick in place of the theme's.

The panel says when a choice you made leaves two of these looking the same, and warns when a color would be hard to read. If a style chosen here is gone after you switch themes, the list says **A missing style** and the theme's own shows. Choose another to replace it.

## Use ligatures, small capitals and variable font settings {#features}

Open a text style and look for **OpenType features** and **Variable axes**. What you can use depends on the font.

**OpenType features** are grouped as **Ligatures**, **Numbers**, **Capitals** and **Alternates**. See what each one does for [numbers](help:design.typography#number-features) and for [letters](help:design.typography#letter-features).

**Variable axes** gives sliders for settings the font offers, such as width, slant or optical size. Weight is set by **Weight**.

**Not in this font** marks a saved feature the font does not have, so it has no effect. **Can't be checked** means that Studio has no file to read, which is normal for a font installed on the visitor's device. It is also so in someone else's live session, where the font files stay with the host. There you can only remove saved features and axes. If the site has the font's files but they **couldn't be read**, check that they are still in the project and not damaged. A font that isn't variable, or varies only in weight, says so in place of the sliders.
