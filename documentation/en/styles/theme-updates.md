---
id: styles.theme-updates
title: Update a theme or repair a missing one
summary: Move a site to a newer version of its theme, compare pages first, and open a project whose theme is missing.
aliases:
  - theme update available
  - new version of theme
  - theme missing
  - project opens read-only
  - withdrawn theme
  - make my own theme
---

Each project remembers the exact version of the theme it was made with. A newer version never changes a site until you ask for it.

## Update a site to a newer version of its theme {#update-site}

When there is a newer version, a notice over the project says so. Choose **Review the update**, or **Download and review** if it isn't on this computer yet. Once it is downloaded, **Project health** opens at the update. You can also open **Project health** and look under **Updates** at any time. If the version is still only in the theme catalog, choose **Download** and its number there first.

The notice doesn't show in a read-only project, in someone else's live session, or while the [design is locked](help:together.content-mode).

1. Open **What updating to** and the version, to read the list of changes.
2. Choose **Compare your pages** to see them before and after.
3. Choose **Update to** followed by the theme and version.

Your pages' content and settings stay, and you can undo the update.

**Dismiss** hides the notice on this computer until a later version comes out. The update stays in **Project health**.

If the site can't be updated yet, **Project health** says what has to be done first. Usually your site uses a font or a style that the newer version no longer has. Choose another font, or reset the style, as the message says. An update also waits until files that were [changed in two places](help:history.recovery#conflicts) are settled.

## Preview your pages before a theme update {#compare}

**Compare your pages** shows your own pages **Before** and **After**, side by side. Your site does not change while you look.

- Choose a page, post or other collection entry from the list at the top.
- Use **Page width** to compare at desktop or phone size.
- Scroll one side and the other follows.

If part of the page would not work after the update, the comparison says so and holds its update button. Check both sizes, because a page can break on a phone only. To update anyway, choose **Close** and use the update button in **Project health**. If nothing is wrong, choose the update button here, or **Close** to leave the site as it is.

Look at the home page, one ordinary page, and any page you styled by hand.

## Update theme components on their own {#components}

A component is a section or part that the theme supplies. **Project health** lists those with an update, and what changes in each.

Choose **Update** beside one. When there are two or more, **Update** with the number of components does them all. Text and settings on your pages stay, and you can undo it.

Some components are left as they are. Open the fold that says why to see which. Common reasons are:

- **You edited its design**, so updating would replace your edits.
- **Another component is built on this version**, or it is part of a group that has to change together.
- **It comes from a newer version than the one installed**. Update the theme on this computer first.
- **The newer version no longer has something your pages use**. The reason names it.

To use the theme's new version of one, insert a fresh section from [Insert](help:design.insert) and move your words across.

## Fix theme sections that no longer offer copy editing or outlines {#other-release}

A section stops offering these when it comes from a different version of its theme than the one installed. It looks the same and your website isn't affected.

Open **Project health** and look under **Updates**. If the section is in the list with an update, choose **Update**. If the list says it **can't be updated**, open **Why** to read the reason. You can keep the section as it is, or replace it with a fresh one from [Insert](help:design.insert).

## Update an installed theme on this computer {#update-installed}

Open **App settings**, choose **Themes**, and choose **Update** beside the theme. Read what happens to your projects, then choose **Update** again. This downloads the newer version for new projects.

Projects made with the older version keep their look until you update each one. Studio keeps the older version on this computer while the open project or one of your recent projects needs it, and for about 30 days after that. A project that is no longer in your recent projects can then open read-only until you [get its theme again](help:styles.theme-updates#missing). If that theme came from a file, keep the file. A [withdrawn version](help:styles.theme-updates#withdrawn) is not kept.

You can usually update the theme of the project you have open. If the button is unavailable, read the line beneath the theme. The update waits while AI is changing the site, or when the open project has no copy of its own version to fall back on. Open another project first in that case. You also need an internet connection.

## Know what a withdrawn theme version means {#withdrawn}

**Withdrawn** means that SiteOrigin has taken back a version of a theme, for example because of a serious fault. It is no longer offered for download.

Update the theme in **App settings**, under **Themes**, if a newer version is available. The withdrawn version isn't kept beside it. Projects made with it then open read-only and offer the newer version in **Project health**.

Your published website keeps working. To give it any fixes from the newer version, update the project and publish it again.

## Open a project whose theme is missing {#missing}

A project opens read-only, with no preview, when the version of the theme it was made with isn't on this computer. This is common when a project comes from someone else. Nothing in the project is lost.

Open **Project health** and use the button it offers:

- **Download** and the theme: gets the same version. The project then reopens for editing.
- **Download and update to** or **Update to** a version: used when the original can't be downloaded. The site moves to the newer version.
- **Reopen to edit**: the theme is installed now.
- **Check again**: tries the catalog again after you connect to the internet.

If there is no button, the message says why the theme can't be downloaded and what to do.

If the theme came from a file, ask for that file and [install it](help:styles.themes#install-file).

## What the theme card says when a theme can't be used {#blocked}

Open **Site styles**. If the project's theme is the reason it is read-only, the theme card says which problem it has:

- **Not installed**: the theme isn't on this computer. [Install it](help:styles.theme-updates#missing), then open the project again.
- **Couldn't load**: the theme is here but damaged. Install a fresh copy of it. **Why it couldn't be loaded** has the reason.
- **Can't be used**: the installed theme isn't the copy this project was made with, or is another version. The card says whether to install a version, or to update the site in **Project health**. **Why it can't be used** has the details.

The card also shows the folder that installed themes go in.

If the card says the site **doesn't record which copy of the theme it was made with**, installing the theme won't open it. Open the project in the copy of Studio it was made with.

A message about a damaged theme record means that `siteorigin/theme-lock.json` in the project folder was changed or lost. Restore that file from a backup or from the person who sent the project.

**Change theme** is not offered in any of these cases. Repair the theme first, then open the project again to switch.

## Load a theme you are developing {#develop}

This is for people who build themes. You can work with a theme from its build folder without installing it. Set the environment variable `SITEORIGIN_DEV_PACKS` to the folder that holds your built theme releases, then start Studio. Separate several folders with `:`, or with `;` on Windows.

**App settings** then shows **Development themes** in **Themes**. It lists the folders, and any release that couldn't be loaded with the reason.

After you rebuild, choose **Reload development themes**. You don't need to restart.

Releases in these folders may bring their own code without a signature, so name only folders you trust. If a theme with the same ID is installed on this computer, the installed one is used. Remove it to work on yours.
