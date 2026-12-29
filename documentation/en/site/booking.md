---
id: site.booking
title: Add a Calendly or Cal.com booking calendar
summary: Show a booking calendar on a page, set its size, colors and layout, and see why it doesn’t load.
aliases:
  - appointment scheduling
  - online booking
  - Calendly
  - Cal.com
  - schedule a meeting
  - appointments
  - booking widget
---

Visitors can choose a free time from your calendar without leaving the page. If you only need a preferred date and will confirm it yourself, use [a booking request form](help:editing.contact-form#booking).

## Embed your Calendly or Cal.com calendar {#embed-calendar}

1. Copy your booking link from the service, such as `calendly.com/your-name/30min` or `cal.com/your-name/30min`.
2. In Studio, choose **Insert** and add Foundation’s **Embed** section. **Compact embed** fits inside a column.
3. Paste the link into **Embed address**. The service’s inline embed code works too.
4. Write an **Embed title**, such as “Book a consultation”. Screen readers announce it and the Show button shows it.
5. Choose **Use a 700px height** when it is offered, so the month and times fit.

The editor never loads the calendar. Publish the site to see and test it.

## Change how a Calendly calendar looks {#calendly}

Select the embed. With a Calendly address, a **Calendly** group appears in the **Inspector**:

- **Hide event details**: leaves out the event’s name, length and description. It shows for a link to one event.
- **Hide Calendly’s cookie banner**: visitors then get no cookie notice from Calendly, so tell them about its cookies yourself.
- **Background color**, **Text color** and **Button and link color**: six hex digits, such as `1a7f64`. Calendly shows your colors only on a paid plan.

Leave a color empty to keep Calendly’s own. Event lengths, availability and reminders are set in your Calendly account.

## Change how a Cal.com calendar looks {#calcom}

Select the embed. With a Cal.com address, a **Cal.com** group appears in the **Inspector**:

- **Theme**: Cal.com’s own, **Match the visitor’s device**, **Light** or **Dark**.
- **Layout**: Cal.com’s own, **Month**, **Week** or **Column**.
- **Hide event details**: leaves out the event’s name, length and description. It shows for a link to one event.

Personal and team pages both work. The address must be on `cal.com`. A booking page on your own domain is shown as ordinary embedded content, without these settings.

## Use Acuity, OpenTable or another booking service {#other}

Paste the service’s HTTPS booking address, or its embed code with one iframe, into **Embed address**. Set **Shape** to **Fixed height** and **Height (px)** to between 600 and 700.

If your site asks for cookie consent, these pages don’t wait for the answer, as Calendly and Cal.com do. Keep **Load only when visitors press Show** on, so nothing loads until the visitor asks for it.

Some services refuse to appear inside other websites. In that case, add a button that opens the booking page. Set its **Link type** to **Web address**.

## Fix a booking calendar that doesn’t show {#problems}

- **You see a Show button**: this is expected. **Load only when visitors press Show** is on, so the booking service learns nothing about visitors who don’t press it. Turn it off to load the calendar with the page.
- **The field shows an error**: the address isn’t a booking page. Copy the scheduling link again, not the address of your account.
- **Nothing shows in the editor**: check the published site.
- **The site asks for consent**: a Calendly or Cal.com calendar waits until the visitor accepts **Analytics**. Other booking pages in a frame don’t wait. See [Privacy and consent](help:site.privacy-and-consent).
- **The calendar is cut off**: use **Fixed height** and a larger number, and check it on a phone.
