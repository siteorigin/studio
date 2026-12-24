---
id: seo.structured-data
title: Tell search engines what a page is about
summary: Add structured data for services, products, events, people and articles, and see what Studio writes by itself.
aliases:
  - schema markup
  - schema.org
  - JSON-LD
  - rich results
  - rich snippets
  - local business schema
  - event schema
---

Structured data is a hidden description of a page in a fixed form that search engines read. It can say that a page is an event with a date, or a product with a price. It can earn a richer result, but no search engine promises one.

## Choose the type of a page {#page-type}

Open **SEO**, choose the page and go to **Structured data**. Under **Page type**, choose what the page is about:

- **Web page**, **About page** or **Contact page**: nothing more to fill in.
- **Service**: needs a service type, such as "Boiler repair". You can add the area served.
- **Product**: needs a price with its currency. You can add **Availability**, from **In stock** to **Discontinued**, and **Where to buy it** when that is another page.
- **Event**: needs a start date and a venue or address. You can add an end, times and tickets.

A page should have one clear subject. Don't choose **Product** for a page that lists many products. Make them [a collection](help:editing.collections#create) instead, so each has a page.

An event with no time is treated as lasting all day. Once you enter a start or end time, **Time zone** appears. It is **The venue’s local time** unless you choose another.

Until the needed details are there, the panel says **Not included yet** and what is missing. Changing the type removes the details of the old one. **Undo** brings them back.

## A structured data field says Not saved {#not-accepted}

Studio checks each detail as you type. If one can't be used, the field says why and keeps the last one that could:

- **Price**: a number alone, such as `129`, `129.50`, or `0` when it is free. Leave out the currency sign, spaces and commas. A product needs a **Currency** too, or the whole product is left out. For an event, only the price is.
- **Starts** and **Ends**: choose the date before the time. An end before the start is saved, but the field says **It ends before it starts**, and the whole event is left out until you correct it.
- **Where to buy it**: a full web address, starting `https://`, up to 300 characters.
- **Address**: up to 300 characters on one line: street, town and postal code.
- **Service type**, **Area served** and **Venue**: up to 160 characters each.

If the panel says a detail is left out until it is corrected, the rest of the page's structured data is still written.

## Set the type for every entry in a collection {#entry-type}

Open the collection's settings and find **Search engines**. Under **Each entry’s page is about**, choose a type: article, blog post, product, service, event, person, course, local business, creative work or project, or web page. Blog posts start as blog posts, other written entries as articles, and entries made of fields as web pages.

Then connect the facts to your fields under **Facts read from fields**. For example, an event's start can come from your Date field. A fact left at **Not stated** is not written. See [the facts each type needs](help:seo.structured-data#entry-facts).

- **Prices are in**: a three-letter currency code such as USD, EUR or ZAR. Products need it.
- **The entries are the site publisher’s own**: turn it on if you sell the products, provide the services or courses, or organize the events. Leave it off when they belong to other people.

To make one entry different, open it in **SEO** and change **Search engines read it as**. Its facts then come from fields you choose for that type. Go back to the collection's settings, where a block such as **Event facts, read from fields** now appears for it.

## The facts each type of entry needs {#entry-facts}

- **Product**: needs a price, and the currency under **Prices are in**. Can also have availability and an offer address, the page where it is sold.
- **Service**: needs a service type. Can also have an area served.
- **Event**: needs a start, and a venue or an address. Can also have an end, a price, availability and an offer address.
- **Local business**: needs an address. Can also have a telephone.
- **Person**: can have a job title. Nothing is required.
- **Course**: can have a course code, price, availability and an offer address. Nothing is required, but a price needs the currency.
- **Article**, **Blog post**, **Creative work / Project** and **Web page**: take no facts from fields.

Every type except a web page also needs the entry to have a title. An entry that lacks something it needs is described as a plain web page and listed in Project health.

**No field can state it** means the collection has no field of the right kind. A price needs a Number or Text field, dates a Date or Text field, availability a Choice or Text field, and an offer address a Link or Text field. The others need a Text field. Add [a field](help:content.fields), then connect it.

An offer address must lead to a published page or a full web address. A payment link in test mode is refused.

## What Studio describes by itself {#automatic}

You don't have to set anything for these. Studio writes them from your content when the site is published:

- Who publishes the site: the business or person, logo, profiles, address, phone, email, opening hours and other facts from [site details](help:site.details).
- The website and each page, with its place in the site's structure.
- The questions and answers of a FAQ section, and the email addresses, phone numbers and addresses in a contact section.
- The headline, dates, picture and author of a post, and the profile on an author's page.
- The search page, when the site has one that visitors can link to.

Notes, tasks and the project brief are never included. Drafts, pages hidden from search and sites with no public URL get no structured data.

For a local business, choose **Local business** in site details and add an address or service area, and a phone number or opening hours.

## Check the structured data of a page {#check}

Open the page in **SEO** and choose the **Structured data** preview tab. **What it tells search engines** lists the facts in plain words. The same tab shows whether the page appears in the sitemap, the files for AI agents and the site's own search.

To test the exact code, open **Exact JSON-LD**, copy it and paste it into the Schema Markup Validator at `validator.schema.org`. After publishing, you can also test the live address with Google's Rich Results Test.

If a page's data is missing, check that:

- the site has a [public URL](help:seo.overview#public-url)
- the page is published and not hidden from search
- the panel doesn't say **Not included yet**
