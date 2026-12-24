---
id: editing.sharing
title: Give someone access to your project
summary: Invite a writer to work on one page, collaborate with your team in a live session or send pictures for review.
aliases:
  - invite editor account
  - team permissions
  - users and roles
  - invite collaborator
  - freelancer
  - share access
---

Open **Share** to choose how someone can work with you.

- For a particular page or article, choose **Contributors**, then **Contributor links…**. [Assign only that work](help:editing.sharing#contributors) to a **Contributor** so they send drafts for review.
- For project-wide roles, start a [live session](help:editing.sharing#live). A Viewer can watch, a Copy editor can change words and pictures, and a Collaborator can also change the layout.
- For a fixed set of page pictures, send a [client review sheet](help:editing.sharing#sheet).

## Limit access to one page or article with a contributor link {#contributors}

You can invite a writer without setting up user accounts or sharing a login password. A Contributor writes in a browser and sends drafts for review. Only the work you accept goes into your project.

1. Open **Share**, choose **Contributors**, then **Contributor links…**. The first time in a project, choose **Turn on contributor links**. Then choose **New link**.
2. Enter the writer’s name in **Who it is for**. Set **Role** to **Contributor**.
3. Under **What they can write**, choose only the work you want to give them. For a single page, look for its name under **The copy of** to edit fields or **The text of** to edit prose. For articles, choose the entry to revise or the collection for new entries. Use **Add something else…** to assign more work to the same person. One link can cover up to 32 assignments. The choices depend on your project.
4. Check the list, then select **Make link and copy it**. Send the link privately to that writer. It works in the first browser that opens it.

You cannot restrict a page assignment to one section or field. If you only want someone to change a few words and
the assignment would give them more access than you intend, ask them to send you the new wording to enter yourself.

To withdraw access, find the writer in **Contributor links…**, choose **Revoke** and confirm **Revoke link**.

For trusted writers, photos and expiry, see [how to manage contributor links](help:together.contributors). When work arrives, see [how to review it](help:together.review-inbox).

## Invite a collaborator and set their live session role and permissions {#live}

Live roles apply to the whole project. For a single page assignment, use [Contributor links](help:editing.sharing#contributors).

1. Open **Share**, choose **Live session**, set **Session length** and select **Start live session**. Use **Copy link** and send the invitation privately. Guests can see unpublished drafts, so check [what each role can see](help:together.live-sessions#privacy) first.
2. Viewers can join in a browser. To edit together, the guest opens **Join Live Session…** from the **File** menu in SiteOrigin Studio, pastes the link, enters their name and selects **Ask to join**.
3. Admit the guest as a viewer. Under **In the session**, change their **Role** if they need to edit.

- A **Viewer** watches, and can leave pinned notes when you allow them.
- The **Copy editor** role is for rewording existing text and replacing pictures with others from the asset library. They can’t fill empty slots, change link destinations, or add, remove or reorder items.
- A **Collaborator** can also change pages, layout and styles.

AI access starts off. If you turn on **Allow AI editing** for a Collaborator, their requests run on your computer with your AI provider. You can limit the number of requests. Viewers and Copy editors have no AI access during the session.

Only the host can export, publish, manage versions and history, edit code, change the brief or site settings, add fonts and capture client review rounds. The session ends when you end it, close the project or reach the time limit. Ending it leaves the edits in place.

See [everything each role can change](help:together.live-roles) and [how to run a session](help:together.live-sessions).

## Send a client review sheet {#sheet}

Open **Share**, choose **Client review**, then **Choose review pages…**. Capture the pages and widths you need. Open the captured round and choose **Save as one file**. Send the HTML file to your reviewer. They can open it offline in a browser.

Capturing a round keeps it in the project. Saving the file is a separate step. If the assistant captured the round, you can choose **Save HTML review sheet…** on its chat card.

The sheet shows still pictures, page titles and addresses, and text where captured. Links, menus and forms in the pictures are inactive. The sheet stays as captured and has no commenting or markup controls. Ask the reviewer to send comments separately with the edition ID, shown as **Reference** on the round, so you know which version they saw. Studio cannot import those comments or sync them back. See [how to choose widths and capture another round](help:together.client-review).

## Copy your live website or preview address to send someone {#addresses}

Below the three tabs, **Share** shows addresses that keep working after you close Studio.

- **Published website**: choose **Copy published address** to send people your live site. If you haven’t published yet, **Publish…** is there instead. If you publish to a Git repository, copy the address from the service that builds your website.
- **Website preview**: appears when you have [a preview online](help:publishing.previews-and-rollback#preview). Choose **Copy preview address**. The text says when the preview was made. If a new preview is being published, wait for its new address. Vercel may ask people to sign in before they see a preview.

Read the line under the published address before you send it. It tells you when your edits since the last publish aren’t live yet, when the check after publishing found a problem, or when Studio can’t tell which version visitors see. In the last two cases, open the website in a private window first.
