---
id: styles.colors
title: Change your site's colors
summary: Set the brand and other site colors, link one color to another, fix hard-to-read text, and make a palette.
aliases:
  - color palette
  - brand color picker
  - hex code
  - accent color
  - WCAG contrast
  - eyedropper
---

Site colors are shared. When you change one, every place that uses it changes too.

## Set your brand color everywhere {#brand}

1. Open **Site styles** and choose **Basics**.
2. Choose the swatch beside **Brand**, or type a value such as `#1f5a4c` in the field next to it.

Brand is used for buttons, links and highlights in most themes. Button text is a separate color, **Text on brand color** in Foundation. If something becomes hard to read with the new brand color, a warning under the swatch offers a fix or says what to change.

With light and dark colors on, this sets the brand of the set you are [showing](help:styles.color-schemes#edit).

Some themes change buttons to a stronger brand color on hover. If that color no longer goes with your brand, a note says so. Choose **Match hover to brand** to set it to a readable shade of the brand. It does not follow later changes, so choose it again after the next one.

Changing the brand leaves backgrounds and borders alone. To change those with it, [make a palette](help:styles.colors#palette).

## What each site color is for {#list}

Open **Site styles**, then **Colors**. Names come from your theme. These are the ones in the Foundation theme:

- **Brand**: buttons, links and highlights.
- **Brand (strong)**: buttons on hover.
- **Text on brand color**: the text on buttons.
- **Accent**: decorative highlights.
- **Background**: the page background.
- **Cards and panels**: plans, contact boxes and similar panels.
- **Alternate background**: alternate sections.
- **Primary text**: headings and body text.
- **Muted text**: quieter text.
- **Border**: dividers.
- **Dark sections** and **Text on dark sections**: dark bands of a page and the words on them.
- **Secondary button** and **Secondary button edge**: the text and outline of outlined buttons.
- **Errors** and **Errors on dark sections**: messages under form fields.
- **Keyboard focus outline**: the ring around the item a keyboard user is on.

**Other colors** holds any the theme has beyond these, and colors you make yourself. Foundation has **Picture surround**, **Soft picture surround**, **Drawing ink** and **Notebook rules** there. You manage your own in [Yours](help:styles.tokens#add).

## Pick a color, set its opacity or copy one from the screen {#picker}

Choose a color in **Colors** to open its picker.

- Drag in the square for saturation and brightness, and use **Hue** for the color itself.
- Choose **Pick a color from the screen**, where your computer allows it, to take a color from anything you can see.
- Use **Opacity**, from 0 to 100, to make it see-through.
- Type a CSS color in the field, such as `rgb(28 39 66 / 0.5)` or a hex code, with or without the `#`. If it can't be used, the field says why and the saved color stays.
- Choose one of the site's other colors to copy it.

The canvas shows the color as you pick. A changed color has a circular arrow beside its name that resets it.

A color that follows another says so here instead. Choose **Use its own color** to pick one, or **Go to** and the name to change the color it follows.

## Make one color follow another {#link}

Open the color in **Colors** and find **Link to**.

- **Its own color**: the color stands alone.
- **The text around it**: the color matches the words near it. This is offered only where the theme allows it.
- **Another site color**: the color changes whenever the one it follows does. Colors that already follow this one are not offered.

To separate them again, choose **Its own color**. In **Basics** and **Buttons**, a linked color says **Same as** and the name it follows, with **Use its own color** beside it.

If the followed color has been removed, the link shows **No longer available**. Choose another color or give it a color of its own.

## Fix a site color that fails the contrast check {#contrast}

Studio compares the text and background colors that your theme uses together. Text needs a contrast of 4.5:1. Outlines, such as the keyboard focus ring, need 3:1. In **Colors**, a warning triangle marks the color whose picker has the fix.

Open that color to see what is hard to read and what to do:

- **Darken** or **Lighten**: moves the color to the nearest shade that can be read everywhere it is used.
- **Use white text**, **Use dark text** or **Use black text**: changes the text color. If that would make something else hard to read, the note above the button says what.
- **A sentence with no button**: no single shade works everywhere. It says how far to move the color, or which of the named colors to change.
- **Choose its own color in Link to**: the two colors are the same one through a link, so [separate them](help:styles.colors#link) first.

These checks cover the site colors. For text over photos, see [keeping text readable over a photo](help:design.backgrounds#overlay). For whole pages, see [accessibility checks](help:health.accessibility).

## What the contrast notes and ratios mean {#contrast-notes}

Open a color in **Colors**, then open **Contrast** or **Contrast and where it's used**. Each line shows a sample of two colors that meet, how far apart they are as a ratio, and a verdict:

- **Readable**: text has at least 4.5:1.
- **Visible**: an outline has at least 3:1.
- **Needs 4.5:1** or **Needs 3:1**: the pair falls short.
- **Can't be checked**: one of the colors can't be measured, for example because it follows the text around it. Give that color a plain value to have it checked.

The notes above the list explain what to do:

- **Hard to read**, **Hard to see**: text, or an outline, falls short somewhere.
- **The fix is on** or **A fix is offered on** another color: shown under the secondary button colors in **Buttons**. Choose that color's name to go to the fix.
- **"No color darker or lighter than both reads on both"**: two backgrounds are too different for one text color. Try a mid-tone, or make the backgrounds more alike.
- **"fixes one thing, but makes another hard to read"**: the choice is a trade. Read it before you use the button.
- **"gets its own color"**: using the fix ends the color's link to the one it follows.

When light and dark colors are on, each set has its own notes. Element defaults, such as a color for all links, are checked under **Elements**.

## Make a matching palette from the brand color {#palette}

1. Open **Site styles**, then **Colors**.
2. Open **Make a palette from brand**.
3. Choose a **Mood** and compare the examples.
4. Choose the button under them, such as **Use the warm palette**.

- **Neutral**: near-white with a hint of the brand hue.
- **Tinted**: tinted with the brand hue throughout.
- **Warm**: cream and warm-stone backgrounds.
- **High contrast**: white, near-black text and firmer lines.

If the site has light and dark colors, **Replace** chooses what changes:

- **Light colors**: your dark colors stay as they are. If a dark set made to match would look different, **Matching dark** shows it.
- **Both**: replaces the light colors and makes the dark ones again to match. If that dark set would be hard to read, the button is unavailable. Choose another mood, or **Light colors**.
- **Dark colors**: makes the dark colors again from the light colors you have now.

Open **Colors in this palette** to see each value first. The button is unavailable when your site already has those colors.

A palette replaces the colors you have, in one step you can undo. Studio may use a slightly lighter or darker brand so links stay readable, and says when it does. A mood that cannot be made readable in your theme says it can't be used.

With some brand colors, a mood says it is **on dark backgrounds**. Your theme's colors are then readable with that brand only on dark pages. For a light site, choose another mood or change the brand to a darker or lighter shade.

**Give Brand a color of its own** means Studio can't read your brand as one plain color, for example because the color it followed was removed. Choose a color for it in **Basics**.
