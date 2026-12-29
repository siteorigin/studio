---
id: publishing.domains
title: Connect a domain to your published website
summary: Add a domain you own, copy its DNS records, wait for HTTPS and keep your email working.
aliases:
  - custom domain
  - dns records
  - cname
  - nameservers
  - www
  - ssl certificate
  - domain not working
---

These steps are for Cloudflare, Netlify and Vercel. Buy the domain from any domain registrar first, and publish the website once. With your own web server, connect the domain through your hosting company instead.

## Add a domain and its DNS records {#add}

DNS is the system that tells browsers where a domain leads. A DNS record is one line of it.

1. Open **Publish** and open **Use your own domain**. Once you have added a domain, the section is called **Your own domain**, and **Add another domain** adds more. Right after your first publish, choose **Add a domain** under **Next steps** to open it.
2. Type the domain under **Your domain**, such as `yourbusiness.com`. Leave out `https://` and anything after the domain.
3. Choose **Add domain**.
4. If Studio shows a table of records, sign in to the company that manages your domain’s DNS. Studio names it when it can tell.
5. Add each record with the **Type**, **Name/Host** and **Value/Points to** shown. Use the copy buttons.
6. Go back to Studio. It checks automatically, or choose **Check now**.

Some DNS companies add your domain to the end of the name themselves. There, enter only the part before it, or `@` for the domain itself. Remove an old A, AAAA or CNAME record for the same name if it points to a previous website. Leave existing MX and TXT records alone, since email uses them. Netlify or Vercel can ask for a new TXT record first, to prove the domain is yours.

If your website is at Cloudflare and Cloudflare also manages the domain’s DNS, Studio can add the record itself, when an account you connected allows it. If the domain shows a button starting with **Allow**, choose it and approve, then choose **Add DNS record** if it appears. For a site with a server, it must be the account you publish with. For Netlify and Vercel, add the records yourself.

## Make the domain your website’s main address {#main}

When the domain is **Live**, choose **Use as website address and publish**, beside it or in its **Actions** menu. Studio sets the website’s Public URL and publishes.

If Studio asks whether to use the domain as your website’s address instead, choose the button that starts with **Use**, then choose **Publish**. That button only saves the address.

Either way, links in search results, social previews and the sitemap use the new address after the publish.

You can’t change the address while the [design is locked](help:together.content-mode#unlock) (Studio calls this content mode), the project is read-only, or the AI is making changes. If the button is unavailable, Studio says why.

After you publish, open the domain in a browser and check a few pages.

## What the DNS and HTTPS statuses mean {#status}

- **Record needed** or **Records needed**: add the records shown. If you already did, the host can take up to 48 hours to see them.
- **Setting up DNS** or **Checking DNS**: the host is working on it.
- **Securing HTTPS**: the host is making the certificate that gives visitors a secure connection. This usually takes a few minutes, sometimes up to an hour.
- **Confirming HTTPS**: Netlify has the certificate and is checking that the domain responds.
- **Live**: visitors can use the domain.
- **Choose setup**: pick whether the host manages the DNS, or you use the www address.
- **Not used**: you chose the www address instead.
- **Setup failed**: read the reason, fix it at the host or in your DNS, then choose **Check now**.

You can close **Publish** while you wait.

## Use www or the domain without it on Cloudflare {#www}

Cloudflare Pages can use a domain without www only when Cloudflare manages its DNS. If another company does, Studio offers two ways:

- **Use www instead**: keep your nameservers. Add the www address in Studio, then add its record at your DNS company. Once it is live, set up forwarding from the bare domain to the www address there.
- **Move DNS to Cloudflare**: use the address without www. This moves all of the domain’s DNS, including email.

To send visitors from www to a domain without it, tick **Also send www** beside the domain before you choose **Add domain**. The full label names your www address. Studio offers this for a static site on Cloudflare. It starts ticked if you connected with a token, and clear if you signed in through the browser, because it asks for one more permission. It works only when Cloudflare manages the domain in an account you connected. If Studio can’t set it up, the message says why.

For a site with a server, Cloudflare must manage the domain’s DNS in the same account, and Studio doesn’t set up www for you. Add the www address as another domain.

## Keep email working when you change nameservers {#email}

Nameservers decide which company manages a domain’s DNS. Studio never changes them. If you move them yourself, your email depends on records being copied to the new company.

1. Add the domain in Cloudflare’s dashboard.
2. Compare the records there with those at your current DNS company. Check MX, SPF, DKIM and DMARC. Add any that are missing.
3. At your registrar, change the nameservers to the ones Cloudflare gives you.
4. When Cloudflare shows the domain as active, add it in Studio or choose **Check now**.
5. Send and receive a test email.

If email stops, add the missing records at Cloudflare. Your email provider’s help pages list them.

## Remove or replace a domain {#remove}

Open the domain’s **Actions** menu and choose **Remove…**, then confirm with **Remove domain**. Visitors who use that domain stop reaching this website. Your project and files don’t change. Studio removes only the DNS records it added, so delete any you added yourself at your DNS company.

If it was the website’s Public URL, change that in Site settings and publish again. At Netlify, removing the primary domain makes one of the site’s other domains primary.

If adding a domain at Cloudflare would replace existing records, Studio shows them first. Choose **Replace it** or **Replace them** only if you no longer want the website they lead to, then confirm with **Replace record** or **Replace records**. When you later remove the domain, **Remove and restore** puts the old records back, and **Remove only** leaves them out.

If a host says a domain is already in use, remove it from the other site or account first, then add it again.

## A domain can’t be added or removed {#errors}

- **It is already used by another site or account**: remove it there first, then add it again.
- **It is the host’s own address**: an address ending in `.pages.dev`, `.workers.dev`, `.netlify.app` or `.vercel.app` already works, so you can share it now. Enter a domain you registered.
- **The name isn’t accepted**: enter only the domain, such as `example.com`.
- **Cloudflare does not manage its DNS yet**: finish changing the nameservers, wait until Cloudflare shows the domain as active, then add it again.
- **The token or sign-in can’t read or change DNS**: allow it when Studio asks, or [add the permission to the token](help:publishing.cloudflare#token).
- **The DNS records changed while it was being added**: nothing in the DNS was changed. Add it again.
- **www already has a record or redirect rule**: Studio leaves it alone. Delete it in Cloudflare’s DNS or Rules settings if you want the redirect.
- **www is already sent to your domain by Studio’s redirect**: to use www as a domain of its own, remove the bare domain or the redirect rule first.
- **Cloudflare would not add the redirect rule**: the Free plan allows 10. Delete one you don’t use.
- **The certificate is being set up**: Netlify can’t change domains until it’s done. Try again in a few minutes.
- **A record is still there after removal**: delete the record named in the message in Cloudflare’s DNS settings, or visitors get an error.
- **The host may or may not have changed it**: choose **Check now** before you try again.
