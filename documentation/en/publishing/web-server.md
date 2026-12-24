---
id: publishing.web-server
title: Publish to your own web server over FTP or SFTP
summary: Connect cPanel or other web hosting, choose the folder, check the server’s identity and set up a Node.js app.
aliases:
  - ftp upload
  - sftp
  - ftps
  - cpanel
  - public_html
  - shared hosting
  - replace wordpress site on my host
---

Use this when you already pay for web hosting. Studio signs in to your server and uploads the website into one folder. Your host’s welcome email usually has the details you need.

## Connect to cPanel hosting with FTPS or SFTP {#connect}

1. Open **Publish**, choose **Publish to web** and pick **Web server**.
2. Under **Connection**, choose **FTPS** (encrypted FTP, used by most cPanel hosting) or **SFTP** (needs SSH access turned on for your account).
3. Enter the **Server**, such as `ftp.example.com`. Leave **Port** empty for the usual one: 21 for FTPS, 22 for SFTP.
4. Enter the sign-in details from your host. **User name** is the one for cPanel, or the full name of an FTP account, such as `name@example.com`.
5. Choose the folder and enter the website address, as explained below.
6. Choose **Test and connect**. Studio signs in, puts a small test file in the folder and deletes it. Nothing is published yet.
7. Choose **Publish** when you’re ready.

With SFTP you can sign in with a **Private key** instead. Paste the whole key, including its BEGIN and END lines, and its **Passphrase** if it has one.

Studio refuses plain FTP, because it sends your password unencrypted.

To correct these details later, choose **Change** beside the server, then **Save changes**. The live website stays the same until you publish.

## Choose the server folder and website address {#folder}

**Folder** is where the server keeps the website for your domain. On cPanel, the main domain usually uses `public_html`. Another domain on the account often has its own folder, so check the Domains page in cPanel.

Choose **Browse…** to look through the folders on the server. It shows up to 500 in a folder, so type the path if yours isn’t listed. If a static site’s folder doesn’t exist yet, choose **Make it and connect**, or **Make it and save** when you’re changing a saved server.

**Website address** is the `https://` address where visitors reach that folder. Use your real domain, not an example such as `example.com` or an address on this computer. Studio saves it as the website’s Public URL, which search and sharing links use. The address must match the folder. If it doesn’t, search and sharing links lead to the wrong place. For a site with a server, the check after publishing also looks at the wrong website.

Studio can’t add a domain to your hosting account. Do that with your host.

## Check the server’s fingerprint before signing in {#fingerprint}

A fingerprint is a short code that identifies a server. When Studio can’t confirm the server on its own, it shows the **Host key fingerprint** or **Certificate fingerprint** and waits. It has not sent your password yet.

Compare it with the one your host gives in its welcome email or help pages. If they match, choose **Trust this server**. If you can’t find one, choose **Don’t connect** and ask your host. If Studio asks while it’s publishing, the buttons are **Trust this server and publish** and **Don’t publish**.

If you see **The server’s identity has changed.**, take care. Your host may have moved you to a new server, or someone may be pretending to be it. Ask your host through its help desk. Choose **Trust the new identity** only if the new fingerprint matches.

If the certificate has expired, your host needs to renew it. If the certificate is for a different name, enter the hosting server’s own name under **Server**.

## Replace an old site or try the new one in a subfolder {#existing-site}

If the folder already holds a website, Studio asks before it touches anything.

- **Try it in a subfolder**: choose a new folder and its address, such as `https://example.com/new-site`. The old site stays as it is while you test. This isn’t offered for a Node.js app.
- **Back up and replace the site**: Studio copies the files it replaces to this computer, then publishes. The result shows where. Choose **Show backup** to open the folder.
- **Keep existing site**: nothing changes.

The backup covers the replaced files. It isn’t a copy of a WordPress database or of everything on your hosting account. Make a full backup with your host before you replace a site you care about.

Replacing the old `.htaccess` file also ends any rules it held, such as a folder password or a PHP version. Set those up again with your host if you need them.

## What later uploads change and delete {#updates}

Studio sends only the files that changed since the last publish. It deletes only files it put there itself, so other files in the folder stay.

If a page you removed was changed on the server, Studio leaves its file there, still open to visitors. The same goes for your other pages when you turn on a holding page. If `.htaccess` was changed there, for example by cPanel, Studio asks before it replaces the file. If an upload stops part of the way, publish again to finish it.

Studio can’t roll a web server back to an earlier version. To undo a change, [restore a saved version](help:history.versions#saved-versions) of the project and publish again.

Studio can’t publish a **Password protected** site to a web server, with or without a server. Publish it to Cloudflare, or [export it as a Node.js server](help:publishing.export#node-server), which checks the password. If you prefer your host’s own directory password, make the site **Public** in Site settings and turn on the password with your host before you publish.

On a **Public** site, pages with **Require a password** do go online there, [open to anyone with the address](help:publishing.choose-a-host#features). Protect their folders with your host first, or keep them as drafts.

## Set up a Node.js app in cPanel {#node-app}

A site with a server needs a host that runs Node.js apps, with Node.js 22.17.0 or newer. If your cPanel has no **Setup Node.js App**, ask your host whether it can run them.

Over SFTP, where your account can run commands, Studio can set the app up itself and restart it each time you publish. Enter a new **App folder**, such as `apps/mysite`, outside `public_html`.

Otherwise, create the app first:

1. In cPanel, open **Setup Node.js App** and choose **Create Application**.
2. Enter the values Studio shows: Node.js version, Application mode, Application root, Application URL and the startup file, `app.cjs`.
3. Choose **Create**.
4. In Studio, enter the Application root as **App folder** and choose **Test and connect**.
5. If Studio asks, choose **I’ve set up the app**, then publish.

If your FTP account can only see the app’s own folder, open **FTP account limited to the app’s folder?** and enter the Application root from cPanel.

## The Node.js app still shows the old website {#restart}

1. In **Publish**, choose **Restart app and check again** if it is offered.
2. If the old version stays, open **Setup Node.js App** in cPanel. Choose **Stop App**, then **Start App**.
3. If the app doesn’t start, look for `stderr.log` in the app’s folder. It says what went wrong.
4. Check that the Application URL in cPanel is the **Website address** you gave Studio.

If the app reads [variables](help:publishing.variables), a missing value can stop it from starting.

To ask your host for help, choose **Copy host report for support**. It describes what the server can run, as Studio found it when it connected.
