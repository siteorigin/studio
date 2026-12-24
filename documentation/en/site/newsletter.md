---
id: site.newsletter
title: Connect Mailchimp, Kit, MailerLite, Buttondown or Beehiiv
summary: Which sign-up forms can send to these providers, the value each one needs, and what to do if yours can’t.
aliases:
  - Mailchimp
  - ConvertKit
  - MailerLite
  - Buttondown
  - Beehiiv
  - email list
  - email marketing
---

To place the form, start with [Connect a newsletter signup form](help:editing.contact-form#signup). This page covers what each provider needs.

## Check whether your sign-up form lists the provider {#available}

Foundation’s **Signup form** doesn’t list any of these providers at the moment. It offers a form endpoint, Web3Forms and Netlify Forms. With Foundation, you can:

- Use a form service that passes new addresses to your list. See [Forms reference](help:site.forms-reference#services).
- Put the provider’s own form on the page with [an embed](help:editing.links#embed).
- Add a button that opens the provider’s sign-up page.

Another theme’s form may list the provider. To check, select the form, open **Content**, then **Sending**, and look at **Form service**. If your provider is there, choose it and follow its section below. No provider asks for an API key. Contact forms never list newsletter providers.

## Connect a Mailchimp audience {#mailchimp}

Paste your embedded form code, or the `list-manage.com` address it posts to, into **Mailchimp form**.

The form can send an email address, a first name and a last name. Name those fields **First name** and **Last name**. If your audience requires anything else, make it optional in Mailchimp, or sign-ups are refused.

After sending, visitors finish on Mailchimp’s own page.

## Connect a Kit (ConvertKit) form {#kit}

Paste one of these into **Kit form**:

- The form’s HTML embed code.
- The address it posts to, such as `https://app.kit.com/forms/1234567/subscriptions`.
- Its numeric form ID.

Kit receives the email address, and a **Name** field as the first name. Make any other field on the Kit form optional, and the first name too if your form doesn’t ask for it. Visitors finish on Kit’s own page.

## Connect a Buttondown newsletter {#buttondown}

Enter your username in **Buttondown username**. You can also paste the address your Buttondown embed form posts to, which starts with `https://buttondown.com/api/emails/embed-subscribe/`.

Buttondown receives the email address, and visitors finish on its own page. Your form sends its other fields too, but Buttondown may ignore them, so ask for the email address alone.

## Connect a MailerLite form {#mailerlite}

In MailerLite, open the **Overview** of your embedded form. Then paste one of these into **MailerLite form**:

- Both JavaScript snippets, one after the other and unchanged. The form shows on your page.
- The form’s Share URL, which starts with `https://dashboard.mailerlite.com/forms/`. Your page links to the form.

MailerLite’s own form is used, so the fields in Studio aren’t. Change its fields and wording in MailerLite.

## Connect a Beehiiv publication {#beehiiv}

Paste one of these into **Beehiiv form**:

- The embed code of one subscribe form, from **Get embed code** in Beehiiv. The form shows on your page.
- Your subscribe page, such as `https://your-publication.beehiiv.com/subscribe`. Your page links to it. A custom domain can’t be used.

Beehiiv’s own form is used, so the fields in Studio aren’t.

## Test a newsletter sign-up {#test-signup}

Publish the site, sign up with an address of your own, and look for it in the provider’s subscriber list. Check spam for a confirmation email, since many lists add people only after they confirm.

With Mailchimp, Kit and Buttondown, visitors leave for the provider’s page. The form’s **Sent message**, **Error message** and **After sending, go to** aren’t used, and your site can’t tell whether the sign-up worked.

Your site’s [analytics](help:site.analytics-and-integrations) don’t count sign-ups with any of these providers. Look at the numbers in the provider’s own account.

A MailerLite or Beehiiv form shown on your page loads after the visitor presses Show, and waits for consent if your site asks for it. The editor doesn’t load it. Every sign-up form needs an **Email address** field for the providers that use the form in Studio.
