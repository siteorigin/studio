---
id: history.backups
title: Back up your projects automatically
summary: Choose a backup folder and schedule, see what a backup holds, restore one and fix backups that fail or wait.
aliases:
  - backup
  - Dropbox
  - Google Drive
  - lost laptop
  - disaster recovery
  - zip copy of project
---

A project lives in a folder on your computer. If that computer is lost or fails, the project goes with it, even when the website is online, because a published site can’t be opened for editing. Saved versions don’t help here, as they are in the same folder.

## Set up a backup folder {#set-up}

Studio can back up your website project automatically to a folder you choose.

1. Open **Site settings**, choose **Project** and find **Backups**. You can also choose **Backups** in the command menu, or **Set up backups…** in **Version history…**.
2. Choose **Choose backup folder…**.
3. Pick a folder that your cloud drive syncs, such as Dropbox, or one on another drive.

Studio makes the first backup a moment later, then one every day, and keeps the newest 7. Set this up for each project. The choice belongs to this computer, so if you work on the project on two computers, set it up on both.

The folder can’t be inside the project. If it is on the same drive as the project, Studio warns you, because one failure would lose both. Use **Change folder…** to move it.

## Change how often backups run and how many are kept {#schedule}

- **How often**: **Every hour**, **Every 6 hours**, **Every day** or **Every week**.
- **How many to keep**: from **The newest only** up to **The newest 50**. When a new backup is safely written, the oldest beyond that number are removed. The new one counts, so with **The newest only** it replaces the one before.

A backup is made when that time has passed and you have saved or published something since the last one. Opening a project without changing it makes none. Studio has to be running with the project open, and a project that is open read-only isn’t backed up.

If you choose to keep fewer, Studio says how many will be removed. To make one now, for example before a big change, choose **Back up now**.

## What a backup contains {#contents}

Each backup is a ZIP file of the whole editable project as it was at that moment, with its pages, posts, drafts, pictures, styles, project summary and to-do list.

It doesn’t contain:

- saved versions, your undo history or local Git history
- your AI chats, and the designs of branches and other chats that aren’t on the canvas
- contributor links, and writers’ work that you haven’t accepted yet
- pinned notes and captured client review rounds
- private files such as `.env`
- your hosting connections and API keys, which are kept with the app and not in the project

If your site asks visitors for a password, the backup keeps it in scrambled form.

Anyone who has the ZIP can open the project, so keep the folder private.

## Restore a project from a backup {#restore}

1. In Studio, choose **File > Open Project…**.
2. Choose the backup’s ZIP file. The name has the site’s name and the time it was made.
3. Choose where to put it, and agree to trust the project when you’re asked.

It opens as a separate project in a new folder. Your current project isn’t changed, so you can compare the two. A pinned version called **Recovered copy** is saved so you can return to that starting point.

On a new computer, install Studio first, then connect your AI provider and hosting account again before you publish. The new copy has no backup folder yet, so set one up.

## Check that your backups are safe {#status}

**Backups** in **Site settings** says when the newest backup was made, how many the folder holds and whether a copy would survive losing this computer. **Project health** shows the same under **Backups**.

What it can say:

- **Backups are in Dropbox.**, or another cloud drive: once they have synced, you can recover them from another computer.
- **Backed up to another drive.**: they are safe as long as that drive isn’t lost along with the computer.
- **Backups stay on this computer.**: choose a folder on another drive or in a cloud drive.
- **Backups may stay on this computer.**: Studio can’t tell which drive the folder is on. A folder in a cloud drive settles it.
- **Only on this computer.**: no backup or synced copy was found for this project.
- **No backup is in the backup folder.**: they were moved or deleted. Choose **Back up now**.

If the project is itself in a cloud drive’s folder, or in a Git repository that you push to another computer, Studio mentions that too, with **The project folder syncs to** and the drive’s name, or **Pushed commits are kept off this computer.** Such a copy holds only what has synced or been pushed.

Open a backup now and then to check that it works.

## A backup failed or is on hold {#problems}

- **The last automatic backup failed.**: read the reason. Usually the drive is disconnected or full. Fix that, then choose **Back up now**. Studio also tries again by itself. You can keep editing meanwhile.
- **A backup is due, but it is on hold.**: something needs you first. If a file has two versions to choose between, choose one in **Project health**, so the backup doesn’t lose the other. A save that failed or didn’t finish needs you there too. If the AI is working, the backup is made once it finishes.
- **A backup is owed, but couldn’t be recorded.**: Studio couldn’t write down that a backup is due, for example because the disk is full. If you quit now, your latest changes may be left out of it. Free some space and choose **Back up now**.
- **Older backups were kept**: the drive couldn’t confirm the newest one, or a file has two versions, so Studio removed none. The folder may hold more than you chose.
- **Backup settings can’t be changed for now.**: Studio can’t read its own record. The backups you have are safe, and it tries again shortly.
- **This project’s automatic backups were set up in the folder it was in before**: you moved the project folder, and Studio couldn’t move its backup record to match, for example because the disk is full. No automatic backups are made until it can. Free some space and leave the project open: Studio tries again about every 15 minutes. If you close the project first, check **Backups** when you open it again, and choose the backup folder again if none is set. Backups already made stay where they are.

## The newest backup is missing a picture or font {#missing-file}

**The newest backup is missing a file the site uses** means a picture or font is gone or damaged in the project. Choose **Open Project health…** to put it back.

While files are missing, Studio keeps the last backups that still have them, even past the number you chose to keep, and lists their names. If one **couldn’t be checked**, it may be stored only online, so let your cloud drive download it. If no backup has the file, add it to the project again.

## Stop automatic backups {#turn-off}

In **Site settings**, under **Project**, choose **Turn off backups**. The backups already made stay in their folder. Delete them yourself if you don’t want them.
