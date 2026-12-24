---
id: media.maps-and-embeds
title: Add maps, booking calendars and embeds
summary: Show your location, or bring in a calendar, player, form or widget from another service.
aliases:
  - Google Maps
  - OpenStreetMap
  - iframe
  - embed code
  - Calendly
  - Cal.com
  - Spotify
  - Bandcamp
  - OpenTable
  - review widget
---

The **Map** and **Embed** sections described here come with the Foundation theme. For a column or card, use **Compact map** or **Compact embed**, which also have a **Caption**.

## Add a map of your location {#map}

1. Open **Insert** and add a **Map**.
2. In the **Inspector**, open **Content** and choose a provider under **Map from**. It starts on **OpenStreetMap**.
3. Fill in the place. The quickest way is to paste a link to it into **Address**.
4. Fill in **Map title**, such as "Our studio on Harbour Street". Without one, the address is used.

The two providers need different things:

- **OpenStreetMap**: needs a **Latitude** and **Longitude**, the numbers that mark a place on the globe. It can't find a place from an address alone.
- **Google Maps**: finds the place from its address, or from its latitude and longitude. You don't need a Google key.

If you typed only an address with OpenStreetMap chosen, the **Inspector** offers **Use Google Maps**. While the [design is locked](help:together.content-mode#blocked) the button isn't shown and you can't change **Map from**.

Visitors also see the address and a **Get directions** link, which opens the provider's site.

## Paste a map link or coordinates {#map-link}

Paste any of these into **Address**, and Studio fills in what it can:

- a link from Google Maps, OpenStreetMap, Apple Maps or Bing Maps
- a map's embed code
- a pair of numbers, such as `51.4545, -2.5879`

You can paste the pair into **Latitude** or **Longitude** too, and Studio splits it.

A short link, such as one that starts with `maps.app.goo.gl`, doesn't say where the place is. Open it in a browser and copy the full address from the address bar. If a link still isn't accepted, copy it while the map shows the place you want.

To check the result, open Preview and choose **Show map**. Edit never loads the map.

## Add a music player, form or reservation page from another service {#embed}

Use an embed for a booking calendar, a music or podcast player, a reservation form or a newsletter form that another company runs.

1. Open **Insert** and add an **Embed**.
2. On the other service, look for Share or Embed and copy the link or code.
3. In the **Inspector**, open **Content** and paste it into **Embed address**.
4. Fill in **Embed title**, such as "Book a consultation". Screen readers announce it.

The address must use `https://`. Studio takes only the address from ordinary embed code, and shows the content in a frame that can't reach the rest of your page. Under the frame, visitors get a link to open the content on its own site.

For Spotify, paste the link to a track, album, playlist, episode or show. For anything else there, choose Share, then Embed, and paste the code. For video, use a [Video section](help:media.video-and-audio#youtube), and for location a [map](help:media.maps-and-embeds#map).

The editor never loads embedded content. Check it on a published site.

## Set the size of an embed {#size}

An embed is as wide as its column. **Shape** sets its height:

- **Widescreen (16:9)**, **Standard (4:3)** or **Square**: the height follows the width.
- **Fixed height**: uses the number in **Height (px)**, from 100 to 1600. It starts at 480.

If content is cut off or has its own scrollbar, use **Fixed height**. Booking calendars usually need 600 to 700 pixels, and audio players 150 to 380.

For a Calendly or Cal.com calendar, Studio offers **Use a 700px height** under the address, except while the design is locked. Check the result on a [phone width](help:editing.screen-sizes) as well, where calendars often need more height.

You can't change **Shape** or **Height (px)** while the [design is locked](help:together.content-mode#blocked).

A widget, which brings its own script, sets its own height once it loads.

## Embed a Calendly or Cal.com calendar {#booking}

Paste your booking link, such as `calendly.com/your-name/30min` or `cal.com/your-name/30min`, into **Embed address**. The inline embed code from either service works too. Popup buttons and other kinds of code don't: use the link.

A **Calendly** or **Cal.com** group then appears in the **Inspector**. It isn't shown while the [design is locked](help:together.content-mode).

For Calendly:

- **Hide event details**: leaves out the event's name, length and description. It appears when your link goes to one event, not to your list of events.
- **Hide Calendly's cookie banner**: visitors then get no cookie notice from Calendly, so your site has to tell them about its cookies.
- **Background color**, **Text color** and **Button and link color**: six-digit color codes. Calendly shows them only on a paid plan.

For Cal.com:

- **Theme**: Light, Dark or a match for the visitor's device.
- **Layout**: Month, Week or Column.
- **Hide event details**: works as it does for Calendly.

For other ways to take bookings, see [bookings](help:site.booking).

## Add a widget that uses a script {#widget}

Some services, such as review badges and newsletter forms, give code with a `<script>` in it instead of a link. Paste the whole code into **Embed address**. Studio accepts it when:

- every script loads from an `https://` address, with no script written inside the code
- the rest is only text, links, pictures and simple containers
- it is at most 4,096 characters, with no more than 4 scripts and 64 other elements, nested up to 8 deep
- any `style` in it sets only widths and heights
- there is an element for the widget to appear in, usually a `<div>`, as well as the script

If the code is refused, the message says which part is the problem. Ask the service for a link or an iframe version, and paste that instead. For code that must go in the head of the page, see [custom code](help:code.custom-code).

Scripts in a widget run in your page, unlike framed content. Use only services you trust. They run on the published site and never in the editor.

## Load embeds only when visitors ask {#privacy}

A map, video or embed from another company can tell that company about your visitor. Studio holds it back until the visitor asks:

- Maps load when a visitor presses **Show map**. This is always on.
- YouTube and Vimeo players load when a visitor presses Play.
- Embeds load when a visitor presses **Show content**.

Before that, the visitor sees a button that names the content and the site it comes from.

To load an embed as the page opens, turn off **Load only when visitors press Show**. This saves visitors a click but contacts the other company for everyone who opens the page. You can't change this switch while the [design is locked](help:together.content-mode#blocked).

If your site asks visitors for consent, widgets and Calendly or Cal.com calendars also wait until the visitor accepts optional services. Until then they see a note and a button to open the privacy settings. See [privacy and consent](help:site.privacy-and-consent).

## Fix a map or embed that stays blank {#problems}

- The section shows a message in Edit: it has no address yet, or one Studio can't use. Until you fix it, visitors see the section's heading and text with no map or content under them. A **Compact map** or **Compact embed** shows nothing at all.
- There is no map with OpenStreetMap chosen: add the latitude and longitude, or switch to Google Maps.
- It says the place is off the map: a map shows latitudes from -85.05 to 85.05 and longitudes from -180 to 180. The two numbers may be the wrong way around.
- The map shows the wrong place: with Google Maps, write the full address with the town and postal code, or paste a link to the place.
- The frame is empty or says it refused to connect: the other site doesn't allow embedding of that page. Look for its own share or embed link.
- A calendar never appears on the live site: you may not have accepted optional services. Open the privacy settings on the site and accept them.
- It works on the live site but not in the editor: this is expected for embeds.
