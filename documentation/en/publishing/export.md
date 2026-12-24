---
id: publishing.export
title: Export website files and put them online yourself
summary: Choose an export format, check the result and upload it to cPanel or another host.
aliases:
  - download website
  - export html
  - zip file
  - export files
  - upload files manually
  - htaccess
---

Export when you want the finished website as files, or a copy of the project. To let Studio upload for you, use **Publish to web** instead. Open **File**, choose **Publish…**, then open **Export files**.

## Choose an export format {#formats}

First choose **Folder** or **ZIP file** under **Save as**, and set any options you want. Then choose a card, which asks straight away where to save:

- **Website files, ready to upload**: every published page as a finished static site, for any web host.
- **Node.js server, ready to run**: takes the place of the first card when your site has a server.
- **Editable project**: the project itself, to open in Studio or build with developer tools. See [handing over a project](help:editing.publishing#handoff).

Set **Options for the editable project** before you choose its card:

- **Published content only**: leaves out drafts, scheduled posts, the site’s password, unused files and the originals of cropped images. It also removes where photos were taken. A link to a draft or a scheduled post stops this export until you change the link or publish the page. The full project still exports.
- **Lock design in the exported copy**: the copy opens with its layout and styles locked, so a client can change words and pictures. Your project stays as it is. If your design is already locked, the copy is too.
- **Include** the project brief or to-do list: anyone with the copy can read them.

Website files never include drafts, and Studio removes location and camera details from photos, videos and recordings in them. Copyright and credits stay. While a holding page is on, the export has only that page. Uploading it doesn’t remove pages you uploaded before, so delete those at your host.

If Studio says the site needs a server, set **Deployment** to **Site with server** in Site settings, with [Developer mode](help:code.developer-mode) on.

## Private details in an editable project {#editable-private}

Before you send someone an [editable project](help:publishing.export#formats), check what it holds:

- **Drafts**: they’re included unless you choose **Published content only**.
- **Where photos were taken**: a full copy keeps photos, videos and recordings as you imported them, with any location and camera details in the files. **Published content only** removes those details.
- **Pages behind a password or a holding page**: the copy holds all their text. Anyone with the copy can read them.
- **The site’s password**: a full copy keeps it in scrambled form. Someone could work out a weak one from that. Choose **Published content only** to leave it out, or set a new password if the other person shouldn’t have yours.

A website built from the copy outside Studio doesn’t ask for a password, so protected pages open for anyone. To keep them closed, publish or export the website from Studio to a [host that checks the password](help:publishing.choose-a-host#features).

A **Published content only** copy has no password. Set one under **Site visibility** in Site settings before you publish from it.

## Upload exported files to cPanel or another host {#upload}

1. Export **Website files, ready to upload** and choose **Show in folder**.
2. In your host’s file manager, open the folder for your domain, usually `public_html`.
3. Upload what is inside the exported folder, not the folder itself.
4. Include `.htaccess`, which is a hidden file. In cPanel’s File Manager, turn on **Show Hidden Files** under **Settings** to see it.
5. An old `index.php`, such as one left by WordPress, can stay. The new `.htaccess` opens your home page ahead of it, so make sure that file is there.
6. Keep the `.well-known` and `cgi-bin` folders.

`.htaccess` holds rules the server follows, such as redirects and the not-found page. If the folder already has one, open both and combine them. Keep the lines cPanel added, which set the PHP version or a folder password and usually sit between comments that name cPanel. Replace the rest, such as old WordPress rules, with the lines from the new file.

If your website goes in a subfolder, the **Public URL** in Site settings must include that folder before you export. The export’s result has the steps for a subfolder and the not-found page.

## Check exported files before you upload {#check}

If you exported a static site to a folder, choose **Preview in browser** in the result. The preview runs only on this computer, until you close the project. Unzip a ZIP export, or start a Node.js server, to try it. Opening the files directly from a folder may not work, because pages expect to be served by a web server.

Read **Before you share it** and **Also worth checking** if they appear. Studio also opens the built pages in a browser to look for errors. If that check didn’t finish, choose **Check these pages again**, or **Check it again** for one page. Without a preview, use the button that copies the paths still to check, and open those pages yourself.

**Later edits are missing.** means you saved something while the export was being built. Choose **Export updated website**.

**Website changes not exported yet** means your site has changed since the last website export. Export it again to include them. Choose **See it in Recent exports** to find the older one.

**Recent exports** lists what you saved before. When you save a website into the folder of an earlier export, Studio updates its own files there. If it finds files it didn’t put there in the way, it stops and names them.

## Delete old files and temporary copies in an export folder {#leftovers}

Look for these before you send an export, upload it or let a service sync its folder. They can hold earlier drafts, or pages you have since removed.

**After an export stopped part way**, for example because Studio or the computer shut down, look for temporary copies:

- **Beside the ZIP file or folder you were saving**: a file or folder that starts with the same name, then has a long code and ends in `.tmp`, such as `my-site.zip.` followed by the code and `.tmp`. Studio deletes the ones it made when you next open it, or when you export to the same place again.
- **Inside a website folder you were updating**: files that start with a dot and end in `.siteorigin-tmp`. They can be in any folder inside it. On a Mac, press Command+Shift+. in Finder to show hidden files.

Make sure no export is running, then delete any that are still there. If Studio finds copies it can’t remove, the next export’s result names up to five and says how many more there are.

**After you update an exported folder**, read the result. If you edited an exported file by hand and the website no longer has that file, Studio keeps your edited one. A host that serves the folder may still show it, such as an old page. Delete the files the result names if you no longer want them, on the host too if you upload by hand. Note them down, because later exports don’t name them again.

## Export for password protection and forms on Cloudflare Pages {#cloudflare-files}

Plain website files can’t check a password or receive messages from Studio’s built-in forms. This includes a public site where only some pages need a password. When your site uses either, the export shows a switch, such as **Check the password on Cloudflare Pages** or **Run the forms on Cloudflare Pages**.

Set it before you choose the card for the website files. Turn it on only if you will upload the files to Cloudflare Pages. It adds a file, `_worker.js`, that Cloudflare runs. With a password, that file holds a scrambled form of it, so don’t upload it anywhere else.

If the site or some of its pages ask for a password, also set the Pages project to **Fail closed** in its settings at Cloudflare. Studio does this only when it publishes for you. Each visit to a page or file uses Cloudflare’s free allowance of 100,000 requests a day. With Fail closed, visitors get an error page when it runs out, not your protected pages.

For another host, leave the switch off. Use the host’s own password protection, and [a form service](help:editing.contact-form#sending) for messages.

## Run the exported Node.js server {#node-server}

1. Copy the exported folder to a host with Node.js 22.17 or newer.
2. If its `README.md` lists an install command, run it in that folder.
3. Set `ORIGIN` to the website’s address, such as `https://example.com`. Without it, forms may be refused.
4. Set the variables your endpoints read. When there are any, `.env.example` lists their names.
5. Start the server with `node index.js`.

It listens on port 3000 unless you set `PORT`. Values in your own `.env` file are never exported.

If the site has a password, keep `siteorigin-password.json` with the server and out of public reach. To change the password, set a new one in Studio, export again, replace the files and restart the server. The old password works until you restart it. Visitors then enter the new one.

## An export is refused or doesn’t finish {#errors}

You can choose **Cancel export** for website files until Studio starts saving them. An editable project has no such button.

- **The folder already exists**: choose a new one. Studio updates only a folder it exported itself.
- **The location is inside the project**: choose a folder outside it.
- **Studio cannot write there**: choose another location, such as your Desktop.
- **There is not enough disk space**: free some, then export again to finish an update that stopped.
- **Studio couldn’t save the record it needs to clear an unfinished ZIP file**: nothing was exported. Free some space on this computer, even if you’re saving to another drive, then export again.
- **The export stopped part way**: [delete any temporary copies](help:publishing.export#leftovers) before you share the folder it was saving to.
- **The folder holds another project’s website**: choose a different folder.
- **Files are in the way**: move or delete the files named in the message, then export again.
- **The folder still has a changed `_worker.js` or `_routes.json`**: delete it, or export for Cloudflare Pages again.
- **A local package is needed for the server**: put its npm tarball inside the project, install it from there and export again.
- **The server’s pages don’t ask for the password, or don’t answer**: export again. If it repeats, a developer should look at the project’s own server code.

For errors while the site is being built, see [build failures](help:publishing.troubleshooting#build-failed).
