---
id: health.overview
title: Find and fix problems with Project health
summary: See what is wrong with the website before it goes out, go to each problem, and tune or turn off checks.
aliases:
  - site health
  - project errors
  - warnings
  - broken links checker
  - site audit
  - pre-launch checklist
---

**Project health** checks the whole project as you work and lists what visitors, search engines or the website build would trip over. Open it from the status bar at the bottom of the window, or choose **Project health…** in the Command Menu.

## What to fix before the website goes out {#before-launch}

Use this list to check that your site is ready to go online. Open **Project health** and work down **What visitors will meet**:

1. **Problems**: fix these first. Some stop a save, an export or a publish.
2. **Warnings**: the website can go out, but something won't look or work as it should.
3. **Review before publishing**: details that came with the starter and an empty Home page, set apart on a site that has never been published.
4. **Search & AI**: what keeps people from finding the site. See [the SEO view](help:seo.overview#find-problems).
5. **Sample content**: the starter's words, photos and prices. See [reviewing sample content](help:editing.publishing#sample-content).
6. **WordPress migration**: only on a site you imported. See [checking the old addresses](help:importing.wordpress-checks).
7. **Notes**: suggestions. Read them, and ignore the ones that don't suit your site.

Then run the two checks that need a finished page: [performance](help:health.performance#measure) and [the responsive layout](help:health.responsive#run).

The Export and Publish dialogs list the same findings that matter there, with the same buttons. The large button at the top of Project health takes you to what matters most.

## Go to a problem and fix it {#fix}

Each finding says where it is, what is wrong and what to do. Its buttons depend on what it found:

- **Show on page**, **Open page** or **Show section**: opens the page and selects the element.
- **Go to form**, **Go to Public URL** and others like them: open the setting to change.
- **Show headings**: opens the page's [heading outline](help:health.accessibility#headings).
- **Open in Assets**: shows the file in your library.
- **Edit code**: opens a code component at the line. It needs Developer mode and an editable project of your own, not one you joined as a guest.
- **Write with AI**: writes the missing alt text of a picture right there, without opening the chat.
- **Page to link to**: gives a new page to a link whose page went away when the site was redesigned. Choose the page, then **Change here**, or **Change everywhere** for every link to that old page. In a synced entry, change the link at its source. Guests don't see this, and it isn't there in a read-only project.
- **Give it room**, or **Give them room** for several: gives a box that can squeeze down to nothing a size. It isn't there in a read-only project, while the design is locked, or for a guest who can't change the design.
- **Fix with AI**: hands the problem to the assistant.

After you follow one, open Project health again and choose **Carry on in** and the list's name to return to where you were. A finding goes away by itself when the problem is gone. The same finding in several places on a page is shown once. Under it, a line such as "In 4 places" has a button for each place.

## Ask the assistant to fix a finding {#fix-with-ai}

Choose **Fix with AI** beside a finding. Studio opens the chat with a request that names the problem and where it is. The changes are ordinary edits, so you can review them and [undo them](help:history.versions#undo).

The button shows only for problems the assistant can fix. It can't, for instance, choose your real address or connect a form to your account. It also needs AI to be [set up](help:ai.setup), and a request can cost money with your AI provider.

## What the severities mean {#severities}

- **Problem**: something is broken, such as a link to a deleted page. A problem that would damage the project stops the change that causes it. Others, such as a link to a draft, stop the website export.
- **Warning**: the website works, but part of it is missing, hard to use or not what you intended. Warnings never stop a save. They don't stop an export either, except for some sites with a [password page and no password](help:health.checks#blocking).
- **Note**: a suggestion, or something Studio could not check for certain.

The status bar counts problems and warnings. It doesn't count notes.

## Turn off a check you don't need {#turn-off}

Open the **Check options** menu (⋯) on a finding. Sample content has one menu for the whole list, beside its heading:

- **Turn off**: stops the check for everyone who works on the project. The assistant stops raising it too.
- **Show as**: lists it as an error, a warning or info instead.
- **Use the check’s own severity**: goes back to the original.

A line in Project health confirms the change and offers **Undo**. To turn a check on again, open **Checks turned off** in the list on the left, or the Project health card in **Site settings**, **Project**, and turn on its switch.

A finding that is an error by its own severity can't be tuned, because the website or the project depends on it. Sample content checks can be turned off, one kind at a time, but not shown at another severity. The menu isn't there in a read-only project or for a guest in a live session. Both can see which checks are off, but can't turn them on.

Turn off a check when it is wrong for the whole project. If only one place is right as it is, leave the check on, so it can still catch a mistake elsewhere.

## The project or website tools won't work {#not-working}

Project health also says when the editor itself is in trouble:

- **The preview couldn’t start.** Choose **Reinstall website tools**, or open the error details. A guest in a live session can only read the details.
- **This page couldn’t be previewed.** Undo your last change, or choose **Try again** on the preview itself.
- **A save that didn't finish.** Choose **Retry**. If you have checked that the content is right, choose **Mark as checked**.
- **A file changed in two places.** Compare the two versions and choose which to keep. See [recovering work](help:history.recovery).
- **Read-only.** Another copy of Studio may have the project open. Close it there first, then choose **Unlock…** if it is offered.
- **The theme is missing.** See [opening a project without its theme](help:health.upkeep#missing-theme).
- **The host’s project is too large to share.** In a live session, a guest may not get the list of findings. The host still sees each one.
- **Copies made by a cloud drive.** Dropbox, iCloud and similar services can leave two copies of a file. Choose the one to keep.
