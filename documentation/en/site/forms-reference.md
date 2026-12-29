---
id: site.forms-reference
title: Form field types, services and spam protection
summary: Every field type and setting, how each form service works, Turnstile, and why a form can’t be sent.
aliases:
  - form fields
  - form builder
  - captcha
  - Turnstile
  - spam submissions
  - Formspree
  - Netlify Forms
  - hidden field
---

This is the reference for Foundation’s **Contact form** and **Signup form**. For a first setup, start with [Connect a contact form](help:editing.contact-form).

## Which field types a form can have {#types}

A form holds up to 12 fields. Set **Type** to:

- **Short text** or **Long text**: a line, or several lines.
- **Email address**, **Telephone** or **Web address**: phones show a suitable keyboard. Email and web addresses are checked.
- **Number**: a number, decimals included, with an optional range.
- **Date** or **Time**: the browser’s own picker.
- **Single choice**, **Multiple choice** or **Dropdown**: answers you list in **Choices**.
- **Checkbox**: one box, such as an agreement.
- **File upload**: see [file uploads](help:editing.contact-form#files).
- **Hidden value**: sent with the message and never shown.

## What each field setting does {#settings}

The settings shown depend on the field’s type.

- **Label**: the question visitors read.
- **Choices**: up to 24 answers, each different. Add at least two. If you reword one, it is still sent as it was first written, so old and new answers match. A note under it shows the words it is sent as. To send the new words, remove the choice and add it again.
- **Field name**, the last setting: the name the answer is sent under. It stays the same when you change the label. Clear it to make a new one.
- **Required**: visitors can’t send the form without it.
- The setting after **Required**: example text shown inside an empty field, such as “name@example.com”. It disappears when the visitor types. In a **Dropdown**, it shows until a choice is picked. Dates, times, files, checkboxes and single or multiple choice don’t have it. Don’t put anything there that visitors need while they type. Use **Hint** for that.
- **Hint**: a line under the field, such as “Weekdays only”.
- **Earliest date** and **Latest date**: write dates like `2026-03-14`. **Earliest date** also takes `today`.
- **Minimum** and **Maximum**: the range for a number.
- **Accepted files**: file types the picker offers, such as `.pdf`.
- **Value**: what a **Hidden value** sends. Leave it empty to send the page’s path, such as `/properties/oak-house/`, which tells you where a message came from.

- **Picture for choices**: a wide picture for a **Single choice** or **Multiple choice** question. With two to four choices, each gets an equal slice of the picture, in order.

Foundation’s **Signup form** has no date limits, number limits or **Picture for choices**. Two fields can’t share a **Field name**.

## Change how a form’s fields and button look {#appearance}

Select the form and open **Content**, then **Display**:

- **Field edges**: **Box** draws a frame around each field. **Underline** draws one line below it.
- **Pair short fields when they fit**: puts short fields, such as a name and an email address, side by side where there is room. It is on to start with.
- **Lines in long answers**: how tall a **Long text** field is, from 2 to 12 lines. It starts at 5.
- **Button position**: **Automatic**, **Start**, **Centre**, **End** or **Full width**.

These are the settings of Foundation’s two forms. Another theme’s form can have different ones.

## Fill a form’s choices from a collection {#collection-choices}

For a **Dropdown** or **Single choice** question, set **Choices from** to **A collection**. The setting shows once your site has a collection. **Multiple choice** doesn’t have it. The form then offers its entries, such as your courses or rooms, and stays up to date as you add entries.

- Choose which entries to offer.
- **Each choice shows**: the field to show, such as the title.
- **Extra choices**: answers added after the entries, such as “Help me choose”.

The message you receive has the words the visitor saw. If you rename an entry, later messages have the new name.

Choose **Typed in** to go back to a list you write. The choices you typed before are kept. Visitors see new entries after you publish.

## How each form service handles messages {#services}

A static website can’t send email by itself, so a service receives each message.

- **Form endpoint (Formspree, Basin…)**: make a form at the service and paste its HTTPS address in **Form endpoint URL**. The service keeps messages and emails them to you. Formspree and Basin suit Foundation’s forms. Getform is now called Forminit, and its newer forms drop the answers, so choose another service. A note under the menu says so if you enter one of its addresses.
- **Web3Forms**: enter your email address at Web3Forms and paste the key it sends you in **Web3Forms access key**. The key is public by design.
- **Netlify Forms (Netlify hosting only)**: works only for a site on Netlify. Publishing the live site there from Studio turns on form detection. If Studio says it couldn’t confirm this, turn it on under Forms in the site’s Netlify settings and publish again. Give each form its own **Form name**.
- **The site’s own endpoint**: a site with a server can use a path such as `/api/contact`. See [Receive a form at your own endpoint](help:site.forms-reference#endpoint).

Limits, storage and prices are the service’s. **Form name** also names the form in your site’s analytics.

## Send messages through the site’s own server {#built-in}

This is for developers. Some forms also list a built-in service, which needs no form account. Foundation’s forms don’t list it, so this applies only if you see it under **Form service**. It runs on a site with a server, or on Cloudflare Pages. Set these variables on the host:

- `SITEORIGIN_FORM_EMAIL_TO`, `SITEORIGIN_FORM_EMAIL_FROM` and `SITEORIGIN_FORM_RESEND_API_KEY`: email each message through Resend.
- `SITEORIGIN_FORM_WEBHOOK_URL`: send each message to a webhook. If you set up email too, each message goes to both.
- `SITEORIGIN_TURNSTILE_SECRET_KEY`: the secret key, if the form uses Turnstile. Once it is set, every form that uses this service needs a site key, or its messages are refused.

It can’t receive files.

**Site with a server**: turn on Developer mode. In **Site settings**, choose **Deployment and API endpoints**, open **Environment variables** and add each name there. Then **Publish** lists them, and you can [send the values to your host](help:publishing.variables#set). You can also [set them in the host’s dashboard](help:publishing.variables#not-listed), then publish again. On Cloudflare, add them as secrets, because a publish from Studio keeps only a Worker’s secrets.

**Static site on Cloudflare Pages**: **Publish** doesn’t list them. In Cloudflare’s dashboard, open the Pages project’s settings, then **Variables and Secrets**. Add them for the live site, publish again and send a test message. If Studio says the site is up to date, choose **Publish anyway**.

## Receive a form at your own endpoint {#endpoint}

With Developer mode on, a site with a server can answer forms with its own code. Add an endpoint that handles `POST` under **API endpoints** in Site settings and read the answers with `request.formData()`. See [API endpoints](help:code.endpoints).

Then select the form. With **Site type** set to **Site with server**, choose **Choose one of your site’s endpoints** under **Form endpoint URL**. The list has only those that answer `POST` and have no parameter in their address. You can also type the path, which starts with `/api/`. An endpoint on another website must have a full `https://` address.

Only a server can run the endpoint. **Publish to web** adds one by itself when the site has an endpoint. An export needs **Site type** set to **Site with server**. Until you set that, Studio marks the form as unable to send.

## Stop spam with Cloudflare Turnstile {#spam}

Every form has a hidden field that catches simple robots. If spam still gets through, add Turnstile, a check that rarely asks visitors to do anything.

**Before you turn it on, check your cookie consent.** If your site asks for consent, the check loads only after the visitor accepts **Analytics**. Visitors who decline or don’t answer can’t send the form. Show another way to reach you beside it, such as an email address.

1. Make a Turnstile widget at Cloudflare for your website’s address.
2. Paste its site key into **Cloudflare Turnstile site key**, under **Sending**.
3. Put the secret key in your form service. At Formspree, open the form’s CAPTCHA section and choose Cloudflare Turnstile first. At Basin, open Settings, then Spam, paste both keys and turn on the setting that requires a valid Turnstile response. Never paste the secret key in Studio.
4. Publish, then send a message from the live site.

Turnstile works with a form service’s HTTPS address and with Web3Forms on a paid plan. It also works with the [built-in service](help:site.forms-reference#built-in), where the secret key goes on your host. It doesn’t work with Netlify Forms or your own endpoint. If the check can’t load, the visitor sees a message and a button to try again, and nothing is sent.

## Set what visitors read before and after sending {#wording}

Under **Messages**:

- **Button label**, **Sent message** and **Error message**: leave them empty to use the site’s [visitor text](help:site.visitor-text) in the page’s language.
- **Privacy notice**: a line above the button about how you use the answers, with a link to your policy.
- **After sending, go to**: a page or web address. For Web3Forms, set the site’s [Public URL](help:site.details#public-url) so this also works without JavaScript.

**Error message** shows when the service refuses the message or can’t be reached. The visitor’s answers stay in the form, so they can try again. **Sent message** means the service took the message, not that an email reached you. While a form isn’t connected, visitors see a note and can’t press the button.

## Describe a form for AI agents in the browser {#agents}

First turn on [Forms and search for browser assistants](help:seo.crawlers-and-ai#webmcp) in Site settings. Then select the form and open **Advanced**. Two settings tell an AI agent in a visitor’s browser what the form is for:

- **Agent tool name**: a short name made of letters, digits, `_` and `-`. If two forms on a page have the same name, Studio numbers them.
- **Agent tool description**: leave it empty to have one made from the heading.

The visitor always checks and sends the message. A form is offered to agents only while it can send. A copy of a theme’s form whose code was edited may not be offered at all. The note under **Agent tool name** says so.

## Why a form can’t be sent {#blocked}

Studio marks most forms that can’t work and says why. Common causes:

- No service is connected, or the address is the sample one.
- The endpoint doesn’t start with `https://`.
- A question with choices has none.
- Two fields share a **Field name**.
- The form uses the site’s own endpoint, and **Site type** is **Static site**. See [Receive a form at your own endpoint](help:site.forms-reference#endpoint).
- A **Checkbox** has no **Label**. Visitors would have nothing to agree to, so they can’t send the form.
- The Turnstile key isn’t a site key.

Select the form and fix the field with the message. Then [test delivery](help:editing.contact-form#test).

An ordinary send in Studio’s **Preview** is practice and never reaches your inbox. **Send a real test…** sends one real message. A connected form also sends real messages on a page you opened with **Open in browser**, so don’t try it there with a client’s form service.
