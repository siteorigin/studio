---
id: code.properties-and-styles
title: Declare properties, styleable parts and layout controls in code
summary: Choose property types, see what your Svelte code receives, mark parts people can style and add controls that can be dragged on the canvas.
aliases:
  - props schema
  - component props
  - property types
  - $props
  - data-so-part
  - css variables in a component
  - layout handle
---

These settings decide what other people can change in your [code component](help:code.components) without opening its code. They are on the **Properties** and **Layout** tabs beside the source.

## Add a field to a code component {#add}

1. Open the component’s code and choose **Properties**.
2. Choose **Add property**.
3. Enter a **Label**, which people see in the **Inspector**. Studio suggests a **Code name** from it.
4. Choose a **Type** and set the **Default**.
5. Read the property from `$props()` under its code name, then **Save**.

```svelte
<script>
  let { heading = 'Hello', columns = 3, featured = false } = $props();
</script>
```

Code names are camelCase, such as `buttonLabel`. Drag a property or use the move buttons to set the order of the fields. A component can have up to 60 properties.

Name a link and its text as a pair, such as `ctaLink` and `ctaLabel`, or `link` and `linkLabel`. Studio’s link checks then expect the link to show only while its label has text, so write the code that way: `{#if ctaLabel && ctaLink}`. Both fields stay in the **Inspector**. To hide a field there, use [property rules](help:components.properties#rules).

## Property types and the values your code receives {#types}

- **Text**: a string. Turn on **Several lines** for a larger box.
- **Rich text**: with **Paragraph text**, a list of strings, one per paragraph, with `**bold**` and `*italic*` left as typed. With **Blocks**, structured content that keeps links, lists and headings.
- **Number**: a number, with optional **Minimum**, **Maximum** and **Step**.
- **On/off**: `true` or `false`.
- **Choice**: the value of the chosen option. Give each of 1 to 50 options a label and a value.
- **Link**: an object with `href`, and `newTab`, `rel` or `download` when they apply. It is `null` when no destination is set.
- **Image**: an object with `src` and `alt`, and `width`, `height`, `srcset` and `sources` when Studio knows them.
- **Video**: the address to give to the site’s `VideoPlayer`.
- **Audio**: an object with `src` and `download`, or `null`.
- **Icon**: the icon’s name.
- **List**: a list of items, each with an `id` and the fields you add.
- **Table**: columns and rows.
- **Theme color**, **Theme font**, **Spacing**, **Page width**, **Corners**, **Shadow** and **Border**: a CSS variable from [Site styles](help:styles.site-styles), such as `var(--so-color-accent)`. Each type is listed only when the site has styles of that kind.

Studio’s own components draw the structured types. They sit in the `runtime` folder beside `custom`:

```svelte
<script>
  import RichText from '../runtime/RichText.svelte';
  import Table from '../runtime/Table.svelte';
  import VideoPlayer from '../runtime/VideoPlayer.svelte';
  let { body, prices, tour } = $props();
</script>

<RichText value={body} />
<Table table={prices} />
<VideoPlayer url={tour} />
```

## Declare a list or table for your code {#lists}

Choose **List** as the type. Set an **Item name**, such as "Feature", and, if you want a limit, **Most items**, from 0 to 1,000. Then add 1 to 20 fields. A list’s fields can’t be another list or a table, but they include **Multiple choice**: a set of answers for visitors to pick from, such as the options of a form question. Your code receives every option in order, each with an `id`, a `label` and a `value`. Show the `label` and send the `value`, which stays the same when someone renames the option.

Loop with each item’s ID, so that animations and canvas selection follow the right item:

```svelte
<script>
  let { plans = [], so_o, so_oi } = $props();
</script>

{#each plans as plan (plan.id)}
  <article class={[so_o?.card, so_oi?.[plan.id]?.card]} data-so-part="card">
    <h3>{plan.name}</h3>
  </article>
{/each}
```

Here `so_o?.card` holds styles shared by every card. `so_oi`, also taken from `$props()`, holds the styles of one card, so that people can style a single item.

For a **Table**, choose **Copy snippet** to get the code that shows it. Turn on **Sample content** when each placement should replace the default rows with its own. **Counts as page content** tells Studio that visitors can read the whole table. Leave it off when your component hides or filters rows. To change the rows and columns new placements start with, open the component in [Component Studio](help:components.studio). Each table has a section there named after its label, such as **Default prices** for a property labeled Prices.

## Rename or delete a code property {#change}

Changing a **Label** changes only the words in the **Inspector**.

Changing a **Code name** keeps what placements have filled in. Update the name in your Svelte code before you save. Renaming a field inside a list is different: the content that placed items hold in that field is lost.

Changing a **Type** clears the settings of the earlier type, such as its default and limits. What placements have filled in stays only in these cases:

- From **Text** to **Rich text**, or to **Choice** or **Number** when each value fits.
- From **Rich text**, **Choice** or **Number** to **Text**. Rich text loses its formatting.

For any other change, Studio refuses to save while a placement has content of its own there. To go ahead, choose **Remove property**, add a property with the same **Code name** and the type you want, then save. If the new type can hold what placements have filled in, they keep it. If it can’t, a note under the name says that saving clears what placements set, so copy what you need first.

**Remove property** clears what every placement set in it, once you save. **Undo** in the tab reverses a removal or a change of type until you make another change.

The tab says how many problems it has, and saving waits until you fix them:

- **Code names are camelCase, with no spaces or symbols.** Use letters and digits, starting with a lowercase letter.
- **Also used by** another property. Two properties can’t share a code name.
- **Maximum must be at least the minimum.**
- **Step must be a number greater than 0.**
- **Most items must be a whole number from 0 to 1000.**

## My code and the Properties tab don’t match {#differences}

A property’s default lives in two places: your code and the **Properties** tab. New placements start with the one in **Properties**. When they differ, Studio lists each **Property** with its value **In the code** and **In Properties**.

- **Add to Properties**: declares a property that only the code has.
- **Use in Properties**: copies the code’s default to the tab.
- **Use in the code**: writes the tab’s default into your code.
- **Add to the code**: reads a declared property from `$props()`.
- **Remove in Properties…**: opens a property the code doesn’t use, so that you can remove it. In a new component, a sample property you haven’t changed has **Remove property** instead, which removes it at once.

If the two matched and you change a plain default only in the code of a saved component, **Save** copies the new one to **Properties** for you. The row says “Save copies this default to Properties.” The property has to accept the value, such as a number within its limits.

When there are several differences, one button settles them together. **Worked out in the code** means the default is an expression, so there is no fixed value to copy. If no property type takes the default as it is written, declare the property by hand. If two properties share a code name, Studio can’t compare them until you rename one.

Nothing reaches your pages until you choose **Save**.

## Let people style one part of a code component {#parts}

Mark the element with `data-so-part` and give it the matching class from `so_o`:

```svelte
<script>
  let { heading, so_o, class: className = '' } = $props();
</script>

<section class={['notice', className]}>
  <h2 class={so_o?.heading} data-so-part="heading">{heading}</h2>
</section>
```

People can now select that heading on the canvas and change its style for one placement.

- Write the part name as fixed text. It can have up to 40 letters and digits, starting with a lowercase letter.
- Don’t name a part `root`. The whole component is already styled through `class`.
- Don’t give `so_o` a default.
- Keep the class and the marker on the same element. Without the class, styles set in the editor won’t show.

To pass the class to a child component, give that component a `class` prop and put it on an element. The published website keeps the classes and drops the `data-so-part` markers.

## Use the site’s colors, fonts and spacing in CSS {#site-variables}

Read them from CSS variables that start with `--so-`, so that your component follows changes in **Site styles**:

```css
.card {
  padding: var(--so-space-md);
  font-family: var(--so-text-h2-family);
}
```

The **Reference** tab lists every variable your site defines, grouped by **Colors**, **Fonts**, **Text styles**, **Spacing**, **Containers**, **Corner radius**, **Shadows** and **Borders**.

It may also list a **Theme stylesheet** group. The theme can set some of those only inside its own elements, so add a fallback: `var(--so-name, 1rem)`. Studio warns when your CSS reads a `--so-` variable that the site doesn’t define.

CSS in a component’s `<style>` applies only to that component. For rules across the site, use [custom CSS](help:code.custom-code#css).

## Turn a CSS number into a slider or drag handle {#layout-controls}

A layout control lets each placement change a number in your CSS, such as how wide a picture column is. First set the number as a custom property on a styleable part, and save:

```svelte
<script>
  let { so_o } = $props();
</script>

<div class={['row', so_o?.row]} data-so-part="row">
  <div class="copy">…</div>
</div>

<style>
  .row {
    --copy-share: 6;
    display: grid;
    grid-template-columns: repeat(12, minmax(0, 1fr));
  }
  .copy {
    grid-column: span var(--copy-share);
  }
</style>
```

Then open **Layout** and choose **Add layout control**:

- **Name** and **Description**: what the **Inspector** shows.
- **Part** and **CSS property**: where the number is, such as `--copy-share`. **The whole component** is its outermost element.
- **Smallest**, **Largest** and **Step**: the values allowed.
- **Starting value**: the same number as in your CSS.
- **Quick choices**: up to 12 named values.
- **Canvas handle**: how to drag it on the page.
- **Show for**, followed by the name of a variant group: limits the control to some of the component’s variants. Leave all unticked to show it for every one.

Choose **Add control**. It is saved at once, apart from the **Save** button for your code. For how people use these controls on a page, see [dragging a part of a code component](help:design.layout#code-controls).

## Change or remove a layout control {#change-control}

Choose **Change** beside the control, then **Save control**. **Remove** takes it away. Both are saved at once.

- Saving a new control, a change or a removal waits while your code or properties have unsaved changes, because a control is checked against the saved code. Save or revert those first.
- You can’t move a control to another **Part**. Remove it and add it there.
- If you narrow the range so that some placements fall outside it, Studio asks first. Those placements go back to the starting value.
- Removing a control that placements have set asks too. They go back to the component’s own layout. Undo brings the control and the values back.

## Choose how a canvas handle behaves {#handles}

Set **Canvas handle** when you add a layout control:

- **None, set in the Inspector**: a field only.
- **Divider between two parts**: a line between a **First part** and a **Second part**. **Shared out of** is the total they divide, such as 12 columns. Say whether your CSS divides the row **By the columns of a grid** or **By the room left after the gap**.
- **One edge of a part**: choose the **Part to drag**, its **Edge**, and which way to **Drag to increase** the number.

**Handle name** is what people see when they point at the handle. **Show the handle for**, followed by the name of a variant group, draws the handle only for the variants you tick, while the field stays in the **Inspector**. The parts it uses must be marked in your code with `data-so-part`.

If the handle doesn’t follow the pointer, compare the sharing choice with your CSS. A `grid-template-columns: repeat(12, 1fr)` row with spans needs the grid choice. A row that uses `fr` or `flex` values needs the other one.
