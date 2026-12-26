---
id: design.preview
title: Preview the site, zoom and compare sizes
summary: Try the site as a visitor, change zoom, see three sizes side by side, show a column grid and open the page in a browser.
aliases:
  - preview mode
  - zoom
  - column guides
  - test my site
  - open in browser
---

The canvas has two modes, chosen on the toolbar. In **Edit**, a click selects things. In **Preview**, the page works as it will for visitors.

## Try the site as a visitor {#preview-mode}

Choose **Preview** on the toolbar, or press Shift+Cmd+P (Ctrl+Shift+P on Windows and Linux). Links, menus, tabs and carousels work. A bar at the bottom shows the address of the page, with **Back** and **Forward** buttons. For a component on its own, it shows the component's name instead.

Choose **Back to editing**, or the same keys, to go back. When you preview a collection entry from the writer, the button is **Back to writing**. What you had selected is selected again.

Preview shows the project as it is on this computer, including changes you have not published. It does not change the live site. To publish, see [publish your site](help:editing.publishing).

## What works differently in Preview {#differences}

- **Forms** make a practice send, so no message goes out. There are two exceptions: a [real test](help:editing.contact-form#test) you confirm yourself, and a code component that sends to one of your site's own API endpoints. Those are really sent.
- **Links to other websites** open outside Studio.
- **Downloads** and RSS feeds do not open. A message says what a visitor would get.
- **Maps** load after you choose **Show map**. **Embeds** load only on the published site. See [maps and embeds](help:media.maps-and-embeds).
- **A component on its own** in Component Studio has no address, so links to other pages stay where they are. Its forms have no **Send a real test…**.
- **A shop without a store** shows sample products, which visitors never see. Choose **Show what visitors see** in the note beside them to see the shop as it would be published, and **Show sample products** to go back.

## Open the page in your browser {#browser}

Use this to look at your site in a browser such as Chrome before it is online. In Preview, choose **Open in browser** on the bar. You can also use **Open in Browser** in the **View** menu. The page opens in your default browser at an address that works only on this computer, while the project is open in Studio. It is not published, so you cannot send the address to anyone.

Forms are real there. Once a form is connected, sending it from your browser delivers the message to whoever receives your site's messages. To practice without sending, use the form in Studio's own **Preview**.

If Studio says the preview is not running yet, wait a moment and try again. A guest in a live session cannot open the host's preview in a browser. To show someone else, see [share your work](help:editing.sharing).

## Zoom in and out {#zoom}

Make the page look bigger or smaller while you work. The website itself does not change. Open the zoom menu on the toolbar, which shows the current scale.

- **Zoom in**: Shift+Cmd+9 (Ctrl+Shift+9 on Windows and Linux).
- **Zoom out**: Shift+Cmd+8 (Ctrl+Shift+8).
- **Fit to window**: Shift+Cmd+1 (Ctrl+Shift+1).
- **50%**, **75%**, **100%** and **125%**. Shift+Cmd+0 (Ctrl+Shift+0) is 100%.

Studio remembers the zoom for each project. Zoom changes how large the page is drawn. It does not change the width the page is laid out at, or your site. For that, use [preview width](help:editing.screen-sizes#preview).

To make the text of Studio itself larger, use **Increase App Zoom** in the **View** menu.

## Get more room for the page {#room}

- Press Cmd+\ (Ctrl+\ on Windows and Linux) to hide or show the left sidebar, and Shift+Cmd+\ (Ctrl+Shift+\) for the right panel.
- Press Shift+Cmd+2 (Ctrl+Shift+2) for **Hide sidebar and fit page**. The status bar offers it too when open panels leave the page very small.

## Preview any width by dragging {#width}

Drag the edge of the page on the canvas, or type a width in **Preview width** on the toolbar, from 240 to 2560 pixels. With an edge focused, use the arrow keys, then Enter to keep the width or Escape to cancel.

The width can decide which size your style changes go to:

- **Choosing a size on the toolbar** changes **Edit styles for** with it. **Phone**, **Tablet** and **Wide desktop** style that size alone, and a pencil shows on the button. **Desktop** goes back to **All sizes**, unless you were styling desktops alone.
- **Dragging an edge or typing a width** leaves **All sizes** as it is, so your changes still reach every screen. If one size was being styled, it follows the width.

The canvas says when only one size is styled, for example **Styling phones only**.

## See desktop, tablet and phone side by side {#compare}

See the computer, tablet and phone versions of a page next to each other. Open the zoom menu and choose **Compare sizes**. A pane beside the canvas shows the page at all three widths and follows your edits. In a narrow pane, the size already on the canvas shows only its name.

- Scroll each size on its own.
- In **Edit**, click something in a size to put that size on the canvas and select it. Double-click words to edit them.
- **Show on canvas** switches the canvas to that size.
- **Show selection** scrolls every size to what you have selected. A size that hides it says so.

Choose **Hide Compare sizes** to close the pane. It is off each time you open the project. It shows pages only, not a component on its own, and is unavailable while something else covers the page.

## Show a column grid over the page {#column-grid}

The column grid draws your site's columns over the page as guide lines, so you can line things up. Choose **Column grid** in the zoom menu, or press Shift+Cmd+7 (Ctrl+Shift+7). A wide window also has a **Column grid** button on the toolbar. It shows in **Edit** only and is never part of the site.

Open **Column grid settings…** in the zoom menu, or the arrow beside the button, to change it:

- **Columns**: **Site** follows your site's own count, with at most 8 on tablets and 4 on phones. You can choose 12, 8, 6 or 4, or type 1 to 24.
- **Max width** (200 to 4000 pixels), **Margin** (0 to 400) and **Gutter** (0 to 200): leave them empty to follow **Site styles**.
- **Color** and **Opacity** (5 to 100%): how the columns are drawn.
- **Column numbers**: numbers each column at the top. Right-click a number to open these settings.
- **Snap to grid**: widths and columns you drag catch on the grid while it shows.
- **Reset to defaults** puts it all back.

These settings are kept on this computer, so other people do not get them.

## Preview light or dark colors {#colors}

If your site has dark colors, choose **Preview colors** on the toolbar, or in the zoom menu when the window is narrow: **This computer's setting**, **Light colors** or **Dark colors**. This changes only what you see. Visitors get the colors your site's settings and their device choose. See [color schemes](help:styles.color-schemes).

The button is missing when the site has no dark colors.

## Preview with reduced motion {#reduced-motion}

Some people ask their device to reduce animation. Turn on **Reduced motion** in the zoom menu to see the page as they do. Entrances and other effects then stay still. The setting is not saved and is off each time you open the project. When it is off, the canvas follows this computer's own setting. See [motion](help:design.motion).

## The page shows a problem instead of loading {#problem}

If something on the page breaks, a card says so and that your work is safe.

- **Revert** undoes the change made before the problem started. It shows when Studio can tell which change that was.
- **Try again** loads the page again. A page that stops answering is reloaded for you, up to twice in five minutes. After that, the button is **Restart**.
- **Project health** lists what is wrong.
- **Open source** opens the code component that failed, when it is known.

If it keeps happening, see [troubleshooting](help:start.troubleshooting).

## Get back text you were typing when the page stopped {#unsaved-text}

If the page or Studio stops while you type on the canvas, your words are kept. A notice offers them, starting **Kept from before the editor stopped**:

- **Put back** returns them to where you were typing.
- **Review on page** shows in its place when the text there has changed since. Compare the two before you save.
- **Copy text** copies them, for when the place is gone.
- **Discard** drops them.
