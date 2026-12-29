---
id: publishing.variables
title: Set API keys and variables for a live site
summary: Send secret keys and other settings to your host without putting them in the website’s files.
aliases:
  - environment variables
  - env file
  - .env
  - api key on host
  - secrets
---

A variable is a named value that your site’s server code reads, such as an API key. Most websites need none. Studio lists the variables your site’s [API endpoints](help:code.endpoints) say they use. If there are none, **Publish** doesn’t show this section. Some features need a variable that [isn’t listed there](help:publishing.variables#not-listed).

## Send variables to your host {#set}

This is for the main site of a project with a server. Set the variables of a [test site](help:publishing.previews-and-rollback#staging) in the host’s dashboard.

1. Open **Publish** and find the section that starts with **Variables on**, followed by your host.
2. For each variable, choose **Set value** and enter it. If `.env` on this computer has a value for it, you can choose **Send from .env** instead.
3. Publish if the host needs it. See [when a new value takes effect](help:publishing.variables#effect).

The `.env` file holds the values you use while testing on this computer. Studio doesn’t publish or export it.

Studio shows whether a variable is **Set on** the host, **Not on** it yet because only `.env` has a value, or **Not set anywhere**. It never shows the value kept at the host. To change one, open its menu and choose **Enter a new value…** or **Replace with the value in .env**. To delete it, choose the **Remove from** option. Studio keeps no copy of a value you replace or remove. If you type a value, save it before you publish, or it’s discarded.

A value you set or remove here changes at the host at once. It stays changed even if you don’t publish, or the publish fails or is canceled.

## A variable your site needs isn’t listed in Publish {#not-listed}

**Publish** lists only the names your project declares. A few features read a variable that isn’t declared, such as the [built-in form service](help:site.forms-reference#built-in) and the [Shopify private token](help:site.shopify#private-token). Set those in your host’s dashboard, with the exact name, for the live site:

- **Cloudflare Pages**: in the Pages project’s settings, under **Variables and Secrets**.
- **Cloudflare, site with a server**: in the Worker’s settings. Add it as a secret, not plain text, because a publish from Studio keeps only a Worker’s secrets.
- **Netlify**: in the site’s settings. Make it available to functions, in production.
- **Vercel**: in the project’s settings, for production.
- **Web server**: in cPanel, under the app in **Setup Node.js App**. Then restart the app.

Except on a web server, publish again afterwards. If Studio says the site is up to date, choose **Publish anyway**.

For a site with a server, you can have Studio list the variable instead. With [Developer mode](help:code.developer-mode) on, [add its name](help:code.endpoints#variables) under **Environment variables** in Site settings, then set it in **Publish**. Do this for any variable your own endpoint imports from `$app/env/private`, because only declared names work there.

The pages of a static site can’t read variables from the host. They can use only [public variables](help:publishing.variables#public). The built-in form service on Cloudflare Pages is different, because it runs at Cloudflare.

## When a new value takes effect {#effect}

- **Cloudflare**: straight away. Cloudflare puts out the server again with the new value.
- **Netlify** and **Vercel**: with the next publish. If Studio says the site is up to date, choose **Publish anyway**. After a publish from the toolbar, it’s behind **View details**.
- **Web server**: straight away, because Studio restarts the app. Publish the app once before you set variables.

Some cPanel servers don’t let Studio set variables. This includes connections over FTPS. Open **Setup Node.js App** in cPanel, add the variables to the app there and restart it.

If you publish through [Git](help:publishing.git), set variables in the dashboard of the host that builds the site.

## Missing values and test keys {#warnings}

On a site with a server, Studio tells you before publishing if a listed variable has no value at the host. Choose **Review variables** to set it. Choose **Publish anyway** only if the part of the site that uses it can wait. That part fails for visitors until you set the value.

When you send a value from `.env`, Studio asks first if it looks like a test key, a sandbox value or an address only this computer can reach. These work while you test but may not work for visitors. Choose **Enter a different value**, or **Send anyway** if you mean it. Studio doesn’t check a value you type, so make sure it’s the live one.

If Netlify or Vercel shares a variable with other parts of your account, Studio may not be able to change or remove it. Change it at the host.

## Public variables that visitors can read {#public}

A variable whose name starts with `PUBLIC_` is sent to every visitor’s browser, so anyone can read it. Use it only for values that are meant to be public, and never for a password or a private key.

On a site with a server, set it [at the host](help:publishing.variables#set) like any other variable. The rest of this section is for a static site, where the value is built into the website’s files.

A static site that uses them shows a **Public variables** section in **Publish**, with each name and whether it has a value. If one has none, Studio warns you before publishing. Choose **Review variables** to set it.

Studio takes its value from `.env` on this computer when it builds the site. If it has no value there, the website is built without it. Turn on [Developer mode](help:code.developer-mode), set it under **Environment variables** in Site settings, then publish again.

## Keep API keys and secrets out of public code {#keep-secret}

Visitors can read anything you put in a page or its code. Before you publish or push to Git, Studio looks through the finished website for the private values in your `.env` files. If it finds one, it stops before anything is sent and names the variable and the file. Choose **Cancel**, take the value out of the page or code, then publish again. If you choose **Publish anyway** or **Push anyway**, Studio won’t ask again about that variable in that file. When you export the website, the result shows a warning instead.

Don’t rely on this to catch every secret. Studio skips short and common values, and can’t know about a secret that isn’t in `.env`. It also stops a publish when it finds a key or password that it saved for you, such as a hosting token.

To keep a secret private:

- Put it in `.env` while you test, and [send it to your host](help:publishing.variables#set) for the live site.
- Read it only in server code, such as an [API endpoint](help:code.endpoints#variables).
- Never type it into a page, a component, custom code or a variable whose name starts with `PUBLIC_`.
- Search your project for the value before you publish or share it.

If a secret has been online, replace it at the service that gave it to you, even if you have removed it from the site. Someone may have copied it.

## A variable can’t be sent or removed {#errors}

- **It has no value, or is empty, in .env**: enter a value with **Set value**.
- **Its value is made from another variable**: a host wouldn’t read it the same way. Enter the finished value.
- **The site’s endpoints don’t read it**: declare it in the site’s API endpoints first.
- **It is shared with other environments**: give the live site its own variable in the host’s settings.
- **The host keeps it where the server code can’t read it**: at Netlify, let functions use it, then set it again.
- **The host provides it itself**: use another name in your code.
- **Your plan or token may not allow it**: set it in the host’s dashboard.
- **The host may or may not have the new value**: check it there, or set it again.
- **The Worker’s latest version was never deployed**: publish the site, then set the variable.
- **The web server can’t set it**: add it under the app in cPanel’s **Setup Node.js App**, then restart the app. Do the same if Studio couldn’t confirm the restart.
