---
id: start.projects
title: Open, move, copy and rename projects
summary: Open folders and ZIPs, decide whether to trust a project, move or duplicate it, and fix a project that is read-only.
aliases:
  - where are my projects saved
  - open a zip project
  - trust this project
  - copy a project
  - project is locked
  - icloud
  - dropbox
  - use studio on two computers
---

A project is a folder that holds everything in one website. Your recent ones are on [the Welcome screen](help:start.welcome).

## Open a project folder or ZIP {#open}

Press Cmd+O (Ctrl+O on Windows and Linux), or choose **Open project…** on Welcome, and select the project’s folder. On Windows and Linux, choose **Open project folder…** for a folder. **Open project…** there takes the project’s ZIP, or the `siteorigin.project.json` file in its folder. You can also drop either one on the Studio window.

If the folder you select isn’t a project but holds projects or websites, Studio lists them under **Choose a site to open**, even if there is only one. Select one and choose **Open**. For a finished website that is not a Studio project, the button is **Start a project from it**. In a very large folder, Studio may not look through everything and says so. If your site isn’t listed, choose the site’s own folder.

If you select a folder inside a project, Studio offers to open that project.

A project you open again starts on the page you last had open, with the element you last worked on there selected if it still exists.

Studio has one project open at a time. Opening another saves and closes the first.

## Open a project someone sent as a ZIP {#zip}

