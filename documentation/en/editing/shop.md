---
id: editing.shop
title: Add a shop to an existing site
summary: Connect Shopify, show products on a page or use a payment link for a single offer.
aliases:
  - online store
  - ecommerce
  - sell products
  - accept payments
---

You can add a shop later and keep the pages you already have. Choose a starter for the site you need today.
Sample products let you try a layout. For live checkout, open **Site settings** and choose **Shopify store**
to connect your own store. For a single offer you can put a payment link from your provider on a button.

## Add a shop later and take payments by connecting a Shopify store {#connect}

You can add a Shopify shop to an existing project even if you started without a shop design.
On the computer hosting the project, open it for editing and unlock its design if it is locked.

1. Open **Site settings** and choose **Shopify store**.
2. If you don’t have a store, choose **New store**, then **Create a store at Shopify**. Come back when it is ready.
3. Choose **My store** and enter the permanent address ending in `.myshopify.com` in **Store address**.
   Leave the Storefront public access token blank unless your store requires it.
4. Choose **Test connection**, check the result and choose **Connect** to save the store.

A successful connection can still have an empty catalog. Check that the products are available to visitors.
For live ecommerce payments, publish the site with a live store connected. Buyers complete checkout on Shopify.
The demo store and the editor preview take no payments. To manage the store later, see
[Run a Shopify storefront](help:site.shopify).

## Show products on a page {#products}

Open the page, choose **Insert** and search for `shop`. The available sections depend on your installed themes.
For example, Foundation includes **Product grid** and **Product card**. Select the section on the page and choose
the product or collection in the Inspector. If you switch from the demo store to your own, select the products
and collections again.

Until a store is connected, these sections show sample products in the editor, but visitors see none. In the note they show,
choose **Show what visitors see** to check, and **Show sample products** to go back.

After you connect a store, open **Pages**, find **Shopify storefront** and choose **Edit template** for the product
or collection layout. Check the product page for buying controls. If the site and default themes lack compatible
**Product details**, the default product page can show the product without a way to buy it.

## Use a payment link on a button {#payment-link}

To accept a deposit or sell a single item, you can use a payment link without adding a store.
Get the hosted checkout address from a supported provider such as Stripe or PayPal.
See [which providers work](help:editing.shop#payment-providers).

1. Select the button on the page.
2. In the Inspector, choose **Payment link** under **Link type**.
3. Paste the checkout link, the secure address your provider gave you, into **Checkout**. Checkout link addresses start with `https://`.

The optional **Price** is the text visitors see. The payment provider sets the amount charged.

## Which providers work on a button, such as Stripe or Gumroad {#payment-providers}

The button accepts hosted addresses from Stripe, PayPal, Square, Gumroad, Polar, Paddle, Creem, Patreon, Ko-fi and
Buy Me a Coffee. For another provider, choose **Web address** as the **Link type**.

If Studio refuses the address or shows a warning:

- Copy the whole `https://` address from the provider. The address of your account or dashboard doesn’t work.
- A test-mode address takes no real money. Replace it with the live one before publishing.
- A starter’s sample address goes nowhere useful. Replace it with your own.

The **Price** label shows after the button’s words and can be 40 characters long. If you change the amount at the
provider, change the label too.

## Link out to an external Shopify store {#external}

For a shop you already run elsewhere, add a button to the page or edit a menu item. Choose **Web address** as the destination and paste the public address of the store or product. Visitors follow the link to shop there. This only needs the public link. Keep your account details private.

To display products from your store directly on this site, [connect Shopify](help:editing.shop#connect) and [add a shop section](help:editing.shop#products).
