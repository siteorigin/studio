---
id: site.analytics-and-integrations
title: Add analytics and advertising tags
summary: Connect Google Analytics, Plausible, Meta Pixel or another service, count form sends and link clicks, and fix setup errors.
aliases:
  - Google Analytics
  - GA4
  - visitor statistics
  - tracking code
  - tracking pixel
  - Google Tag Manager
  - conversion tracking
---

Studio has 25 analytics and advertising services built in. You enter an ID from the service, and Studio adds its code to every page of the published website. Find them in **Site settings**, **Integrations and code**, under **Integrations**.

## Add Google Analytics or another service {#add}

1. Make an account with the service and add your website there. Copy its ID.
2. In Studio, open **Site settings**, **Integrations and code**, **Integrations**.
3. Find the service and choose **Add**. Use the search box, or the filters **No cookies**, **Heatmaps and recordings** and **Advertising**. Google Analytics is under **Advertising**.
4. Paste the ID and choose **Add** again. **Where to find the** followed by the setting's name opens the service's own help.
5. Publish the site.

Many services accept their whole snippet in the field, and Studio takes the ID out of it. **More settings** holds addresses you need only if you host the service yourself or send it through your own domain.

If the service sets cookies or your visitors must agree first, turn on [consent](help:site.privacy-and-consent#ask) too. The settings of each service are in [the integrations list](help:site.integration-services).

## Check that visits are counted {#check}

An added service says **Set up** when its settings are in a form Studio can use. That doesn't prove the ID is yours or that visits arrive. To check:

1. Publish the site and open its live address in a private browser window.
2. If the site asks for consent, choose **Accept** or **Accept all**.
3. Open the service's dashboard and look for a visit. Some show it within a minute, others only after hours.

Studio doesn’t show visitor numbers itself. To see how many visitors you had yesterday, or on any day since you published with the service, look in its dashboard.

The services never run in the editor or its preview, so your own work isn't counted. If nothing arrives, turn off your ad blocker, which stops many of these services, and check that the domain in the service matches the live one.

## Count the forms visitors send {#forms}

Every service in the list except Cloudflare Web Analytics can count the forms visitors send, except newsletter sign-ups. You don't have to add anything to the form. Most call the event "Form submitted" and keep the form's name with it. The others:

- **Fathom Analytics**, **GoatCounter**, **Microsoft Clarity**, **Cabin Analytics** and **Clicky**: put the form's name in the event, such as "Form submitted: Contact".
- **Google Analytics**, **Simple Analytics** and **DataFast**: `form_submitted`.
- **TikTok Pixel**: `SubmitForm`.
- **Meta Pixel** and **Pinterest Tag**: a lead.
- **Google Ads** and **LinkedIn Insight Tag**: a conversion, without the form's name. Nothing is recorded until you enter the **Conversion label** for Google Ads or the **Conversion ID** for LinkedIn.

Some need a step in the service before the forms show there:

- **Plausible Analytics**: add "Form submitted" as a custom event goal.
- **Ahrefs Web Analytics**: add it under Tracked events.
- **Cabin Analytics**: needs a plan with custom events.

Sign-up forms connected to Mailchimp, Kit, Buttondown, MailerLite or Beehiiv are never counted, because the provider's own page or form takes the sign-up. Look at the provider's figures for those.

No service is given what the visitor typed.

## Count clicks on a button or link {#clicks}

Edit a link to another website or to a file, and turn on **Count clicks in analytics**. Links to your own pages, email addresses and phone numbers don't have the switch.

**Event name** is what the service calls the click, up to 50 characters. Leave it empty to use the link's own words, such as "Book a table".

Clicks are counted on the published site only, and only after consent if the site asks for it. Counting never delays the visitor. The line under the switch names the services that will record it. If you have none yet, the choice is kept for when you add one. Cloudflare Web Analytics, GoatCounter, Google Ads and the Pinterest, TikTok, LinkedIn and Meta tags don't take these events.

## See link clicks in each analytics service {#click-reports}

- **Plausible Analytics**: add a custom event goal with the same name as the event.
- **Google Analytics**: spaces become underscores, so "Book a call" is `Book_a_call`, and the name is cut to 40 characters. It can also record its own `click` or `file_download` event for the same click, while Enhanced measurement has those on.
- **DataFast**: uses lowercase and underscores, so "Book a call" is `book_a_call`.
- **Ahrefs Web Analytics**: records links to other sites by itself, by address, so your event name is used only for files. Add the name under Tracked events there.
- **Cabin Analytics**: needs a plan with custom events.
- **Clicky**: records a goal, beside its own entry for the outside link or download.

## An integration says Left out {#fix}

**Left out** means the service is added, but one of its settings can't be used, so the website is built without it. Choose **Settings** and correct the marked field. Project health lists the same problem as **Integrations that aren’t set up right**.

**Not saved** means what you typed was refused. Choose **Review error**. Usually it is an ID from another product, such as a Google Ads ID (starting `AW-`) in the Google Analytics field, which needs one starting `G-`.

**Cookies without consent** means the service sets cookies and the site doesn't ask first. That is a warning, not an error.

## Remove an integration {#remove}

Choose **Settings** on the service, then **Remove**, and publish. The code leaves every page. The service keeps the figures it already has, and cookies it left in visitors' browsers stay until they expire.

## Use a service that isn’t in the list {#other}

If a service gives you a script, turn on [Developer mode](help:code.developer-mode) and paste it in **Head code** under **Custom code**. Google Tag Manager works this way. See [custom code](help:code.custom-code).

While the site asks for consent, scripts in the head code wait until a visitor accepts **Analytics**, even if they are for advertising. Studio can't see which services a tag manager loads, so check that each one has a place in your privacy notice.
