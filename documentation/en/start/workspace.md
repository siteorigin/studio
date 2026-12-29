---
id: start.workspace
title: Find your way around the editor
summary: What the toolbar, side panels and status bar do, how to make room for the page, and what the save status means.
aliases:
  - editor interface
  - where is the sidebar
  - panel disappeared
  - toolbar buttons
  - make the page bigger
  - autosave
  - dark mode editor
---

The page is in the middle. The toolbar runs along the top, tools for the site’s structure are at the left, settings for what you select are at the right, and the status bar is along the bottom.

## The panels on the left {#left-panels}

The strip of buttons at the left edge opens one panel at a time. Choose the open one again to hide it.

- **Pages**: the site’s pages, their order and the **Get started** list.
- **Layers**: every section and element on the page, as a tree. See [Layers](help:design.layers).
- **Insert**: sections, elements and components to add. See [Insert](help:design.insert).
- **Components**: the reusable components in this project.
- **Assets**: pictures, files, fonts and other media.

Three more open a workspace of their own over the page:

- **Content**: blog posts and other collection entries.
- **SEO**: search titles, descriptions and social sharing.
- **Site settings**: details, languages, privacy and other choices for the whole site.

To go back to the page from one of these, press Esc. If you have an entry open in **Content**, or a page or entry open in **SEO**, Esc steps back out of that first.

If the project’s design is locked, **Insert** and **Components** are not shown. As a guest in a live session, you see only the panels your role can use.

## The panels on the right {#right-panels}

- **AI**: the assistant’s chat. The button shows a turning arc while the assistant works, and a question bubble when it needs your answer.
- **Inspector**: settings for the section, element or page you selected. See [Inspector](help:design.inspector).
- **Site styles**: colors, fonts, spacing and theme for the whole site. It is hidden while the design is locked.

One shows at a time. Choose the open one again to hide the panel.

## The toolbar, from left to right {#toolbar}

