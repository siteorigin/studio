---
id: health.upkeep
title: Keep a project tidy and up to date
summary: Restore a missing theme, see saved copies and repaired files, remove unused styles and install component updates.
aliases:
  - saved copies
  - recovery folder
  - theme not installed
  - update components
  - remove unused styles
  - clean up project
---

**Project upkeep** in **Project health** holds the jobs that affect your project rather than your visitors. Each entry in the list on the left appears when there is something in it.

## A project opens read-only because its theme is missing {#missing-theme}

Studio doesn't include themes. It downloads the one a project uses. If that version isn't on this computer, the project opens read-only and a notice says which theme it needs.

- **Download** followed by the theme's name: gets the version the project was made with. Nothing in the design changes, and the project then opens for editing by itself.
- **Download and update to**: gets a newer version and moves the project to it. The look can change, so make a copy of the project folder first if you can't risk that. If the newer version is already on this computer, the button says **Update to**.
- **Reopen to edit**: shows when the theme has since been installed another way.
- **Check again**: shows while Studio can't reach the theme catalog. Choose it once you are online.

**Cancel** stops a download until Studio starts to install it. If another theme is downloading, wait until it has finished.

A theme that was shared as a file isn't in the catalog. Ask the person who made it for the file and install it first. See [themes](help:styles.themes).

## Update theme components {#updates}

When a newer version of your theme or its sections is available, **Updates** in Project health offers it. Studio never changes your site without asking.

- **A new version of the theme**: download it first if it is still in the theme catalog. Open **What updating to** and the version **changes**, then choose **Compare your pages** to see your own pages before and after. Choose **Update to** and the version when you are happy with it. See [updating a theme](help:styles.theme-updates).
- **Newer theme components**: each row says what changes. Choose **Update** beside one, or the button that updates them all. There is no page comparison for these.

**Undo** takes an update back. Your content and settings stay either way.

A component you edited yourself is left as it is, because an update would replace your edits. The list says which ones and why. Updates wait while the project is read-only, or has files that changed in two places.

## Find a version Studio set aside {#saved-copies}

**Saved copies** lists files Studio kept when it could not use them. This happens when a file changed in two places and you chose the other version, or when a document went missing from the project. They are grouped by day.

- **View copy**: shows what is in it.
- **Copy text**: puts the text on the clipboard, so you can paste back a part you need.
- **Show in folder**: opens the folder that holds the file.
- **Remove from list**: takes it off the list. The file stays in the project's recovery folder. **Undo** lists it again. In a read-only project, neither is there.

Saved copies are not backups of your site. For those, see [backups](help:history.backups).

## Files kept by a repair {#repair-folders}

Before Studio restores a saved version over a damaged project, it keeps the project's documents, with its undo history and any unfinished save, in a recovery folder. **Folders to repair** in Project health lists those folders under **Files kept by a repair**. Choose **Show in folder** to look inside.

If a repair took more than one attempt, the folder marked **Before the first attempt** has your latest changes. **Before attempt 2** and later ones hold what the attempt before left, so some of their files can already be the saved version's.

Nothing in these folders is on your website, and Studio never deletes them. Once you have checked that the project is complete, you can delete them yourself to save space.

## Remove styles nothing uses {#unused-styles}

**Unused styles** lists the styles you added to Site styles, such as colors, spacing, shadows, fonts and text styles, that no page, component or other style uses. Theme styles are not listed. Studio also looks in your custom CSS, head code and code components, but not in code files you added to the project yourself. If you have any, check them before you remove a style.

Choose **Show in Site styles** to see one before you decide, or **Remove** to delete it. **Undo** brings it back. **Remove** isn't there in a read-only project or for a guest in a live session, and the whole list is hidden while the [design is locked](help:together.content-mode). An unused style does no harm, so leave any you plan to use.

## Fix the website tools and packages {#tools}

**Website tools** says whether the software that builds and previews the site is ready. If the preview fails, or tools are missing after you move a project, choose **Reinstall**. Your content isn't touched. The button isn't there in a read-only project, or for a guest in a live session.

**Packages** appears while Developer mode is on, except for a guest in a live session. It counts the packages your code components can use, and lists warnings, newer versions and known security problems. With none, it says **No packages yet**. **Manage packages…** and **Review in Packages…** lead to the place where you change them. See [packages](help:code.packages).

**Backup** shows whether the project has a copy somewhere other than this computer. Guests don't see it. See [backups](help:history.backups).
