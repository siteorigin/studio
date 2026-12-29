---
id: components.foundation-shop
title: Foundation shop sections and blocks
summary: Foundation's sections for a Shopify store, with product grids, cards, search and details, and the blocks for building a product page.
aliases:
  - product grid
  - product page layout
  - shopify sections
  - add to cart button
  - product filters
  - variant picker
---

These sections show products from a Shopify store. Connect the store first: see [set up a shop](help:editing.shop) and [Shopify settings](help:site.shopify).

Wording such as "Nothing found message" or a button's label can be left empty to use the site's own.

## Product grid options {#product-grid}

Products as cards.

- **Products from**: **A collection** or **Products I choose**, up to 48. With no collection chosen, it shows the one in the page's address.
- **Products at a time**: 12 to start with, up to 48. Visitors can show more.
- **Order**: **Featured**, **Best selling**, **Newest first**, by price or by title. It applies to a collection.
- **Layout**: **Three columns**, **Two columns**, **Four columns** or **List with pictures**.
- **Image shape**, and **Image fit**: **Fill the frame** crops a picture, and **Fit inside** shows all of it.
- **Show vendor** and **Show sold-out and sale badges**.
- **Quick add button**: adds a product to the cart from its card. A product with options opens its page instead.

In **Products I choose**, a row says if the same product is also in another position, if it is sold out, or if the store isn't showing it. A product from another store has to be chosen again.

Its **Filters** slot takes the **Collection filters** block. **Filter position** puts it **Beside the products** or **Above the products**.

## Let shoppers sort and filter a collection {#filters}

Put the **Collection filters** block in the **Filters** slot of a **Product grid** that shows a collection. **Show sorting** and **Show filters** turn each half on or off. **Layout** is **Stack groups** or **Side by side**. The filters and their counts come from Shopify.

## Product card for one product {#product-card}

One product with its picture, price and availability, linked to its page. With no product chosen, it shows the one in the page's address.

- **Layout**: **Card**, or **Featured** or **Featured, picture last** to lead a page with it.
- **Card position**: **Start**, **Centre** or **End**, for **Card**.
- **Coloured surround**: a colored panel around the product. The featured layouts start with it on.

It has the same image, vendor, badge and quick add settings as the grid.

## Collection grid {#collection-grid}

Collections as cards linked to their pages. Choose up to 48, or choose none to show the store's own list, 6 to start with, which **Number of collections** changes.

- **Layout**: **Three columns**, **Two columns**, **Four columns** or **Directory**.
- **Collection descriptions**: the text from Shopify. **Directory** starts with it on.
- **Show pictures**, **Image shape** and **Image fit**: how the pictures show.

## Product search {#product-search}

A search box for the store's products. **Shows** has two choices:

- **Results as cards** finds products. **Most results** is 12 to start with and goes up to 48. **Show vendor**, **Show sold-out and sale badges** and **Quick add button** work as in the grid.
- **Suggestions as you type** lists up to six products and six collections as plain links. Those settings don't change it.

**Show label above field** shows the search box's label. **Show search button** and **Search button label** control the button beside it.

It doesn't find the pages of your site. For those, use **Site search**.

## Product details section {#product-details}

One product's gallery, options, price, quantity, **Add to cart** and description. They follow the options a shopper picks.

- **Arrangement**: **Built in**, **Your own gallery** or **Your own blocks**.
- **Layout**: **Side by side**, **Stacked** or **Details first**. With the gallery at the side, [drag the divider](help:components.foundation#widths) to share the width.
- **Options as**: **Buttons**, **Dropdowns** or **Swatches**.
- **Description**: **After the controls** or **Below the title**.
- **Thumbnails**: **Below** or **Beside** the main picture. **Image shape** and **Image fit** work as in the grid.
- **Show the regular price on sale**, **Show vendor**, **Show thumbnails**, **Show quantity** and **Show description**.

With no product chosen, it shows the one in the page's address.

## Rearrange a product page with your own blocks {#product-blocks}

Set **Arrangement** on **Product details** to **Your own blocks**, then fill its **Gallery column** and **Details column** slots. **Your own gallery** replaces the gallery only.

These blocks work only inside **Product details**, and follow the options chosen there:

- **Product gallery**: the pictures, with **Thumbnails** set to **Below** or **Beside**. Turn off **Show thumbnails** for the main picture alone. It has **Image shape** and **Image fit** too.
- **Variant selector**: the options as **Buttons**, **Dropdowns** or **Swatches**. **Layout** is **Wrap choices** or **One per line**. It says which choices are sold out.
- **Product price**: the price, in a **Size** of **Body**, **Lead** or **Heading**, with the regular price struck through during a sale while **Show the regular price on sale** is on.
- **Add to cart**: the button, with a quantity box you can turn off. **Layout** is **In a row** or **Button below**.

You can put other elements between them, such as a delivery note. With **Built in** or **Your own gallery**, **Details column** still takes extra content, shown right after the built-in controls.
