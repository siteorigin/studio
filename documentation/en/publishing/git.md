---
id: publishing.git
title: Publish through a Git repository
summary: Push the website’s source to GitHub, GitLab or another Git host for a hosting service to build.
aliases:
  - github
  - gitlab
  - push to github
  - deploy from git
  - github actions
  - personal access token github
---

This is for developers. Studio pushes the website’s SvelteKit source to a branch of your repository. It doesn’t put a website online on its own: a host must build from that branch. To keep a private history of your work instead, see [Git snapshots](help:history.git-snapshots).

## Connect a Git repository and access token {#connect}

1. Create an empty repository at your Git host, such as GitHub or GitLab.
2. Create an access token there that can push to it. At GitHub, the token needs write access to the repository’s contents, and permission to change workflows if you will [publish scheduled posts](help:publishing.git#scheduled).
3. In Studio, open **Publish**, choose **Publish to web** and pick **Git repository**.
4. Enter the **Repository address**, starting with `https://`, your **User name** and the **Access token**.
5. Open **Branch and author** to choose the branch and say who the commits are by.
6. Choose **Test and connect**, then **Push to branch**.

Use the name and email address of your Git account under **Your name** and **Email**. Some hosts, including Vercel, build a private repository only for authors they know.

Studio keeps the token on this computer. When it expires, choose **Update access token**.

## Choose which branch Studio pushes to {#branch}

Leave **Branch** empty and Studio chooses. It uses the default branch of an empty repository, or `siteorigin-publish` beside existing history. If you name a branch, it must be empty or hold only this project’s pushes.

Pushing to `main` or `master` when it already holds commits asks first, because a host may put the result live straight away. If you tick **Don’t ask again** there, later pushes to that branch from this project go without asking on this computer. To be asked again, choose **Ask before each push** under the branch’s name.

To use another branch later, choose **Change branch**, enter it and choose **Connect**. Nothing is sent until you push.

If the branch is protected, the Git host refuses the push. Allow pushes to that branch at the host, or choose another branch and merge it yourself.

## Build the pushed site at Cloudflare, Netlify or Vercel {#build}

Open **Build it at Cloudflare, Netlify or Vercel** and choose the host’s import button. At the host, import the repository and choose your branch as the production branch. From then on, the host builds the site after each push.

The build command is `npm run build`. The other settings differ between hosts, so follow the ones for your host in the `README.md` that Studio puts in the repository.

For a site with a server, connect the repository first, then import from Studio. Studio adds the build tools for that host, pushes, and opens the host for you. Set any [variables](help:publishing.variables) the site needs in the host’s own dashboard. Your `.env` file is never pushed.

If the build fails, read the build log at the host. A successful push in Studio doesn’t mean the build worked.

## Another computer has pushed to the branch {#ahead}

While Studio is open, it looks at the branch from time to time. Choose **Check branch**, or **Check branch now** if Studio asks you to, to look at once.

- **An earlier push of this project**: choose **Push to branch** to move it forward.
- **A push from another computer**: choose **Pull from branch** to add those commits to the project’s history. This doesn’t change your pages, so your next push still sends your website as it is on this computer.
- **History this project didn’t push**: choose **Choose another branch**, or the button that starts with **Publish over**. Your website then replaces its files. The earlier commits stay beneath yours in the history.
- **The host’s branch holds more than the app brings in**: its files or history are too large for Studio to download. Nothing was changed. [Use another branch](help:publishing.git#branch) with a new name.

Pulling doesn’t merge another person’s page edits into your project. To work on a site together, see [sharing](help:editing.sharing).

## Publish scheduled posts while Studio is closed {#scheduled}

When you have a scheduled post and your repository is at GitHub, **Publish scheduled posts while the app is closed** appears. Turn it on, then push. Each push then includes the scheduled posts and a GitHub Actions workflow, which is a task GitHub runs for you. It publishes each post when its time comes.

- The access token needs permission to change workflows, as well as the repository’s contents. If yours lacks it, make a new one and choose **Update access token**.
- Anyone who can read the repository can read scheduled posts early. Drafts are never pushed.
- GitHub runs the workflow from the repository’s default branch only. If you push to another branch, copy the workflow file there. Studio names the file.
- On a public repository, GitHub turns the schedule off after 60 days without activity. Turn it on again in the repository’s Actions tab.
- If your host deploys from a deploy hook, add the hook’s address as a repository secret with the name Studio shows.

## A Git push or connection fails {#errors}

- **The repository refused this sign-in**: check the user name. Check that the token hasn’t expired and can push to this repository, then choose **Update access token**.
- **The host answered with a redirect**: the repository was moved or renamed, or its address is wrong. Copy the current `https://` address from the Git host.
- **The host refused the update to the branch**: the branch is protected, or a rule on the repository turned the push away. Use another branch, or change the rule.
- **The host could not be reached**: check your connection and choose **Try again**.
- **The push may have arrived**: choose **Check branch** before you push again.
- **The branch at the host changed**: check the branch, then decide whether to pull or push.
- **No credential is saved for this project here**: connect the repository again. This happens on another computer.
- **The address, branch or name holds the token**: remove the token from it and enter it only under **Access token**.
- **Password protected is on, or some pages are password protected**: a host that builds from Git can’t check Studio’s password. Export a Node.js server, or turn the protection off. You can also publish to Cloudflare, but if only some pages are protected, [that works for a static site only](help:publishing.choose-a-host#features).
- **The shop uses a demo store**: [allow a demo website](help:site.shopify#demo), then push.
- **Coming soon or Maintenance is on**: the repository would hold every page, so Studio doesn’t push. Set the site back to **Public**, or publish the holding page to another host yourself.

When Studio refuses for a password or a holding page, the version you pushed before stays online, open as it was. To close it, take it down or protect it at the host that builds it.
