---
id: start.install
title: Install and update SiteOrigin Studio
summary: Which installer to choose on Mac, Windows and Linux, what gets downloaded later, and how updates work.
aliases:
  - download siteorigin studio
  - system requirements
  - apple silicon or intel
  - windows smartscreen warning
  - appimage
  - new version
  - uninstall
---

## Which installer do I need? {#which-installer}

Choose the file for your computer. The file name says which one it is.

- **Mac with Apple silicon**: the `.dmg` file with `mac-arm64` in its name.
- **Mac with an Intel processor**: the `.dmg` file with `mac-x64` in its name.
- **Windows**: the `.exe` file with `win-x64` in its name, for 64-bit Windows.
- **Linux**: the `.AppImage` file with `linux-x86_64` in its name, for 64-bit Intel and AMD computers.

To see which Mac you have, open the Apple menu and choose **About This Mac**. An Apple M-series chip means Apple silicon.

## Install on a Mac {#mac}

1. Open the `.dmg` file you downloaded.
2. Drag SiteOrigin Studio to your **Applications** folder.
3. Open it from **Applications**, not from the disk image.

Opening it from **Applications** matters for updates. If Studio says it has to be moved before it can update, quit it, move it there and open it again.

macOS asks for microphone access only if you use dictation. Speech is turned into text on your computer.

## Install on Windows and the SmartScreen warning {#windows}

Open the `.exe` file and follow the installer.

The Windows installer is not signed yet, so Windows SmartScreen may warn that it does not recognize the app. Check that you downloaded the file from SiteOrigin before you go on. If you did, choose **More info** and then **Run anyway**. If you are not sure where the file came from, delete it and download it again.

On a computer your workplace manages, an administrator may have to allow the app.

## Run the AppImage on Linux {#linux}

An AppImage is one file that runs without being installed.

1. Move the file to a folder where you want to keep it, one you can write to.
2. Allow the file to run as a program. Most file managers have this under the file’s properties. In a terminal, use `chmod +x` followed by the file’s name.
3. Open the file.

Studio updates that same file, and it keeps the name you gave it.

## What Studio downloads after you install it {#later-downloads}

The app brings what it needs to build and preview websites. No theme comes with it. You download themes when you choose them, so the first new project needs an internet connection. To begin, [make your first website](help:start.first-site) or [choose a design](help:start.new-project).

These are also separate downloads, and each is optional:

- More fonts from the font library.
- Page previews of theme designs, to look at offline.
- A local AI model, and a speech model for dictation.

You can see and manage them in **App settings** under **Downloads**. If you will be traveling, [prepare for working offline](help:start.working-offline) first.

## Check for a new version of Studio {#updates}

You get the latest version of the app without looking for it. Studio checks for updates by itself shortly after it opens and every few hours while it runs. It downloads a new version in the background and tells you when it is ready.

To check now:

- On a Mac, open the **SiteOrigin Studio** menu and choose **Check for Updates…**.
- On Windows and Linux, open the **Help** menu and choose **Check for Updates…**.

While a version downloads, the same menu item shows how far it has got. When it is ready, choose **Restart Now**, or **Later** to carry on working. The menu item then becomes **Restart to Install Update…**.

On a Mac, a waiting update is also installed the next time you quit. On Windows and Linux it is installed only when you choose to restart.

Restarting saves and closes the open project first. Updating Studio does not change your published websites.

## An update won’t download or install {#update-problems}

A background check that fails says nothing and is tried again later. If you check yourself, Studio tells you what is wrong.

- **SiteOrigin Studio could not be updated.**: check your connection and choose **Check for Updates…** again.
- **Move SiteOrigin Studio to your Applications folder, open it from there, and check for updates again.**: on a Mac, the app is running from a place it can’t be replaced in, such as the disk image.
- **This copy of SiteOrigin Studio cannot update itself.**: download the newest version from the SiteOrigin website and install it over the one you have.
- **The installer did not start.** or **The new version took too long to put in place.**: open Studio again and retry. If it keeps happening, install the newest version by hand.

Your projects are kept in their own folders, apart from the app, so replacing the app does not touch them.

## Find which version I have {#version}

- On a Mac, open the **SiteOrigin Studio** menu and choose **About SiteOrigin Studio**.
- On Windows and Linux, open the **Help** menu and choose **About SiteOrigin Studio**.

To send the version to someone helping you, open **Help** and choose **Copy Build Details**, then paste it into your message.
