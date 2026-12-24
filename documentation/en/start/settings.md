---
id: start.settings
title: Change App settings
summary: Every tab of App settings, from appearance and language to themes, downloads, saved keys and hosting accounts.
aliases:
  - preferences
  - options
  - change language
  - dark mode
  - developer mode
  - encrypt api keys
  - keychain
  - install a theme file
---

**App settings** apply to Studio on this computer and to every project you open here. Settings for one website are in [Site settings](help:site.settings).

## Open App settings {#open}

Press Cmd+, (Ctrl+, on Windows and Linux). You can also choose **App settings** on Welcome, or **App settings…** in the **App** menu in the toolbar.

The tabs are **General**, **Keyboard shortcuts**, **Themes**, **Downloads**, **AI assistant**, **Dictation** and **Hosting**. Most changes apply as you make them. Where you see **Save** or **Connect**, choose it to keep what you typed. If you close the settings with a key that isn’t saved, Studio asks whether to discard it. For a live session relay address, it also offers to save it.

## Switch Studio to dark mode or another language {#appearance}

Make the app dark or light, or use it in another language. In **General**, under **Editor**:

- **Appearance**: **System** follows your computer. **Light** and **Dark** stay as they are. This changes Studio, not your website.
- **Language**: **System default**, English, Arabic, Simplified Chinese or Traditional Chinese. This changes Studio’s menus and screens. Some parts of Studio may still show in English.

For your website’s colors, use **Site styles**. For its languages, see [Website languages](help:site.languages).

## Turn on Developer mode {#developer-mode}

In **General**, turn on **Developer mode** to show code components, source views and the code workspace. It is for people who are comfortable editing Svelte code. You don’t need it to design, write or publish a site. See [Developer mode](help:code.developer-mode).

**Code editor** then appears below it. By default, the code workspace opens each file in the app your computer uses for that kind of file. Choose **Choose…** to pick an editor, **Change…** to pick another, or **Use system default** to go back.

## Encrypt saved keys and passwords {#saved-keys}

Studio saves API keys and other secrets in files on this computer that other people who use it can’t read. They are never put in your projects or exports. You can also have the files encrypted, which is off until you choose it.

Open **General**, go to **Saved keys and passwords** and turn on the switch. Its name depends on your computer:

- **Encrypt with the macOS Keychain**: the key is kept in your Mac’s Keychain. macOS may ask you to allow it.
- **Encrypt with Windows data protection**: Windows keeps the key for you and doesn’t ask you for anything.
- **Encrypt with your desktop’s keyring**: on Linux, the key is kept in a keyring such as GNOME Keyring or KWallet. It may ask you to unlock it. If no keyring answers, install or unlock one, then open Studio again.

One switch covers everything Studio saves this way:

- AI provider keys and your SiteOrigin AI session
- hosting connections, publishing credentials and web server passwords
- secrets for outside content sources, media hosts and Figma
- the keys behind contributor links

Turning it on encrypts what is already saved as well as what you add later. If the Keychain or keyring refuses, nothing is changed. Turning it off puts everything back in ordinary files.

The switch protects the files on this computer. It does not change your projects, your live site or the services themselves.

## Saved keys are locked or can’t be read {#locked-keys}

With encryption on, Studio needs the key your computer keeps. If it can’t get that key, services that use a saved password or API key stop working until it can. The message is shown under **Saved keys and passwords**.

1. Quit Studio and open it again. On a Mac, allow access if you are asked. On Linux, unlock your keyring first.
2. If the message says encryption is turned off but the keys are encrypted, turn the switch back on.
3. If the message says some keys are not encrypted yet, or they could not all be rewritten, check that the disk has free space. Then quit and open Studio again.

The key can be gone for good, for example after you reset your Keychain or copied the files to another computer. The message then names the files to remove from the app’s data folder. After that, connect each service again. Your projects and published sites are not affected.

## Git snapshots and the live session relay {#general-more}

Two more groups in **General**:

- **Project history**, **Git snapshots**: keeps a snapshot of the whole site in a Git repository inside the project each time you save a version. Git is built in. See [Git snapshots](help:history.git-snapshots).
- **Live sessions**, **Live session relay**: the address that carries live sessions you host. Leave it alone unless your organization runs its own. **Use default** goes back to SiteOrigin’s. A change applies to the next session. When you join someone, their invitation decides.

Each project also keeps its last 100 changes for **Undo**, on this computer, even after you close it.

## Update, remove or install a theme from a file {#themes}

**Themes** lists the themes on this computer. Each row says where the theme came from, such as **From the theme catalog** or **From a file**, and whether an update is available. A signed theme you installed from a file also says **Signed by SiteOrigin**.

- **Update**: asks first, then installs the newer version. You need a connection. Projects keep the look they have until you update each one in **Project health**. If a line below the theme says the open project is holding the update, open another project first. This can also happen while the AI is editing.
- **Remove**: takes the theme off this computer. Projects made with it open read-only until you install it again. You can’t remove the theme the open project uses.
- **Browse themes**: opens the full catalog.
- **Install a theme**: choose **Choose file…** and select a `.sopack` file someone gave you. Install themes only from people you trust.

SiteOrigin has withdrawn a theme marked **Withdrawn**. Choose **Update** when a newer version is offered. Projects made with the withdrawn version then open read-only, and **Project health** offers the new version in its place. See [what a withdrawn version means](help:styles.theme-updates#withdrawn).

To change the theme of a website, see [Change the theme](help:styles.themes).

## See what is downloaded to this computer {#downloads}

**Downloads** shows what you have for working without a connection, and lets you add to it:

- **Website tools**: needed to preview and build new sites.
- The open project: whether its preview is running on this computer, so you can check it before you leave. If the project is read-only or belongs to a live session, the row says what to do.
- Installed themes, with **Save previews** and **Remove previews** for their page previews. Removing previews keeps the theme. Saved previews can have a date after which Studio has to reach the theme catalog again to show them. The designs themselves keep working.
- Themes you can add: choose **Download** beside one. When the list is long, a search field above it says **Find a theme or design to download**.
- **Fonts**: the families that come with Studio and the ones you downloaded from Fontsource. Choose **Browse fonts…** or **Choose fonts…** for more. Removing a font here doesn’t affect projects that use it, because they keep their own copies.
- Models for the AI assistant that runs on this computer, if AI features are on.

Downloads carry on when you close **App settings**. [Prepare to work offline](help:start.working-offline) says what to get before a trip.

## Settings for AI, dictation and hosting accounts {#other-tabs}

- **AI assistant**: turn **AI features** on or off, choose the model for new chats, and connect providers with your own key. **Ask me to keep AI changes** and **Write alt text for new images** are here too. See [Set up the AI assistant](help:ai.setup) and [Choose a model](help:ai.models).
- **Dictation**: download the speech model, choose the language you speak, check microphone access, and try it. Studio listens to your computer’s default microphone, which you choose in the computer’s own sound settings. See [Dictation](help:ai.dictation).
- **Hosting**: the Cloudflare, Netlify and Vercel accounts you connected, shared by every project on this computer. Sign out of an account here. Signing out does not take a published site offline. A web server’s sign-in is kept with its own project instead. See [Choose a host](help:publishing.choose-a-host).
- **Keyboard shortcuts**: the full list, and the ones you can change. See [Keyboard shortcuts](help:start.shortcuts#change).
