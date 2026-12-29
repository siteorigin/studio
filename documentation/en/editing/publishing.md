---
id: editing.publishing
title: Publish your website or hand over a project
summary: Put a site online, publish changes to a live site or give a client an editable copy.
aliases:
  - publish to web
  - go live with a website
  - website hosting
  - transfer ownership
  - hand off a website
---

Ordinary saves update your project on this computer. Open **Publish** and choose **Publish to web** to [connect your host](help:editing.publishing#first-publish). For later updates, **Publish changes** can put all saved changes online at once.

Use **Export files** to [upload website files yourself](help:editing.publishing#website). To let another person continue editing in Studio, choose **Editable project** and [send the ZIP](help:editing.publishing#handoff).

## Review sample content before publishing {#sample-content}

Choose **Review sample content** in **Get started**, or open **Project health**. Replace example text, photos and contact details throughout the site, including the header and footer. Keep only items you want visitors to see.

Use **Preview** to follow the buttons and check their destinations. If you have a contact form, check that you’ve connected a form service. Preview sends are practice.

## Publish your website online with free hosting and a web address {#first-publish}

This is how to put your website on the internet. You do not need to buy a domain or hosting first. With a free hosting plan that suits your website, you can publish for free at a web address from the host.

1. Choose **Publish** in the toolbar. In **Publish your website**, open **Publish to web**.
2. Under **Where to publish**, choose **Use a free hosting service** if it is offered, then a service from the list. For a business, look for **Recommended for this site.** and check the plan shown for that host. If none is recommended, [compare the hosts](help:publishing.choose-a-host). Some free plans are only for personal websites.
3. Connect your account with that service. If you do not have one, create a free account first. If Studio then says the account needs something more before it can make a site, follow what it says.
4. Enter a name under **Your website’s address** and choose **Create site**. This makes a place for your website at the host, with a free web address. It publishes nothing yet. If you already have a site there, you can choose it instead. When Studio asks about replacing what is live, check the address before you choose **Replace on next publish**.
5. Check the address, if one is shown, and any warnings, then choose **Publish**.
6. When the publish succeeds, choose **Open live site** to check the result. To give customers the link, choose **Copy address**. Later, you can also open **Share** and choose **Copy published address**.

After the first publish, **Next steps** can appear. Choose **Show QR code** to open the site on your phone, and test any contact or signup form. A domain you own can come later: choose **Add a domain** and [add its records](help:publishing.domains#add).

## Publish changes to a live website {#publish}

Choose **Preview** on the toolbar to try the page and its links without publishing. [Check phone and tablet widths](help:editing.screen-sizes#preview) before you go live.

Check that the canvas shows the design you want. **Publish** uses the design on the canvas, and [opening an earlier chat](help:ai.chat#chat-design) can put an older one there. Then, or on a [design branch](help:ai.branches-and-variations#current-branch), the toolbar opens **Publish** first, which says whose design it is.

For later updates, **Publish changes** can send all saved changes ready for publication straight to the connected site. The site status beside it says where you stand:

- **Not published yet**: nothing is online from this project.
- **Edits waiting**: saved changes aren’t online yet.
- **Live**: the site is up to date. **Publish changes** is hidden, because there is nothing to send.
- **Live, check failed**: the site is online, but [a check found a problem](help:publishing.troubleshooting#checks).

Open the status to see **Changed since the last publish**, which lists each page, post or setting that differs. Choose one to go to it. A post marked **Draft now** leaves the site with the next publish. When the site is **Live**, **Publish again** checks for anything new to send. If the host already has the same website, Studio usually sends nothing and says so. To send it all anyway, such as after changing a setting at the host, choose **View details**, then **Publish anyway**. To check the destination first, choose **Publish settings**. If something needs your attention, **Publish changes** opens **Publish** or says what to do.

If you turned on **Publish the site with each post**, publishing a post or moving one to drafts can also put other saved changes online.

## Hand over an editable project to another person {#handoff}

1. Open the command menu and choose **Open Export files…**. Under **Save as**, choose **ZIP file**.
2. Set the **Options for the editable project** first. A full project can include drafts and original pictures with location data. **Published content only** omits drafts, scheduled entries, unused library files, cropped originals and the [website’s password](help:publishing.export#editable-private), removes location data and disconnects synced collections from their sources. **Lock design in the exported copy** lets a client change [only words and pictures](help:together.content-mode).
3. Choose **Editable project**, which asks straight away where to save.
4. Send the ZIP privately, after the [handover checklist](help:together.handover#checklist). In Studio the recipient chooses **Open project…**, selects the ZIP, chooses a location and selects **Save here**. Studio makes a new project folder. Only trust projects from a source you know. If the required theme release is missing, the project can open read-only until the recipient installs it.

The project copy leaves behind the previous version history and hosting connection. To publish to the same site, give the recipient access through your hosting provider. They connect their own account in Studio and choose the existing site. Sending the ZIP does not transfer ownership of a hosting account or domain. The recipient does not need a domain to edit the project. If they will own the website’s domain, transfer it where you registered it.

By default, the project includes your drafts. Files used only in drafts wait in `siteorigin/draft-assets/`, so a website build leaves them out. Studio puts them back when it opens the project.

You can include the project brief or to-do list in an editable project, even with **Published content only** on. The checkbox starts clear and clears again after export. Anyone with that copy can read what you include. See how to [continue in a code editor or sync external content](help:editing.code-and-sync).

## Export website files for your own host {#website}

In **Export files**, choose **Website files, ready to upload** for a static site or **Node.js server, ready to run** for a site that needs a server. Follow the instructions for your host to put the export online. Exporting to an ordinary local folder or ZIP leaves the live site unchanged. Exporting into a folder already served by a web server can update that site immediately.

Website files leave out draft pages, draft entries, library files used only by drafts, the private brief and the to-do list. Keep unpublished work in draft while you export. To reopen the site for visual editing in Studio, keep the original project or an [editable project ZIP](help:editing.publishing#handoff).

The export removes location, camera and device details from photos, videos and recordings. Their credits, copyright, orientation and color stay.

## Schedule an update or set a header notice end date {#notice}

For an article, open **Content**, choose the entry, set a future **Publish at** date and choose **Schedule**. The entry appears with the first site publish after that time. Arrange that publish if the timing matters.

For an ordinary page, prepare a [draft](help:editing.pages#draft) and publish the finished page when it is ready.

A header notice is a banner at the top of your pages, such as “Closed for Christmas”. To add one, or an offer, in a Foundation header, select the header and open **Notice** in the **Inspector**. **End date** is a reminder in **Project health** and **Publish**. It never hides or removes the notice. The website continues to show it after that day. Update or clear **Notice text** and publish the site again. If you export the files yourself, upload the new export to your host for visitors to see the change.