- **App** and the project’s name: two menus, listed in [the App and project menus](help:start.workspace#app-project-menus).
- The page’s name: go to another page or collection page, or choose **Add page…** if the design isn’t locked.
- The [save status](help:start.workspace#save-status).
- **Preview width**: show the page at wide, desktop, tablet or phone size, or type a width from 240 to 2560 pixels.
- **Zoom**: zoom the page, fit it to the window, compare sizes and reduce motion.
- **Column grid**: show a guide over the page in **Edit**. In a narrower window it is in the **Zoom** menu.
- **Preview colors**: see the light or dark version. It appears only if the site has dark colors.
- **Edit** and **Preview**: change the page, or use it as a visitor.
- **Comment pins**: click places on the page to pin comments for the AI, then [send them together](help:ai.context-and-attachments#pins). The button shows in your own project when AI features are on.
- **Undo** and **Redo**: their tooltips name the change.
- **Notes & tasks**: [a to-do list and notes](help:together.brief-tasks-notes) for you and the people you work with. Visitors never see them.
- **Share**: invite someone to [a live session](help:together.live-sessions), save pages for [client review](help:together.client-review), or make a [link for a contributor](help:together.contributors).
- **Publish**: put the site online, or export it. Once the project publishes somewhere, the site’s status shows beside it. With a connected host, the button becomes [**Publish changes**](help:editing.publishing#publish) when you have edits to send, and goes away while the live site is up to date.

As a guest in a live session, you see the session’s status and **Leave session** in place of **Share** and **Publish**.

While **Content**, **SEO**, **Site settings** or the expanded **Assets** view covers the page, the controls for width, zoom, colors, **Edit** and **Preview** are put away.

On Windows and Linux, the **Menu** button at the far left holds the application menu. F10 opens it.

[Preview your pages](help:design.preview) covers the width, zoom and color controls in full.

## What is in the App and project menus? {#app-project-menus}

**App** is for Studio itself:

- **All projects**: closes this project and goes to Welcome.
- **Open recent**: up to five other projects. One marked **Not found** has moved.
- **New project…**, **Browse themes**, **Open project…**, **Import…** and **Join live session…**
- **App settings…** and **Keyboard shortcuts**

On Windows and Linux, **Open project…** takes a project’s ZIP or its `siteorigin.project.json` file. To open a folder, choose **Menu**, **File** and then **Open Project Folder…**, or drop the folder on the window.

The menu with the project’s name is for this project:

- **Home**: goes to the home page.
- **Welcome note**: shows the note that came with the project, if it has one.
- **Show project folder**: opens it in your file manager.
- **Code workspace…**: with **Developer mode** on.
- **Duplicate project…** and **Rename project…**
- **Version history…** and **Save version…**: see [saved versions](help:history.versions#saved-versions).
- **View as**: see the project [as a client or copy editor](help:start.workspace#view-as).
- **Lock design…**: marked **Locked** when it is on.
- **Close project**

A dot on the project’s menu means you have edits that aren’t in a saved version yet. Point to the menu to read whether one is due.

In a narrow window the project’s menu is not shown separately, and its items, with the dot, are in **App**. As a guest in someone’s live session, **App** has **Leave live session…** and your own settings. While you view the project as another role, the project’s menu is shorter. For **Copy editor**, **App** is too.

## What the save status means {#save-status}

Studio saves each change to your computer as you make it. The toolbar shows where that stands. When something needs you, the status is a button. Choose it to go to the field, notice, question or **Project health** entry it is about.

- **Saved**: everything is saved on this computer. It does not mean the live site has it.
- **Saving…**: a change is being written.
- **Unsaved change**: you are still typing in a field. Press Enter or click away to save it.
- **Not saved**: Studio could not take what you typed. The field says why.
- **Edit on hold**: an edit you made needs an answer from you. The notice at the bottom of the editor says what.
- **Save failed**, **Save not finished** or **Save incomplete**: Studio could not write to your disk. See [what to do about each](help:history.recovery#save-failed).
- **File conflict**: a file changed both in Studio and outside it. Open **Project health** to choose which to keep.
- **Page pending**: you are adding a page. Choose **Add page** in its form to create it.
- **AI is working**, **AI is checking** or **AI is waiting for you**: the assistant is changing the project, or has a question in the **AI** panel.
- **Stopping AI…** or **Undoing AI changes…**: you stopped a request, and what it changed is being taken back.

Cmd+S (Ctrl+S on Windows and Linux) saves the field you are typing in at once. If a save fails, see [Studio says a change could not be saved](help:start.troubleshooting#save-failed).

## The status bar at the bottom {#status-bar}

- The preview’s state, such as **Preview ready** or **Starting preview**. If it is **Preview problem**, **Preview unavailable** or stopped, choose it to open **Project health**.
- **Reading** a file’s name: an import is being read. Choose **Cancel** beside it to stop.
- **Read-only**, if the project can’t be edited. In your own project, choose it to see why. In a live session, point to it instead. In a live session, **Copy editing** means you can change words and pictures but not the design. It changes to **Read-only** while the host pauses editing.
- **Kept text**, with a number: text you typed in a live session that may not have reached the host. Choose it to read and copy that text.
- **Branch** and its name: you are working on a separate AI design. Your edits, **Publish** and **Export** use that design until you switch back. See [branches](help:ai.branches-and-variations#current-branch).
- **Design from** and a chat’s name: opening that chat put its design on the canvas in place of the one you were working on. Choose it to [switch back](help:ai.chat#chat-design).
- The path to what you selected. Choose a parent in it to select that instead. A button with three dots holds the parents that don’t fit. If you selected several things, it also shows how many.
- A style you copied, ready to apply to something else.
- **Hide sidebar and fit page**, when the page is too small to read comfortably.
- **Welcome note**, if the project came with one.
- **Project health**: the number of problems or warnings, **Review before publishing**, or **No problems**. Choose it to open the list. See [Project health](help:health.overview).

With **Developer mode** on, **rev** and a number show which revision of the project you have. The number goes up with each change.

## Resize or hide a side panel {#panel-size}

Drag the line between a panel and the page. Double-click the line to go back to the default width.

- The left panel can be 200 to 420 pixels wide, and starts at 260.
- The right panel can be 300 to 560 pixels wide, and starts at 320.

The page always keeps some room, so a panel may stop before its widest. Right-click the line, or click the grip on it, for **Narrower**, **Wider**, **Default width** and a command to hide the panel.

With the keyboard, move focus to the line, then use the arrow keys to resize. Home and End go to the narrowest and widest, Enter hides or shows the panel, and Shift+F10 opens the menu.

Cmd+\ (Ctrl+\ on Windows and Linux) shows or hides the left panel, and Shift+Cmd+\ (Ctrl+Shift+\) the right one. Studio remembers the widths for each project.

## Get more room for the page on a small screen {#small-screen}

Press Shift+Cmd+2 (Ctrl+Shift+2 on Windows and Linux) for **Hide sidebar and fit page**. Press it again to bring the panel back.

Other ways to make room:

- Close the right panel when you are not changing settings. In a narrow window a project can open with it closed, and it appears when you select something. Opening **Insert** can put the **Inspector** away too, until you leave **Insert**.
- Make Studio’s own text and controls smaller with **Decrease App Zoom** in the **View** menu. **Reset App Zoom** undoes it. If the app zoom is high, only one side panel fits at a time.
- Use a full-screen window.

In a narrow window the toolbar turns labels into icons and moves some controls into its menus. They all still work. The Studio window can’t be smaller than 1100 by 700 pixels unless your screen is.

## Find a panel or button that disappeared {#missing-panel}

- **A side panel**: choose its button at the edge of the window, or use the shortcut above.
- **Insert, Components or Site styles**: the design is locked, or you are viewing the project as another role. Open the project’s menu in the toolbar.
- **AI**: AI features are off in **App settings**, under **AI assistant**, or you are viewing the project as another role.
- **Any panel, in a live session**: your role doesn’t include it. Viewers and copy editors, for example, don’t have the AI. Ask the host to change your role.
- **Edit, Preview, zoom and width**: **Content**, **SEO**, **Site settings** or the expanded **Assets** view is over the page. Close it.
- **Editing tools on the page**: you are in **Preview**. Choose **Edit**.
- **Code views**: they need **Developer mode**, in **App settings** under **General**.

If a band across the top says you are viewing as **Client** or **Copy editor**, choose **Back to Author**. Any other command can be found by name in the [command menu](help:start.command-menu).

## See the project as a client or copy editor would {#view-as}

Open the project’s menu in the toolbar, go to **View as** and choose **Client** or **Copy editor**. The editor hides the tools that role doesn’t have.

Only your view changes. Edits you make are still saved to the project. **Undo** and **Redo** reach only the edits you make in this view. Choose **Back to Author** to return, or press Shift+Cmd+B (Ctrl+Shift+B on Windows and Linux).

**View as** is for a project of your own that you can edit. It waits while the AI is working, a publish is under way or a live session is running. If you are editing a component or a collection’s layout, leave it first. If **Design Variations** is open, close it.

To limit what someone else can change, see [Lock the design](help:together.content-mode) and [Live sessions](help:together.live-sessions).
