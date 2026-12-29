---
id: publishing.cloudflare
title: Publish to Cloudflare
summary: Connect Cloudflare, make a Pages or Workers site, and fix permission and account problems.
aliases:
  - cloudflare pages
  - cloudflare workers
  - pages.dev
  - workers.dev
  - cloudflare api token
---

Studio publishes a static site to Cloudflare Pages and a site with a server to a Cloudflare Worker. It uses the one that matches your [site type](help:publishing.static-or-server#choose).

## Sign in to Cloudflare from Studio {#connect}

1. Open **Publish**, choose **Publish to web** and pick **Cloudflare**.
2. Choose **Sign in with Cloudflare**. Your browser opens Cloudflare, where you can also create a free account.
3. Approve the access, then go back to Studio.

If you can reach several Cloudflare accounts, choose one under **Cloudflare account**. If you connected more than one sign-in or token that reaches the same account, the line below says which one is used. To switch, choose the link there that starts with **Use the token for**. Signing out or disconnecting [removes every account](help:publishing.choose-a-host#accounts) that connection reaches.

Studio asks only for what it needs at the time. If a later step needs more, such as changing a domain’s DNS, you see a button starting with **Allow**. Choose it, approve in the browser, then publish or add the domain again.

If the browser never comes back, choose **Cancel** and try again, or choose **Paste a token instead**.

## Create a Cloudflare API token with the right permissions {#token}

1. Choose **Paste a token instead**.
2. Choose **Create an API token in Cloudflare**. The page opens with the permissions filled in.
3. Create the token and copy it. Cloudflare shows it once.
4. Paste it under **API token** and choose **Test and connect**.

If you make the token by hand, give it these permissions:

- **Account, Cloudflare Pages, Edit**: publish a static site.
- **Account, Workers Scripts, Edit**: publish a site with a server.
- **Zone, Zone, Read** and **Zone, DNS, Edit**: add DNS records for your domain.
- **Zone, Single Redirect, Edit**: send the www address to your main domain.
- **Zone, Workers Routes, Edit**: use your domain with a site with a server.

If Studio says the token reaches no account, edit its Account Resources at Cloudflare, then choose **Check again**.

## Name a new Cloudflare site or use an existing one {#site}

Type a name under **Your website’s address** and choose **Create site**. Creating it publishes nothing.

A static site gets an address ending in `.pages.dev`. Use lowercase letters, numbers and hyphens, up to 58 characters. If the name is taken, try another.

A site with a server gets an address ending in `.workers.dev`, after your account’s own subdomain. If your account has no workers.dev subdomain yet, open Workers & Pages at Cloudflare to choose one, then check again in Studio.

To use a site you already have, open **Use a site already on Cloudflare**, find it and choose **Replace this site…**. Publishing replaces what is live there.

## Password protection and forms on Cloudflare Pages {#password-forms}

For a static site, Studio adds a small program that Cloudflare Pages runs. It asks visitors for the site’s password, for the whole site or only for the pages that require it, and receives messages from Studio’s built-in forms. Form messages count toward Cloudflare’s free daily allowance. You don’t need a separate server. If Studio has picked **Site with server** because of a form, you can [choose the site type](help:publishing.static-or-server#choose) yourself.

If you turned on a password, open the live address in a private window after publishing and check that it asks. Each visit to a page or file runs the check, which uses Cloudflare’s free allowance of 100,000 requests a day. The account’s other Workers share it.

Studio sets the project to **Fail closed**, so visitors get an error page, not your protected pages, until the next day if the allowance runs out. A paid Workers plan avoids this. If Cloudflare doesn’t let Studio do that, nothing is published. Set the project to Fail closed in its settings at Cloudflare, then publish again.

A site with a server on Cloudflare can ask for a password for the whole site, but not for single pages. Those pages stay [open to anyone with the address](help:publishing.choose-a-host#features).

Studio needs the file names `_worker.js` and `_routes.json` for this. If your project has its own file with one of those names, rename or remove it. See [passwords and visibility](help:site.visibility-and-passwords).

## Old Cloudflare versions stay open after you add a password {#old-deployments}

Cloudflare Pages gives each deployment an address of its own, and keeps the earlier ones. A new password applies only to what you publish from then on. Versions from before it can still open without a password, and versions made with an old password still take that one.

After you turn on a password, change it or protect a page:

1. Publish the site.
2. In Cloudflare’s dashboard, open the Pages project and its list of deployments.
3. Delete the earlier deployments that show what you want to keep private.

## Cloudflare limits and publishing errors {#limits}

- **A file is too large**: each file can be up to 25 MB. Compress the file, or host a long video elsewhere and embed it.
- **Two files look the same to Cloudflare**: rename one of the files named in the message.
- **Your role can’t publish**: ask the owner of the Cloudflare account to give you a role that can edit Pages or Workers.
- **A Node.js module isn’t available**: Workers don’t provide every part of Node.js. Change the code, or publish to a host that runs Node.js.
- **Too many requests**: wait a minute and publish again.
- **Cloudflare took too long**: look at the site in Cloudflare’s dashboard before you publish again.

Earlier versions of a site with a server can’t be put back from Studio, because each version carries the secrets it had at the time.

## What Cloudflare’s other error messages ask you to do {#errors}

- **No such Pages project or Worker**: it was deleted or renamed at Cloudflare. Choose or create another site.
- **The name is already in this account**: pick that site from the list, or use another name.
- **Cloudflare didn’t say which branch is the live site**: check the project’s production branch in its settings at Cloudflare, then publish again.
- **The new version went up as a preview**: the production branch is set wrongly. Correct it there and publish again.
- **The server code could not start**: check that the site runs in **Preview** in Studio, fix any error, then publish again.
- **workers.dev is not turned on**: turn it on in the Worker’s settings at Cloudflare, then publish again.
- **A step failed and the version before is still live**: publish again. If it repeats, open the deployment at Cloudflare to read its log.
- **An answer could not be read, or Cloudflare answered with an error number**: wait a few minutes and try again.
- **The site was built without its password check or form handler**: nothing was published. Publish again.
