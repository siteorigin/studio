---
id: publishing.web-server-errors
title: Fix FTP, SFTP and cPanel publishing errors
summary: Find what a connection, folder, upload or Node.js app error means on your own web server, and what to do.
aliases:
  - ftp connection failed
  - ftp sign-in refused
  - certificate expired
  - permission denied on server
  - app didn’t restart
---

Look for the message Studio shows, then follow the step beside it. For first-time setup, see [your own web server](help:publishing.web-server).

## Studio can’t connect or sign in to my server {#connect}

- **The server could not be reached, or took too long**: check the **Server** name and **Port**, and your internet connection. Ask your host whether its firewall blocks you.
- **The server closed the connection before signing in**: try again, then ask your host. Check that you chose the right one of **FTPS** and **SFTP**.
- **The server offers only plain FTP**: ask your host to turn on FTPS or SFTP. Plain FTP isn’t encrypted, so Studio doesn’t sign in with it.
- **The server refused your sign-in details**: check them with your host. For FTP, try the full name, such as `name@example.com`.
- **The server refused the key, or the key can’t be used**: paste all of it, enter its passphrase, and check that your host has the matching public key.
- **The certificate is out of date**: only your host can renew it.
- **The certificate is for another name**: enter the hosting server’s own name under **Server**. The message can suggest one.
- **The server shows a different identity**: see [checking the fingerprint](help:publishing.web-server#fingerprint).
- **The server won’t encrypt the files sent to it**: ask your host, or use SFTP.
- **Nothing is saved for this server on this computer**: enter the password again under **Web server**. This happens when you open the project on another computer, or after you move or copy its folder.

## Studio can’t open or write to the server folder {#folder}

- **The folder isn’t on the server yet**: check its spelling. For a static site, Studio can make it: choose **Make it and connect** or **Make it and save**.
- **The folder can’t be opened**: check its permissions in your host’s file manager, or choose another with **Browse…**.
- **Studio can’t put files there**: your account isn’t allowed to write in that folder. Correct its permissions, or choose a folder that belongs to your account.
- **Studio could put a file there but not delete it**: allow deleting too, since publishing removes old files. You can delete the test file named in the message.
- **The server doesn’t list the files**: ask your host to correct the folder’s permissions.
- **Studio’s record of its files can’t be read**: no file was changed. Follow the message, and make a backup before you delete anything there.
- **An FTP account can’t reach the app’s folder**: that account is limited to one folder. Sign in with your main cPanel user name.

## The website address and Public URL don’t match {#address}

Studio publishes to a web server only when the website is built for the address its folder has.

- **The website is built for another address**: make **Public URL** in Site settings the same as **Website address** under **Web server**, then publish again. In **Publish**, you can choose the button that starts with **Use**.
- **The website has no Public URL**: set it to the folder’s address.
- **This website can’t be published at an address**: the address is an example, such as `example.com`, or it is this computer. Choose **Change Website address** and enter the one visitors use.

If the website is in a subfolder, include that folder in both addresses.

## An upload to my server stopped part of the way {#upload}

If the connection dropped or you canceled while files were going into place, the server may have some of the new version. Choose **Publish** again. The upload continues from where it stopped.

If it keeps failing:

1. Check the free disk space and file limit in your hosting account.
2. Check the folder’s permissions.
3. Try **SFTP** if you use **FTPS**, or the other way around, if your host offers both.
4. Ask your host, and give them the full message.

A web server keeps no list of deployments, so Studio can’t ask it which version is live. Open the site and look.

## My Node.js app won’t set up, start or restart {#app}

- **A site with a server can’t be published to this server**: the host has no Node.js apps, has turned them off, or offers only old versions. Ask about them, or [choose another host](help:publishing.choose-a-host).
- **The folder is already an app**: agree to replace it, or use another **App folder**. Studio backs up the files it replaces.
- **Another app has this address**: use another address, publish to that app’s folder, or remove that app in **Setup Node.js App**.
- **The app’s folder isn’t there**: set the app up in cPanel first, or publish again if Studio said the server gave no clear answer.
- **The Node.js version could not be changed**: change it in **Setup Node.js App**.
- **The app still runs the previous version, or didn’t answer**: see [restarting the app](help:publishing.web-server#restart).
- **The app isn’t answering at that address**: compare the Application root, Application URL and startup file in cPanel with the values in Studio. Start the app, then publish again.
- **A folder or address has a quote mark or exclamation mark in it**: rename the folder, or set the app up in cPanel.
