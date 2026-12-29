---
id: styles.themes
title: Switch, install and remove themes
summary: Move a site to another theme and keep its content, make a redesigned copy, and manage the themes on your computer.
aliases:
  - template
  - change theme
  - redesign my website
  - sopack
  - install theme from file
  - theme marketplace
---

A theme supplies the layouts, sections, colors and fonts a site starts from. Themes come from SiteOrigin's theme catalog, or from a file someone gives you. To look through them, see [Browse themes](help:start.new-project).

## Switch this site to another theme and keep the content {#switch}

1. Open **Site styles**, choose **Basics**, then choose **Change theme**.
2. Pick a theme. If it isn't on this computer, choose **Download** and its name first.
3. Wait while Studio checks whether your site can switch to it.
4. Choose **Preview on your pages** to compare your pages now with how they would look.
5. In the preview, choose **Switch to** and the theme's name. You can also close the preview and choose **Switch theme** in the panel.

A switch restyles every page: its layouts, colors and fonts. Your content and the styles you changed are kept. Studio saves a version of the site first, and **Undo** on the theme card reverses the switch.

This works between themes of the same family, which share the same sections. Any other theme is marked **New copy**, and Studio offers a [redesigned copy](help:styles.themes#redesign). If a theme of the family is refused for this site, **Why it can't switch in place** gives the reason. If the check itself fails, choose **Check again**.

Compare your most important pages, including posts and other collection entries, at **Desktop** and **Phone** size. If part of a page breaks, the switch is held and the page and size are named. To stay with your theme, choose **Keep** and its name. To go on, fix that page and compare it again at the same size before you switch. Studio forgets the problem once you change the site or close **Change theme**, so it won't stop you if the page is still broken.

## Rebuild the site with a different theme in a new project {#redesign}

Use this when a theme can't take the place of the one you have, or when the project is open read-only.

1. In **Change theme**, pick the theme and choose **Create a redesigned copy…**.
2. Choose one of the theme's designs, then choose **Use this design**.
3. Check the site name and folder, then choose **Create project**.

The new project starts with the pages of the design you chose. Your site details, collections with their entries, and the files in **Assets** are copied into it. Collection layouts are made fresh for the new theme. A collection connected to an outside source stays connected.

Changes you made in **Site styles** and components of your own are not copied. The new site starts with the look of the design you chose. If you can edit the original, you can [save its styles](help:styles.library#save) and apply them in the new project. Only styles that both themes have, and those you added, come across.

Links in what was copied go to the new page at the same address. [Project health](help:health.overview#fix) lists any that have no match, so you can choose another page.

Your old pages are not copied, because their sections belong to the old theme. Keep the original project open to copy words from. It stays exactly as it was, so you can compare both and publish the new one when it is ready.

The name of the new folder ends with the theme, and it is placed beside the original project unless you choose another place.

## Install a theme from a file {#install-file}

A theme file ends in `.sopack`.

1. Open **App settings** and choose **Themes**.
2. Beside **Install a theme**, choose **Choose file…**.
3. Choose the file.

You can also choose **Install theme from file…** in the **Manage themes** menu of **Browse themes**.

Install files only from people you trust. A theme that SiteOrigin signed says **Signed by SiteOrigin**. The signature shows that the file has not been changed since. A theme without one can still be installed, but it can't bring its own code or use the name of a theme SiteOrigin publishes.

Installing a newer file of a theme you have replaces it, and [the older version is kept for a time](help:styles.theme-updates#update-installed) for projects made with it. An older file is refused.

## Fix a theme that will not install {#install-errors}

- **The file is not a theme**: choose the `.sopack` file itself, and download it again if it may be incomplete. The limit is 256 MB.
- **A newer version is installed**: if you really want the older one, remove the installed theme first. Projects made with the newer one then open read-only, and you can't remove the theme of the open project.
- **SiteOrigin did not sign it, or its signature does not match**: get the theme from the catalog, or a fresh file from its maker.
- **The theme catalog can't be reached**: check your connection and choose **Try again**. A saved copy of the catalog may be shown meanwhile, and installed themes keep working.
- **The open project uses this theme**, or **the open project's theme reuses code from this theme**: open another project, then install or update it. Most projects keep their own copy of the version they were made with, so you see this only for one that doesn't, or while AI is changing the site.

You can cancel a download while it runs. Nothing is installed until it has finished and been checked.

## See or remove the themes on your computer {#manage}

Open **App settings** and choose **Themes**. **Installed themes** lists each one with its version and where it came from. **Preview pages**, when the catalog has pictures of the theme, shows the pages of its main design.

A theme may also list earlier versions that are **kept too, for the projects made with** them. Each one goes by itself after about 30 days in which neither the open project nor a recent one needs it.

**This project's theme** marks the one the open project uses. **Update available** and **Withdrawn** are explained in [theme updates](help:styles.theme-updates).

Removing a theme also removes the earlier versions kept with it. Projects made with any of them open read-only until you install that version again, or update them to a newer one. To remove a theme, choose **Remove** beside it and confirm. The theme of the open project can't be removed. Websites you have already published are not affected, because they don't use the installed theme.

If a theme on your computer is damaged, it isn't offered. The theme card in **Site styles** says how many **installed themes couldn't be loaded**. Open **Why it couldn't be loaded** for the reason, then install a fresh copy of that theme from where you got it.

You can insert sections from any installed theme into any project, whatever theme that project uses. See [adding sections](help:design.insert).
