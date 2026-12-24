---
id: components.theme-sections
title: Make theme components your own and update them
summary: Preview a theme component, copy or rebuild it as your own design, switch placements to your version, and take theme updates.
aliases:
  - customize a theme section
  - make it my own
  - override theme component
  - child theme
  - update theme components
  - edit theme section
---

You can fill in a theme component, choose its options and style its parts without any of this. You need a version of your own only to change how it is built.

## Preview a theme component before using it {#preview}

Open the **Components** tab and choose a card under **Theme components**. It opens over the page, marked **Read-only**. The **Inspector** shows its options under **Design**. Choosing one changes the preview alone.

- **Insert here**: adds it to the page with the options shown. The bar says where it goes, or why it can't.
- **Fit** and **Actual size**: how large it is drawn, when it is wider than the space. At actual size, drag **Scroll sideways** to see the rest.
- **Used on**: the places on this site that have it.
- **Details**: its properties, slots and parts.
- **Your own version**: ways to a copy you can edit, to compare, and to switch to it.

If the **Inspector** is hidden, or another panel is in its place, the options and a **Your own version** menu move to the bar above the preview.

Choose **Back to page** or press Escape to leave.

## Which way should I customize a theme section? {#which-way}

Start with the lightest one that does the job:

- **Change its content and options** in the **Inspector**. Theme updates still reach it.
- **Style it, or one of its parts**, on this placement. Updates still reach it.
- **Create component…** from a section you filled in, to repeat it as it is on several pages. The theme's design inside still updates.
- **Make it my own…**: the AI rebuilds it as a visual design you can edit. No Developer mode needed.
- **Make an editable copy…**: copies it exactly as it is. If the section is code, the copy is code too and needs Developer mode.

A version of your own no longer receives the theme's updates.

## Make it my own: rebuild a theme section as an editable design {#make-it-my-own}

Select the section and choose **Make it my own…** from its menu in the **Inspector**, or open its preview and look under **Your own version**. Under **What would you like to change?**, describe a change in up to 600 characters, or leave it empty to match the section as it is. Choose **Make it my own**.

The AI builds a design in **Your components**, once it shows at phone and desktop widths. Nothing on your pages changes yet. In the chat, **Compare with the original** shows the two together, and **Switch placements…** [puts yours in place](help:components.theme-sections#switch). One Undo takes the new design back.

It is offered only while AI features are on, and only for whole theme sections written in code. It isn't available while the design is locked, in a read-only project or to a guest in a live session. Some sections can't be rebuilt, and the item says why. These include the header and footer, store sections, forms, lists of posts or pages, and video and audio players. The same goes for sections that depend on their code, such as Foundation's FAQ, site search and logo strip, and for blocks that go inside a section. A section that hasn't been checked for this yet says so.

## Switch pages over to your version {#switch}

Once you have your own version of a theme component, select one of the original's placements and choose **Switch to your version…**. In the original's preview, the button is **Switch placements…**.

Every placement is listed with what it keeps and what it would drop. Tick the ones to switch, or choose **Switch everywhere** to tick them all. If some can't switch, that button reads **Choose every one that can switch**. If you have several versions, pick one under **Your design**. Then confirm. If content would be lost, the button says how many fields.

The section stays where it is, and one Undo switches them all back. Placements you don't tick keep the theme's design, and the original stays available. While the design is locked this is unavailable, since it changes the site's design.

## Compare your version with the theme's original {#compare}

Open the original's card in the **Components** tab. Under **Your own version**, set **Compare with** to your design. The two show together, side by side if there is room and one above the other if not. The options you choose apply to both, where your design has the same ones. If they are stacked and too tall to see together, **Show your design** and **Show original** move between them.

**Insert original** adds the theme's component, not yours. Choose **Stop comparing**, or set **Compare with** to **Nothing**, to finish.

## Edit a theme component directly by copying it {#editable-copy}

Most theme sections are code, so an editable copy is Svelte code too and needs [Developer mode](help:code.developer-mode). If you don't write code, use **Make it my own…**.

With Developer mode on, open the menu on the component's card in the **Components** tab and choose **Make an editable copy…**. Name it and choose **Make a copy**. The copy joins **Your components** and its code opens for you to edit. Nothing on your pages moves to it. You can also right-click a section in **Insert**, or use **Your own version** in its preview.

To move placements to the copy at the same time, start from a page. Select one placement and choose **Make unique…** for that one. For a code section placed several times, the menu offers to switch them all to a copy.

With Developer mode off, the card's menu leaves the item out. In the preview it reads **How to make an editable copy…**, and in **Insert** it says that it needs Developer mode. Both open a note that says how to go on.

A theme component that isn't code can be copied without Developer mode. In **Insert** its item is **Duplicate…**.

## Do theme updates change the sections I customized? {#updates}

Not on their own. Your site keeps the theme release it uses until you choose to update.

When you do, theme components take the new version, and their content, options and styles on your pages stay. Copies you made with **Make it my own…**, **Make an editable copy…** or **Make unique…** are yours, so they stay as they are. To get the theme's new version of one, insert the original again.

The **Components** tab says how many updates are waiting, with **Review**, and a card can say **Update available**. In Project health, under **Updates**, **Compare your pages** shows your real pages before and after without changing anything. If something has to be settled before the site can update, **Updates** says what, and the button appears once it is done. See [theme updates](help:styles.theme-updates) for the steps.

The tab can also say "1 component without copy editing". That one comes from another release of its theme and can't be updated. See [how to fix it](help:styles.theme-updates#other-release).
