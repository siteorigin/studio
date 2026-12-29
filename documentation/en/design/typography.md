---
id: design.typography
title: Style text, fonts and line breaks
summary: Set the font, size, weight, spacing, decoration and wrapping of one piece of text, use font features and flow text in columns.
aliases:
  - text formatting
  - font weight
  - underline
  - strikethrough
  - uppercase
  - text shadow
  - newspaper columns
---

Select the text and open **Style** in the **Inspector**. These settings change the whole element. To make a few words bold or
add a link, [edit the text](help:design.text). A button has fewer of these rows: it has no **Style**, **Line height**, **Alignment**, **OpenType features** or **Variable axes**. To change headings everywhere, use [fonts and text styles](help:styles.fonts).

## Change the font, size and weight of text {#font}

- **Text style**: applies one of your site’s text styles, such as a heading or small text. It sets the font, size, weight, line height, letter spacing, capitals, OpenType features and variable axes together. It leaves **Style**, **Text color** and **Alignment** alone. Start here to stay consistent.
- **Font**: one of the site’s fonts, or **Another font…** for a different one. See [using a font the site doesn’t have](help:design.typography#another-font).
- **Text size**: a length, such as `1.25rem`.
- **Weight**: **Thin**, **Extra light**, **Light**, **Regular**, **Medium**, **Semibold**, **Bold**, **Extra bold** or **Black**. A font that doesn’t have a weight shows the nearest one it has.
- **Style**: **Normal** or **Italic**.
- **Text color**: a site color, or **Custom value…** to [pick or type one](help:design.backgrounds#color-picker).

For the things a text style sets, a setting on the element wins over a text style chosen for the same screen size. A text style chosen for one size, such as **Phone**, replaces those settings when they were made only for **All sizes**. **Reset** the row to follow the text style again.

To take only the size from a text style, choose **Use a site style** beside **Text size** and pick the style there.

A text size in `vw` alone doesn’t grow when a visitor zooms in. Use something like `clamp(2rem, 1rem + 3vw, 3.5rem)`.

## Use a font the site doesn’t have yet {#another-font}

Open **Font** and choose **Another font…**. Then do one of these:

- Pick from the list, which has the fonts you imported, the built-in ones and a font library. A library font is added to the site when you choose it.
- Choose **Browse fonts** to look through the library.
- Choose **Add a font file** and pick a WOFF2, WOFF, TTF or OTF file.
- Type a list of font names, as in CSS, with the one you prefer first.

If Studio can’t tell what kind of font an imported one is, **Fallback** appears. Choose **Sans-serif**, **Serif** or **Monospace** for the font that shows while yours loads, and for any character its file lacks.

This changes one element. To use the font across the site, set it in [fonts and text styles](help:styles.fonts).

## Adjust line height, letter spacing and alignment {#spacing}

- **Line height**: the distance between lines. A plain number, such as `1.5`, is a multiple of the text size. Long text reads best at about 1.5 and large headings at 1 to 1.2.
- **Letter spacing**: the space between letters, such as `0.05em`. Negative values tighten large headings.
- Both can take one measure from a site text style: choose **Use a site style** beside the field.
- **Alignment**: **Left**, **Center** or **Right**. On a right-to-left page, left and right swap.

If **Alignment** seems to do nothing, the text’s box is only as wide as its words. That happens in a stack or grid that doesn’t stretch its items. Set the text’s **Align self** to **Stretch**, or change **Align items** on the container around it.

## Show text in capitals without retyping it {#capitals}

**Capitals** changes how letters look and leaves your words as they are:

- **As typed**: no change.
- **UPPERCASE**: all capitals.
- **lowercase**: no capitals.
- **Capitalize**: the first letter of every word.

Search engines and copied text still get the original words. For true small capitals, look for **Small capitals** in
[OpenType features](help:design.typography#open-type).

## Underline, overline or strike through text {#decoration}

**Text decoration** draws lines on the text: **None**, **Underline**, **Overline**, **Line through**, any two of them, or **All three lines**. Then:

- **Decoration style**: **Solid**, **Double**, **Dotted**, **Dashed** or **Wavy**.
- **Decoration thickness**: **Automatic**, **From the font**, a length of up to 64 pixels, or up to 100% of the text size.
- **Decoration color**: the text’s color unless you choose another.
- **Skip descenders**: **Break around letters** leaves gaps where letters such as g and y cross the line. **Run straight through** doesn’t.

Keep links in running text underlined, so people who can’t tell the colors apart can find them. For a line that draws in when a
visitor points at a link, see [hover effects](help:design.states-and-visibility#hover-effects).

## Add a shadow or glow to text {#text-shadow}

Under **Text shadow**, choose **Add a shadow**. Set its **X** and **Y** distance, up to 500 pixels each way, its **Blur**, up to
64 pixels, and its color. For a glow, leave X and Y at 0 and raise the blur.

You can add up to 8 shadows. The first is on top. Use the buttons on each one to hide, reorder or remove it.

To turn a shadow off for one screen size or for **Hover**, choose that size or state first, then remove every shadow. The others keep theirs. Reset the row to follow them again.

A soft dark shadow can help white text on a photo, but an overlay on the photo works better. See
[keeping text readable over a picture](help:design.backgrounds#overlay).

## Stop text from wrapping or running out of its box {#wrapping}

- **Cut off long text**: **One line with an ellipsis** keeps one line and ends it with three dots. Visitors can’t read the rest, so use it only where the full text is elsewhere. It isn’t offered for rich text.
- **Line wrapping**: **Wrap** is normal. **Keep on one line** never wraps. **Keep line breaks** shows the breaks you typed. **Keep spaces, no wrapping**, **Keep spaces and wrap** and **Keep and break spaces** also keep repeated spaces.
- **Word breaking**: **Between words**, **Anywhere in a word**, or **Never split CJK text** for Chinese, Japanese and Korean.
- **Long words**: **Run past the edge**, **Break to fit**, or **Break to fit and shrink**, which also lets the box get narrower than the word.

If a long email address or link pushes past the edge on a phone, set **Long words** to **Break to fit**. **Line wrapping** set here
wins over **Cut off long text**, so check it if text still wraps.

## Use small capitals, old-style figures and other font features {#open-type}

Many fonts contain extra letterforms. Under **OpenType features**, tick the ones you want. They are grouped as **Ligatures**, **Numbers**, **Capitals** and **Alternates**,
and only those in your font are listed. See what each one does for [numbers](help:design.typography#number-features) and for [letters](help:design.typography#letter-features).

**Common ligatures**, **Contextual ligatures** and **Contextual alternates** are on until you turn them off. If you change the font, a feature the new one lacks stays listed as **Not in this font** until you remove it.
If the font **has none of these features**, choose another font.

Studio can’t read the features of a font that has no files in the site, such as one that comes with the visitor’s computer. Features you set earlier then say **Can’t be checked**. Add the [font’s files](help:styles.font-files) to choose from its features.

## Line up prices, or show fractions and old-style numbers {#number-features}

These are the **Numbers** in **OpenType features**. A font lists only the ones it has.

- **Lining figures**: digits all as tall as capitals. Good in headings and tables.
- **Oldstyle figures**: digits with parts above and below the line, like lowercase letters. Good in running text.
- **Tabular figures**: every digit has the same width, so prices line up in a column.
- **Proportional figures**: each digit takes the width it needs, so numbers in a sentence look even.
- **Slashed zero**: a line through 0, so it isn’t mistaken for the letter O. Good for codes.
- **Fractions**: turns 1/2 into a real fraction. Apply it only to text that holds a fraction, because other numbers can change too.
- **Superscript** and **Subscript**: small raised or lowered characters, drawn to match the text’s weight.
- **Ordinals**: raises the letters after a number, as in 1st or 2º.

The setting covers the whole element, so give a price or a fraction its own text element if the rest shouldn’t change. **Lining figures** and **Oldstyle figures** are alternatives, and so are **Tabular figures** and **Proportional figures**. Tick one of each pair.

## Turn on ligatures, small capitals, swashes and stylistic sets {#letter-features}

These are the **Ligatures**, **Capitals** and **Alternates** in **OpenType features**.

- **Common ligatures**: joins pairs that would collide, such as fi and fl.
- **Contextual ligatures**: joins letters only where their neighbors suit it.
- **Discretionary ligatures**: decorative joins, such as ct and st. Best in headings.
- **Historical ligatures**: joins from old printing.
- **Small capitals**: draws lowercase letters as short capitals.
- **Capitals to small capitals**: does the same to capitals. Tick both for text all at one height.
- **Petite capitals** and **Capitals to petite capitals**: like small capitals, but smaller still.
- **Case-sensitive forms**: moves hyphens, brackets and similar marks to suit text in all capitals.
- **Titling capitals**: lighter capitals drawn for large headings.
- **Contextual alternates**: swaps letters to suit their neighbors, which matters in script fonts.
- **Stylistic alternates**: other shapes for some letters.
- **Swashes**: letters with flourishes.
- **Stylistic set** 1 to 20: groups of alternative letters the font’s designer chose, such as a plainer a or g.
- **Character variant** 1 to 99: another shape for one letter.

What a set or variant changes is different in each font. Tick it and look at the canvas, or check the font’s own guide.

## Adjust a variable font’s width, slant or grade {#variable-axes}

A variable font holds a range of designs in one file. When the text uses one, **Variable axes** has a slider for each range the font
offers, such as **Width**, **Slant**, **Optical size** or **Grade**. The canvas follows as you drag. After you change an axis, a button beside it goes
back to the font’s default.

After you change the font, an axis you had set can say **Not in this font**, or **Can’t be checked** when the font has no files in the site. It does nothing in the new font. Use the button beside it to remove it.

Weight isn’t here because **Weight** sets it. If the note says the font varies only in weight, or isn’t a variable font, there is nothing else to adjust. A font with no files in the site has axes Studio can’t read.

## Flow long text into newspaper columns {#columns}

Select a container or a rich text element. In the **Multi-column** group, set:

- **Text columns**: **Auto** or 1 to 12.
- **Column width**: the narrowest a column should be. With columns on **Auto**, the browser fits as many as there is room for. Type a length, because percentages aren’t accepted.
- **Column gap**: the space between them.
- **Column rule**, **Rule width** and **Rule color**: a line between columns, which can be **Solid**, **Dashed**, **Dotted** or **Double**. The width goes up to 64 pixels. The width and color show nothing until **Column rule** is set.

To run a heading across all of them, select the heading and set **Span columns** to **All columns**.

A container needs **Arrange** set to **Flow** for this, and the row says so. For separate blocks side by side, such as cards, use a
[grid](help:design.layout) instead. Two or three columns are hard to read on a phone. Choose **Phone** and set **Text columns** to 1.
