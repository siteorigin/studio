---
id: start.troubleshooting
title: Fix problems with Studio
summary: What to do when the preview won’t start, a change won’t save or the editor stops, and how to report a problem.
aliases:
  - crash
  - blank page
  - frozen
  - not responding
  - error message
  - something went wrong
  - bug report
  - support
  - log file
---

Your project is saved on your computer as you work, so closing and reopening it is safe. Try that first when something behaves oddly.

For other kinds of trouble, see [Publishing problems](help:publishing.troubleshooting), [AI problems](help:ai.troubleshooting) and [Recover work](help:history.recovery).

## The preview won’t start or stays blank {#preview}

Use these steps when the preview is empty or nothing loads. Starting usually takes a few seconds. The first time a project opens on a computer, setting up its website tools takes longer.

1. If it says it is taking longer than usual, choose **Restart preview**. While it is still setting up website tools, there is a **Project health** button instead. If it stopped, choose **Try again**. If it is paused, choose **Start preview**.
2. Open **Project health**. If it says the preview couldn’t start, choose **Reinstall website tools** if it is offered. Stay connected while it runs.
3. Close the project and open it again.

You can keep editing in **Layers** and the **Inspector** while the preview is down.

These messages have their own fixes:

- **The website tools could not be downloaded.**: check your connection. You need it only once for this.
- **Setting up the website tools stopped making progress**: a proxy, a network sign-in page or security software may be in the way. Sign in to the network, then try again.
- **Your disk is full.**: free some space.
- **The preview can’t run from this project’s location**: a folder in the project’s path has `#` or `?` in its name. Close the project, rename the folder or move the project, then open it again.
- **Windows needs a shorter folder path to start the preview.**: move the project closer to the top of the drive.

## One page can’t be previewed {#one-page}

If other pages work, something on this page failed to show. The notice over the page has these buttons:

- **Try again**: loads the page again and keeps your work as it is. It reads **Restart** if the page stopped responding.
- **Revert**: takes back the change made before the problem started. It shows only when there is one.
- **Project health**: opens the details.

If the cause isn’t clear, look for a code component or embedded code that was added or edited lately. Hide or remove it to check.

## Studio says a change could not be saved {#save-failed}

The message says which folder could not be written to and why.

- **Not enough space on the disk**: free some space.
- **The drive cannot be written to**: move the project to a drive you can save to.
- **The folder cannot be written to**: check its permissions, and whether security software is protecting it.

Then open **Project health** and choose **Retry**, if it is there. If not, make the change again. [What each save message means](help:history.recovery#save-failed) has more.

If a field shows **Not saved**, the text in it can’t be used as it is. It may be too long or not a valid address. Correct it, or press Esc in the field to put back what was saved.

## “A file changed in two places” {#file-conflict}

A project file was changed outside Studio while you also had a change to it. This happens when another app, a sync drive or a Git command edits the project folder.

Open **Project health**, look at the two versions and choose which to keep. Nothing is overwritten until you choose. For each button, see [Settle a file conflict](help:history.recovery#conflicts). To avoid conflicts, see [Work with code and synced files](help:editing.code-and-sync).

## The editor stopped working or freezes {#crash}

Saved work is not affected. In a project on your computer, text you were still typing in the **Inspector** or a code editor is offered back after the editor reloads. Words you were typing on the page come back in a notice. See [Get back text you were typing](help:design.preview#unsaved-text). What you see depends on what went wrong:

- **The editor reloads by itself**: carry on working.
- **The editor stopped working**: choose **Reload editor**. If that doesn’t help, choose **Close project** to go back to Welcome. **Copy details** copies what went wrong.
- **A page with Reload and Crash details**: the editor stopped more than three times in a minute, so Studio no longer reloads it for you.

If it keeps stopping:

1. Choose **Reload** once more.
2. If it stops again, quit Studio, open it and try another project. If only one project is affected, [restore an earlier version of it](help:history.versions#saved-versions).
3. [Report the problem](help:start.troubleshooting#report) with the crash details.

If **SiteOrigin Studio is not responding** appears while you are leaving, choose **Wait** to give it more time. **Leave Anyway** closes it, and a change that wasn’t saved yet can be lost.

If one panel says it stopped working, choose **Try again** in that panel. The rest of the editor carries on.

## “SiteOrigin Studio ran into a problem” {#ran-into-a-problem}

This message means something went wrong in the app itself. Your saved work is safe, but Studio may not work properly until you restart it.

1. If you were still typing something, choose **Keep Working**, copy that text into another app, then quit Studio. Don’t carry on editing.
2. If you have nothing to copy, choose **Quit**. Studio tries to save and close the project first.
3. Open Studio again.

If the message says the disk is full, new changes can’t be saved. Copy any text you were typing, quit, free up disk space and then open Studio again.

If it keeps happening, [report the problem](help:start.troubleshooting#report) and include what the message says after **Details**.

## Studio won’t open {#wont-open}

If you see **SiteOrigin Studio could not start**, your projects are safe. Choose **OK**, which closes Studio, and open it again. If it still doesn’t start, install the newest version over the one you have. Then report the problem at github.com/siteorigin/studio/issues, with what the message says after **Details**.

If nothing opens at all:

- **On a Mac**: check that you open it from **Applications** and that the installer matches your processor.
- **On Windows**: check that security software hasn’t blocked it. See [the SmartScreen warning](help:start.install#windows).
- **On Linux**: check that the AppImage is allowed to run as a program. See [Run the AppImage](help:start.install#linux).

If Studio says its themes could not be read, quit and open it again. If that doesn’t help, or Studio Help says it is not available, install the newest version over the one you have. Your projects are not touched.

## Outside links ask before they open {#outside-links}

When you follow a link in **Preview** to another website, an email address or a phone number, Studio asks before it opens your browser, email app or phone app. The question shows the real address, so check it first. This is only in Studio. Visitors to your site go straight there.

## Report a problem or a bug {#report}

1. Open **Help** and choose **Copy Build Details**.
2. Choose **Report a Problem…**. A new report opens in your browser, on GitHub. You need a free GitHub account to send it.
3. Paste the details. Say what you did, what you expected and what happened. Add a screenshot if it helps.

Nothing is sent until you submit the report yourself. Reports are public, so leave out passwords, keys and private details about you or a client.

Where a failure shows **Copy details**, use that too, because it says what went wrong.

## Find the log file {#log}

Open **Help** and choose **Show Log File**. Your file manager opens the folder with `main.log` in it.

The log lists errors and warnings, the version at each start, and what was done on a web server you publish to. It stays on your computer and is not sent to anyone. When it reaches about 1 MB, Studio starts a new one and keeps the last under the same name with `.1` added.

Read a log before you share it. It can hold folder names, project names and web addresses.
