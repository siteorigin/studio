---
id: publishing.vercel
title: Publish to Vercel
summary: Connect Vercel with an access token, make a project, and fix plan, team and preview problems.
aliases:
  - vercel.app
  - vercel token
  - vercel hobby plan
  - deployment protection
  - vercel project
---

Vercel can host a static site or a site with a server. Its free plan is for personal, non-commercial sites. For a business, use a paid plan or [compare the other hosts](help:publishing.choose-a-host#compare).

## Connect Vercel with an access token {#connect}

1. Open **Publish**, choose **Publish to web** and pick **Vercel**.
2. Create a free account if you need one, then choose **Create an access token in Vercel**.
3. At Vercel, give the token a name. Under Scope, choose the account or team that will own the website.
4. Create the token and copy it. Vercel shows it once.
5. Paste it under **Access token** in Studio and choose **Test and connect**.

If you see several names under **Account or team**, choose the one that should own the website.

If the team you want is missing, the token’s scope doesn’t include it. Create another token with the right scope and choose **Replace token**.

## Name a new Vercel project or use an existing one {#site}

Type a name under **Your website’s address** and choose **Create site**. Use lowercase letters, numbers, dots, underscores and hyphens, up to 100 characters. Three hyphens in a row are not allowed.

The website’s address ends in `.vercel.app`. If another project already uses the name in its address, Vercel gives yours a different one. Studio shows the real address after you publish.

To use a project you already have, open **Use a site already on Vercel**, find it and choose **Replace this site…**. Publishing replaces what is live there.

## A Vercel preview asks people to sign in {#preview-login}

Vercel can protect previews so that only people in your account or team can open them. This is called Deployment Protection. Your live website is separate from its previews.

To let a client see one, open the deployment at Vercel and use Share there, or change the protection in the project’s settings.

A new project’s first deployment always goes live, so Studio can’t make a preview first. Publish the site once, then [make previews](help:publishing.previews-and-rollback#preview).

## Use a password on a live Vercel site {#password}

Vercel can’t check the password you set in Studio, whether the site is static or has a server. Use Vercel’s own Deployment Protection. What it costs depends on your plan.

1. In the project’s Settings at Vercel, open Deployment Protection.
2. Turn on Password Protection for one password that visitors share, or Vercel Authentication for people with access through Vercel.
3. Set it to cover All Deployments. Standard Protection leaves the live address open.
4. In Studio, keep **Password protected** on and open **Publish**.
5. Tick the box that says Vercel’s protection is turned on, then publish.

After publishing, Studio opens the live site without a password. If it says the site may be open to anyone, correct the setting at Vercel, then publish again. Studio asks you to confirm each time you publish.

If only some pages have **Require a password**, Studio doesn’t show the tick box. Those pages are [open to anyone](help:publishing.choose-a-host#features) unless you protect the whole site at Vercel.

## Vercel plan limits and publishing errors {#limits}

- **Vercel refused the plan or its limits**: check the project’s usage and plan at Vercel, then publish again.
- **The token can’t use this team**: create a token whose scope includes the team, then choose **Replace token**.
- **vercel.json is invalid or replaces Studio’s rules**: your project has its own `static/vercel.json`. Fix the file, or delete or rename it so Studio can write the redirects and headers.
- **A variable’s name is reserved**: Vercel keeps some names for itself. Rename the variable in your code.
- **A variable is shared with other environments**: change it at Vercel, where you can see everything it affects.

Studio doesn’t list earlier Vercel deployments. To go back to one, open the project at Vercel. Publishing again from Studio replaces it with your current saved website.

## What Vercel’s other error messages ask you to do {#errors}

- **Vercel no longer has this project**: it was deleted, or the token can’t reach it. Choose the project again.
- **Your account now keeps its projects in a team**: choose the project again from that team.
- **The token can’t set variables**: use a token whose scope includes the team, or ask a team owner. Your role may not allow it.
- **The team already has a project with that name**: choose that project, or use another name.
- **Vercel may or may not have made the project**: look for it at Vercel before you create it again.
- **The project’s domains point at different deployments**: point them at one, in the project’s settings at Vercel.
- **The new version could not be put at every domain**: check the project’s domains at Vercel.
- **Vercel could not set up the server functions**: read the deployment’s logs at Vercel.
- **The site uses incremental static regeneration**: publishing from Studio doesn’t support a route’s `isr` setting. Remove it from the code.
- **Vercel took too long, or its answer could not be read**: wait a few minutes and publish again.