Open the ZIP file with **Open project…**. Studio asks where to put the project, then unpacks it into a new folder there. It only reads the ZIP, so the file stays as it was. If it won’t open, see [why Studio refuses a ZIP](help:start.projects#zip-refused).

From then on, open the new folder, not the ZIP. Opening the ZIP again makes another copy without your changes.

**Cancel** removes the unfinished copy, until the last moment. If there isn’t enough space, free some or choose a folder on another drive.

If Studio was closed while unpacking, Welcome shows a notice that it was interrupted. Choose **See what it left** to open the copy, look at the folder, leave it as it is or clear it away.

## Studio won’t open a project ZIP {#zip-refused}

Studio checks the whole ZIP before it unpacks anything. If it refuses one, nothing is unpacked and the ZIP isn’t changed. The message gives the reason.

Ask the sender for another file when the ZIP:

- **Holds the finished website**: that is the version for visitors, which Studio can’t edit. Ask for the **Editable project** instead. They can follow [Hand over an editable project](help:editing.publishing#handoff).
- **Doesn’t hold a Studio project**: check that you chose the right file. To bring in another kind of site, see [Import a website folder](help:importing.website-folder) or [Import from WordPress](help:importing.wordpress).
- **Is damaged or incomplete**: download or copy it again first. If that fails, ask for a new one.
- **Holds more files or folders than a project can**: the limit is 20,000 files and folders together. A folder zipped by hand can include extra tool files. An **Editable project** ZIP made in Studio leaves those out.
- **Has a file name that can’t be used**: some names don’t work on every computer, such as `con` or one that ends with a dot. Two files whose names differ only in capital letters or accents are refused too. The message shows the name, so the sender can rename the file and make a new ZIP.
- **Has a file that would be saved outside its folder**: don’t extract it yourself. Ask the sender where it came from.

Extract the ZIP with your computer’s own tools, then [open the project folder](help:start.projects#open), when the ZIP:

- has a password
- is split into several parts
- is too large to open here, or would take more than 2 GB once extracted
- uses a kind of compression Studio can’t read

## Should I choose “Trust and open”? {#trust}

A project can contain code that runs on your computer to build its preview. Studio asks **Trust this project?** the first time you open a folder it doesn’t know, including one you moved, copied or unpacked.

The dialog lists what is in the project, such as custom code components or added packages. Choose **Trust and open** if you know who made it. If you are not sure, choose **Cancel**. Nothing in it runs, and nothing is changed.

Studio doesn’t ask again for that folder unless the files that build its preview change. If it asks about a project of your own and you don’t know why those files changed, cancel and find out first.

## Find where a project is on my computer {#where}

Open the project’s menu in the toolbar and choose **Show project folder**. Your file manager opens at the folder. Recent projects on Welcome also show where each one is.

New projects go into the folder you last created one in, which is `SiteOrigin` in your home folder to begin with.

Avoid changing files in the folder by hand unless you know what they are. [What is in a project folder](help:code.project-files) explains them.

## Move or rename a project’s folder {#move}

1. Choose **Close project** in the project’s menu.
2. Move or rename the folder in Finder or your file manager.
3. Open it from its new place. On Welcome, choose **Find folder…** on the card that says **Folder not found**.

Studio asks you to trust the project again, because the place is new. If it publishes to a host, Studio also asks whether to **Keep publishing there**. See [Publish a copied or moved project](help:publishing.choose-a-host#copied-project).

If you move the folder while the project is open, the project becomes read-only. Close it, then open it from where it is now.

## Change a project’s name {#rename}

Open the project’s menu in the toolbar and choose **Rename project…**. Type the name in **Name in Recent projects**, up to 80 characters.

This name shows in Studio only: in your recent projects, the toolbar and the window title. Leave it empty to use the site’s name. To change the name visitors see, [edit the site details](help:site.details). Renaming does not rename the folder.

## Duplicate a project, or use it to start another site {#duplicate}

Open the project’s menu and choose **Duplicate project…**. Then choose what to make:

- **An exact working copy**: everything as it is now, including the business details, settings, brief and tasks. Use it to try a big change. Undo steps, saved versions, notes, AI chats, private files such as `.env` and the host you publish to stay with the original. The tasks are copied.
- **A new site from this one**: the same pages, designs and styles for another client. The site takes the copy’s name. Its public URL, business details, analytics, verification, redirects, form destinations, brief and tasks start empty.

Give the copy a name, choose its folder, and choose **Duplicate**. Afterward choose **Open copy**, or **Keep editing here** to stay in the original.

The original is not changed. If a change isn’t saved yet, Studio says so and copies nothing until you save or discard it.

To try a few design ideas without a second project, use [variations](help:history.versions#variations).

## Close a project {#close}

Choose **Close project** in the project’s menu, or press Shift+Cmd+W (Ctrl+Shift+W on Windows and Linux). Studio finishes saving and returns to Welcome.

If a field holds something Studio can’t save, it asks **Leave without your last change?** Choose **Keep editing** to go back to it, or **Leave without it** to discard that text. Everything else is already saved.

On a Mac, closing the window leaves Studio running and your project open. Choose a command from the **File** menu or the Dock icon to bring the window back. Before you move the project’s folder or open it on another computer, choose **Close project** or quit Studio. If you are a guest in a live session, closing the window leaves the session. On Windows and Linux, closing the window quits Studio. Either way, Studio first saves what you are typing, or asks if it can’t.

## Why is my project read-only? {#read-only}

**Read-only** in the status bar means you can look through the project but not change or publish it. In your own project, choose it to see the reason.

- **The project is open on another computer, or another copy of Studio took it over**: close it there, then open it again here.
- **Its theme isn’t on this computer**: choose it to open **Project health**, which offers the theme as a download or says what else you can do. The project then reopens to edit.
- **Its folder was moved, renamed or deleted, or holds another project now**: close the project and open it from where it is now.
- **Its undo history can’t be read**: check that the drive is connected and its files are downloaded, then open it again.

If the other copy is no longer running, for example after a computer crashed, open **Project health** and choose **Unlock…**, then **Unlock and edit**. Do this only when you are sure. If both copies stay open, each can overwrite the other’s changes. Unlocking deletes nothing.

## Keep a project in a cloud folder {#cloud}

You can keep a project in iCloud Drive, Dropbox or another synced folder. Follow two rules:

- Edit on one computer at a time. Close the project and let the drive finish syncing before you open it on another.
- Keep the files on your computer if you will work offline. A drive that saves space can leave them only in the cloud.

On a Mac, if some files are only in the cloud, Studio downloads them before it opens the project. **Cancel** stops the opening, and files that already arrived stay on your Mac. If they can’t be downloaded, connect to the internet and try again.

If the project was edited in two places before the drive synced, the drive may make a second copy of a file. **Project health** then lists it, and you choose which version to keep. The other one isn’t deleted.

A synced folder is not a full backup, because a mistake syncs too. Keep [backups](help:history.backups) as well. To work at the same time as someone else, use a [live session](help:together.live-sessions).

## Share a link that opens a project in Studio {#links}

This is for people who write web pages or documents. A page or document can hold a link that opens Studio at a project.

To open a folder on the same computer, give its full path:

`siteorigin://open?folder=/Users/sam/SiteOrigin/bakery%20site`

To open a project from a Git repository, give its address:

`siteorigin://open?repo=https://github.com/example/bakery&branch=main&page=/contact/`

Write each space as `%20`, and encode other special characters the same way. In a repository link you can leave out or add:

- `branch`: a branch other than the usual one.
- `path`: the project’s folder inside the repository.
- `page`: the page to show, starting with `/`.

These work only with `repo`. A `folder` link takes the path alone.

A repository link needs an up-to-date Git installed on your computer. The Git that comes with Studio can’t download a project this way.

Studio always asks first, with **Open this project folder?** or **Clone and open this repository?** The dialog shows the folder, or the host, repository and place it will be downloaded to. If you didn’t expect the link, choose **Cancel**. A project that is new to your computer also asks whether you trust it.

## A link that opens Studio is refused {#link-refused}

Studio refuses a link it can’t check safely, and the message gives the reason. Ask whoever made the link to correct it.

For a folder link:

- Use the full path on this computer. A network share address and the top of a disk are refused.
- Leave out `branch`, `path` and `page`.

For a repository link:

- Use an address that starts with `https://` or an SSH address. `http://` is refused.
- Use the name of a public host, such as github.com. IP addresses, port numbers and names on a local network are refused.
- Leave user names and passwords out of an `https://` address. An SSH address can have a user name, but no password.

If a message says your computer doesn’t have Git or its Git is too old, open the link again after you:

- **On a Mac without Git**: run `xcode-select --install` in Terminal to install Apple’s command line tools.
- **On a Mac with an old Git**: install the latest one from git-scm.com or with Homebrew.
- **On Windows and Linux**: install Git, or update it to the latest release.

If the address is right but the download fails, check your connection and that you have access to the repository. A download that takes longer than 10 minutes is stopped. You can always download the project yourself and [open its folder](help:start.projects#open).

## “Couldn’t open project” {#wont-open}

This means a file the project needs is missing or damaged. The dialog says which one.

If it lists saved versions, select one under **Restore a saved version** and choose **Restore and open**. The files as they are now are kept in the project’s `.siteorigin/recovery` folder.

If no saved version can be read, copy the project’s files back from a backup or an earlier copy, then open it again. **Show in folder** opens the place. **Remove from Recent projects** takes the project off Welcome without deleting anything. See [Recover work](help:history.recovery).

If the project was copied or downloaded, the copy may be incomplete. Copy it again first.
