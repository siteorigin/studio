---
id: history.git-snapshots
title: Record your project’s versions with Git
summary: Turn on Git snapshots, see what they add to saved versions, and how they differ from publishing to Git and your own repository.
aliases:
  - commit
  - version control
  - versions.git
  - repository inside project
---

Git is a tool that developers use to record the history of files. **Git snapshots** makes Studio store each saved version in a Git history of its own. You don’t need it to save and restore versions, and you don’t need to know Git to use it.

## Turn Git snapshots on or off {#turn-on}

Open **App settings**, choose **General** and turn on **Git snapshots**. It is off until you do. It applies to every project you open on this computer.

Studio uses the Git built into the app, so there is nothing to install. A line under the switch says when it is ready.

After that, save versions as usual with **Save version…**. Those stored this way are marked **In Git** in the version list. If you turn the setting off later, those versions still open and restore, and new ones are stored without Git.

## What Git snapshots record and restore {#what-it-adds}

A normal saved version holds the pages, settings and media. With Git snapshots, it also records the other files of the site, such as code you wrote by hand and setup files.

- **Restoring brings back pages, settings and media.** It doesn’t copy hand-written code from the snapshot. The review lists the other files that differ so you can compare them.
- **After a restore, Studio saves the result as its own version**, named after the one you restored.
- **Deleted versions leave their snapshot behind.** Deleting removes the version from the list, but doesn’t free its space. The bottom of the list says how much the version history uses.

Private files, credentials, the project summary, AI working notes and the to-do list are kept out of the Git history. Restoring a version still brings back the to-do list it had, because Studio keeps that beside the history.

## Git snapshots, your own repository and publishing to Git {#difference}

These three are separate:

- **Git snapshots** are kept inside the project, in `.siteorigin/versions.git`. Studio never sends them anywhere, though a cloud drive that syncs the project folder copies them too. They don’t use your Git name or email.
- **Your own repository**, if the project folder has a `.git` folder, belongs to you. Studio doesn’t save versions to it.
- **Publishing to Git** sends the finished website to a service such as GitHub. See [how to publish with Git](help:publishing.git).

Git snapshots are not a backup, because they are on the same drive as the project. [Set up automatic backups](help:history.backups) as well. Backups leave this history out.

## Fix a damaged Git history {#damaged}

Studio says “The project’s version history is damaged” when it can’t write to the Git history, for example after a disk problem or if files in it were deleted. Your site isn’t affected.

Turn off **Git snapshots** in **App settings** and save the version again. It is stored without Git. Do the same if Studio says a file, or the site’s files together, are too large for a version. A snapshot takes files of up to 64 MB each and 1 GB in all. You can also make the file smaller. If the line under the switch says the built-in Git couldn’t start, you can’t save versions until it does. Restart Studio, and turn the setting off if it still fails.
