---
id: code.packages
title: Add npm packages to a website
summary: Install, update and remove npm packages for your code, check them for security problems and undo a change that breaks something.
aliases:
  - install npm package
  - npm install
  - dependencies
  - node modules
  - npm audit
  - vulnerabilities
  - package.json dependencies
---

Your own components, endpoints and helper files can import npm packages. Studio installs them for you, so you don’t need Node.js or npm on your computer. This needs [Developer mode](help:code.developer-mode).

## Install an npm package {#add}

1. Choose **Packages…** from the command menu, or **Packages** in the code workspace.
2. Choose **Add package**.
3. Under **Add by name**, type a name such as `zod`, or a name and version such as `zod@4.1.0`.
4. Choose **Add**. Studio works out what the change brings.
5. Review it and choose **Apply change**.
6. Import the package in your code.

To search instead, choose **Allow searching npm for this project** first, then **Add** beside a result. npm then receives what you search for and the names of the packages you look at, including installed ones whose details you open. The permission is for this project on this computer. It also covers [checking for updates](help:code.packages#update). **Stop looking packages up on npm** withdraws it for both.

If your code already imports a package the project lacks, the error offers to add it.

A search covers the public npm registry. To install, Studio uses the registry in the project’s `.npmrc` if it names one. Studio refuses a Git address, a local folder, a tarball or an alias. It saves the exact version it installed.

In a read-only project you can look at packages and check for updates and security problems, but not change anything.

## Check a package before you install it {#cautions}

Search results and package details carry warnings:

- **Deprecated**: its authors advise against using it.
- **Very new**: published less than 14 days ago.
- **Few downloads**: fewer than 500 a week. Check the spelling, because fake packages often copy a popular name.
- **Runs install scripts**: Studio blocks these scripts, so the package may not work as expected.

The details show the **License** and links to its **Website**, **Source** and **npm** page. They also say when a package needs another Node.js version, or another package that is missing.

A package used in a component is sent to your visitors, so a large one makes pages slower. For work that a visitor’s browser doesn’t need, use the package in an [endpoint](help:code.endpoints).

## Review and undo a package change {#review}

Adding, updating and removing all work the same way. Studio works out the change in a separate place first and shows each package’s version **Now** and **After**, including others that come with it. Nothing in the project changes until you choose **Apply change**.

After installing, Studio checks that your code components can still import what they use. If one can’t, it puts the previous packages back by itself. It doesn’t check endpoints or helper files, so test those yourself.

While the change runs, **Show log** shows npm’s output, and **Cancel** stops the work and puts the files back as they were. The last moments of a change can’t be stopped, and neither can putting files back. The log goes when the work ends, so open it before then if you want to read it.

If you notice a problem while **Packages** is still open, choose **Rollback**. It goes when you start another change or close **Packages**, and it is refused if the package files have changed since. After that, remove the package or install the earlier version by name.

Closing **Packages** drops a change you haven’t applied, and stops one that is still being worked out. An install that has started goes on.

The change is written to `package.json` and `package-lock.json`, so anyone who builds the project gets the same versions. Restoring a saved version doesn’t change these files, so it doesn’t bring a package back.

## Update packages {#update}

Open **Updates and security** and choose **Allow and check for updates**. Once this project may look packages up on npm, it is **Check for updates**. Studio sends npm the names of the project’s own packages to find their latest versions, and marks each update as **Patch**, **Minor** or **Major**.

Choose **Review updates**. Patch and minor updates are ticked for you. Major updates are listed apart because they can change how a package works, so read the **Release notes** first. Then choose the button to update the ones you ticked.

**Website tools**, such as Svelte, SvelteKit and Vite, are listed but can’t be changed here. They stay at the versions the site was made with.

## Check packages for known security problems {#security}

Open **Updates and security** and choose **Allow security check**. Studio sends npm the names and versions of the packages the project installs from the public registry, and nothing else. Results are marked **Critical**, **High**, **Moderate**, **Low** or **Info**, each with a link to its **Advisory**. To check again, choose **Run security check**.

Packages from a private registry, a folder, Git or your own workspaces aren’t sent. Neither are any past the first 5,000. The result says how many were left out and why, without naming them.

To fix one, update the package named in the result. If the problem is in a package that came with another, update the one you added. An advisory doesn’t always affect your site, so read what it covers. **Turn off the security check** withdraws the permission.

## Remove a package {#remove}

Open the package’s details and choose **Remove**. If your code or a script still uses it, Studio refuses and names the place. **Used in** lists every use, and choosing one opens the file at that line. A use in a `package.json` script opens that file in your [outside code editor](help:code.developer-mode#code-editor) instead. Remove the import first, then the package.

If some of the project’s code couldn’t be read, Studio can’t be sure the package is unused and won’t remove it. Check for yourself, then run `npm uninstall` in a terminal.

## A package won’t install {#errors}

- **npm has no package called…**: check the spelling and, for a scoped package, include the scope, such as `@scope/name`.
- **No matching version**: that version was never published. Leave the version out to get the latest.
- **It doesn’t fit with the project’s other packages**: it needs a different version of something you have. Try an older version of it, or update the other package first.
- **The registry can’t be reached**: check your connection. If the project’s `.npmrc` names a private registry, check that you can reach that too.
- **This project’s build settings changed outside SiteOrigin Studio**: `package.json` or another setup file was edited in another program. Close the project, open it again, and review and trust the changes.
- **It installs but doesn’t work**: it may depend on an install script, which Studio doesn’t run, or need Node.js features that a browser lacks. Try it in an endpoint, or choose another package.

Code written by the assistant can’t import npm packages. If you ask it for a feature that needs one, add the import to the code yourself.
