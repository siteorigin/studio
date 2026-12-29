---
id: components.properties
title: Choose what each placement can change
summary: Make text, pictures, lists and styles in a component fillable on each placement, require them, and set rules and defaults.
aliases:
  - component properties
  - component props
  - editable fields in a component
  - override component text
  - required field
  - component parameters
---

A property is a value each placement fills in, such as a heading or a picture. Everything in a component that isn't a property is the same everywhere. Set properties up in **Edit everywhere** or Component Studio, and fill them in under **Content** on each placement. You set this up in visual components of your own. Most theme sections are code and don't have **Edit everywhere**: see [ways to change a theme section](help:components.theme-sections#which-way).

## Let each placement have its own text or picture {#add}

1. Open your component with **Edit everywhere**.
2. Select the heading, text, image, button or icon.
3. Choose **Fill in on each placement…** beside the field.
4. Enter a **Property name**, up to 80 characters, and choose **Add property**.

Nothing changes on your pages yet: every placement starts with what it shows now. Then select a placement and fill the value in under **Content**.

If a property with that name exists, pick another name or use the free one offered. You can also let the element show a property the component has already. A button has two values, its text and its link, and each can be a property.

A component can have up to 60 properties.

For a table inside a component, select it and choose **Expose as property…**.

## Make a value the same everywhere again {#same-everywhere}

Open your component with **Edit everywhere**, select the element, and choose **Same everywhere** beside the field. The element goes back to one shared value. The property and what placements filled in are kept, but the property no longer shows under **Content** while the design doesn't use it.

To connect the element to a different property instead, choose **Change…**.

An element whose heading level each placement chooses says so, and has **Same everywhere** too. Every placement then uses the level the default gives.

To remove the property for good, delete it under **Properties**. That is blocked while an element shows it or another property's rules test it. If placements hold values for it, you are asked first.

## Reset a placement to the component's default {#defaults}

A placement follows the component's default until it sets a value of its own. To go back, select the placement and choose **Reset to default** beside the field under **Content**.

To change the default, open the component with **Edit everywhere** and edit the value on the element. The change reaches every placement that has no value of its own, and the field says how many that is.

A table property has its own **Default table** under **Properties**. Turn on **Sample content** there if the rows are examples to be replaced. Leave it off if they are ready to publish.

## What kinds of property are there? {#kinds}

The **Properties** section names the kind of each one. The kind follows from the element you started with:

- **Text**: plain words, such as a heading or a button's text.
- **Formatted text**: paragraphs with links, lists and emphasis.
- **Link**: a page, web address, email or another destination.
- **Image**: a picture with its alt text.
- **Icon**: an icon from the picker.
- **List**: repeated items, each with fields of its own. See [repeated lists](help:components.lists).
- **Table**: columns and rows.
- **Site style**: a color or other site style that each placement picks.
- **Choice**: one option from a set, such as a heading level.
- **Choices**, **Number** and **Yes or no**: a set of answers, an amount, and a switch.
- **Group of fields**: several values kept together.

Some of these only come with components built by the AI, copied from a theme or written in code. To declare any kind by hand, see [code component properties](help:code.properties-and-styles).

## Rename, reorder or check a component's properties {#manage}

Select the whole component in **Edit everywhere** and open **Properties**. Each property says where the design shows it, or that it isn't shown in the design.

- Edit the name to rename it. Two properties can't share a name. Values already filled in are kept.
- Use the move buttons to set the order fields appear in under **Content**. Heading levels always come after the content.
- Open a list to see its item's fields.

An unused property is worth removing: nobody sees what is typed into it.

## Make a field required {#required}

Open **Properties** in **Edit everywhere** and turn on **Required** for the property, or for a field of a list or group.

A placement with that value missing is then reported. If some are missing it now, the section says how many and offers **Open Project health**, which lists them. Once it is filled in, clearing it is refused at the field.

**Required** is offered only where a value can be empty. It is missing for:

- A yes or no, a number, an icon or a site style.
- A choice, unless one of its options is blank.
- A list filled from a collection, or a list of pages.
- A group with a field that can't be empty. Its other fields have a switch of their own.

If turning it on is refused, the default is empty. Give the property a value in the design first.

If the value is only needed sometimes, add a [Require when rule](help:components.properties#rules) instead.

## Show or require a field depending on another choice {#rules}

Rules tidy the **Content** form: a field appears, or becomes required, depending on another setting. Open **Rules** under the property, which is there once the component has something to test, and choose **Add rule**:

- **Show only when**: the field appears when the setting has the value you pick. With several, any one of them is enough.
- **Hide when**: the field disappears when any of these holds.
- **Require when**: the field must be filled in when this holds.

A rule tests a variant, a choice property or a yes or no property. If **Rules** is missing, add one of those first. A hidden field keeps its value, which comes back when the field does.

A required property can't also be shown or hidden by rules. **Require when** isn't offered for a yes or no, a number or a site style. A property can have 20 rules, and rules can't depend on each other in a circle.

These rules control the form in the editor. To hide an element on the page, use [conditions](help:components.conditions).

## Change a default to match another choice {#conditional-defaults}

A yes or no, a choice or a number property can start on a different value depending on another setting: a variant, a choice property or a yes or no property. Open **Rules** under it and look for **Defaults by choice**. Choose **Add default**, then say when it applies and what to start on.

The first one that holds is the default, so put the most specific first. If none holds, the ordinary default is used. A value set on the placement always wins, and the field on the placement says which default it shows.

A property can have 20 of these. A form's service and the settings that pick a list's entries can't have them.

## Let each placement pick a color or font size {#site-style}

A style in the design can follow a property, so that each placement chooses which site style it uses:

1. Open your component with **Edit everywhere** and select the element.
2. In **Style**, set the color, spacing, font or other value to one of your site styles.
3. Open the same menu and choose **Each placement chooses…**, under **Component properties**.

A property is added that starts on the site style you set, so nothing changes on your pages. Placements then pick another site style for it under **Content**.

To make a second element follow the same choice, open its style menu and choose the property's name there. To stop, choose a site style or a value instead.

If the option is grayed out, the style holds a custom value or a color at less than full strength. Choose a site style at full strength first. If the option is missing, the component may already have 60 properties, the most it can hold. If you want a few fixed looks rather than a free choice, use [design options](help:components.studio#variants).

## Let each placement style one element {#parts}

A placement can always be styled as a whole. To let it style an element inside, make that element a part:

1. Open your component with **Edit everywhere** and select the element.
2. Under **On each placement**, choose **Let each placement style this**.
3. Give it a **Part name** of up to 60 characters.

On a page, select the placement, choose the part from **Parts** or the **Style one part** buttons, and style it there.

**On each placement** isn't shown for the component's outermost element, a slot or a repeating list.

**Stop styling it on placements** takes the option away. If any placement has styled the part, you are asked first, because those styles are removed. **Undo** brings them back.
