---
id: together.live-sessions
title: Host people in your project in real time
summary: Start and extend a session, admit or remove guests, lock it, limit access and AI use, and fix connection problems.
aliases:
  - screen share my site
  - co-editing
  - multiplayer
  - watch me edit
  - invite link expired
---

In a live session, people open an invite link and watch your project as you work on it, or edit it with you. It runs from your computer, so it works only while the project stays open there. For a quick start, see [how to invite a collaborator](help:editing.sharing#live). For exactly what guests may change, see [roles](help:together.live-roles).

## Start a session and choose how long it runs {#start}

In a live session, several people work on the website together at the same time.

1. Choose **Share** in the toolbar, then **Live session**.
2. Set **Session length**: **30 minutes**, **2 hours**, **8 hours** or **Until closed**. It starts at 2 hours.
3. Choose **Start live session**. The invite link is copied for you.
4. Send the link to the people you want in the session.

Anyone with the link can ask to join, but nobody sees the project until you admit them. **Until closed** runs until you close the project, for 24 hours at most.

If the project has notes, the popover says how many carry into the session. Everyone you admit can read them, resolved notes included, and see who wrote them. Choose **Review notes** first and delete any you want to keep private.

Guests can see unpublished drafts too. Check [what each role can see](help:together.live-sessions#privacy) before you send the link.

Only one live session can run at a time, with up to 8 guests, counting people who are waiting. To call off a start that takes too long, choose **Cancel**.

## Admit or decline people waiting to join {#admit}

When someone asks to join, a notice says who it is. Choose **Admit as viewer** or **Decline**. If several people are waiting, choose **Review in Share** to see them all under **Waiting to join**, where **Admit all as viewers** lets them in together. **Hide** puts the notice away, and they keep waiting in **Share**.

Everyone starts as a viewer. To let someone edit, open **Share** and change the role beside their name under **In the session**. The names are the ones people typed for themselves, so check with the person if a name is unexpected. Two guests with the same name are numbered, such as “Ann (2)”.

If the notice says **Not confirmed yet. Try again.**, your answer didn’t reach the session. Choose it again.

## See who is here and where they are {#who}

While a session runs, the toolbar shows how many guests are in it and how long is left, or **Live** if it runs until you close the project. When someone is waiting to join, it shows how many instead of the time. Choose it to open the list.

Under **In the session**, each guest’s row says what they are doing. For a Collaborator, that is the page or element they are on, and **Go to page** takes you there. A Viewer’s row says they are watching, and a Copy editor’s says they can edit copy. The row also says when a guest has lost their connection and how long their access lasts. For a Collaborator, it shows whether they can use your AI and how many requests they have used.

Choose **Copy link** under **Invite link** to invite someone else while the session runs.

## Give someone access for a limited time {#timed-access}

Open the guest’s row in **Share** to find **Access**. Choose **Whole session**, **For 15 minutes**, **For 30 minutes**, **For 1 hour** or **For 2 hours**. Only times shorter than what is left of the session are offered. When the time is up, that guest’s access ends and the session goes on for everyone else.

## Let a guest use your AI, with a request limit {#guest-ai}

Only a Collaborator can use the AI assistant in a session, and only after you allow it. Open their row and turn on **Allow AI editing**. Their requests run on your computer, using your AI provider and its quota, so you pay for them.

Set **Requests** to **No limit**, or up to 1, 3, 5, 10 or 25. The row shows how many are used.

If no AI provider is connected, or your local AI server didn’t respond when last checked, the row says so and **Open AI settings** takes you to the fix. A guest you already allowed keeps the permission, but their requests fail until then. If you have turned AI features off in **App settings**, the row has no AI choices at all.

While your own AI request is changing the project, guests’ edits wait or are refused until it finishes.

## Remove a guest or lock the session {#remove-lock}

To make someone leave, open their row and choose **Remove from session**, then **Remove**. They leave at once, but they can ask to join again while the link works, unless you lock the session.

To stop new requests, turn on **Lock session**. Nobody new can ask to join, and everyone already in the session stays. Turn it off to let people ask again.

To stop guests writing notes, turn off **Allow guest notes**. It is on when a session starts. Guests can still read the project’s notes.

## Extend or end the session {#extend-end}

The top of the **Share** popover shows when the session ends. Choose **Extend** to add **30 minutes more**, **1 hour more**, **2 hours more** or **8 hours more**, or to go **To the 24-hour limit**. Only times that fit within 24 hours of the start are offered, and a session set to **Until closed** has no **Extend**, as it already runs that long. After that, start a new one and send the new link.

To stop, choose **End session** and confirm. The invite link stops working, guests leave and anyone waiting is turned away. Your project and every change made in it stay. Closing the project ends the session too.

## Undo a change a guest made {#undo-guest}

Guests’ edits go into your project’s History with their names on them. If the latest change is a guest’s, **Undo** asks first. Choose **Undo their change** to take it back for everyone in the session, or **Keep it**. A guest who is still in the session is told. **Redo** puts the change back.

Guests can undo only their own changes, one at a time.

## The live session won’t start or keeps reconnecting {#connection}

Sessions connect through a relay, an internet service that passes messages between your computer and your guests.

- **It won’t start**: check your internet connection and start it again. If the message says there are too many new live sessions from your address, wait a minute.
- **Reconnecting…**: your connection dropped. Guests keep their places. You can answer requests and change access once it’s back. If you are away for more than about two minutes, the session ends and you need to start another.
- **The project is too large to share**: guests who edit receive a copy of the project’s pages, content and styles, up to 4 MB. Viewers can still watch the preview.
- **Guests can’t edit**: the project may be open read-only, a file may be waiting for a choice in **Project health**, or your AI may be making changes.

If your organization runs its own relay, open **App settings**, go to **General** and enter its address in **Live session relay**. **Use default** goes back. A change applies to the next session you start.

## What guests can see and what stays private {#privacy}

Share a session only with people who may see work you haven’t published. What a guest sees depends on their role:

- **Viewer**: the live preview of the whole site and the project’s notes. The preview includes draft pages and entries. A viewer sees a draft when they follow you to it, choose a link to it or open its address. They don’t receive the project’s documents.
- **Copy editor** and **Collaborator**: the same preview and notes, and a copy of the project’s pages, entries, drafts, styles, collections and site settings, because their editor needs them. Drafts are listed in their editor.

The preview never asks for a password. Guests can open every page in it, including pages that ask for one on the live website.

No guest is sent:

- the project summary, AI working notes, to-do list or welcome note
- your AI chats, API keys or hosting connections
- the settings of external content sources
- saved versions, exports or your undo history
- the code of components, the private name you gave the project in **Site settings**, or where its folder is

The relay doesn’t store your project. It keeps the session’s details, such as the website’s name, times and guests’ names, until the session ends, and then deletes them.
