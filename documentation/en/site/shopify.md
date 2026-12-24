---
id: site.shopify
title: Run a Shopify storefront on your site
summary: Manage the store connection, product and collection pages, cart, checkout, markets, price updates and tokens.
aliases:
  - Shopify settings
  - Storefront API token
  - shopping cart
  - product page template
  - Shopify Markets
  - multi-currency
  - SHOPIFY_STOREFRONT_PRIVATE_TOKEN
---

To connect a store for the first time, follow [Add a shop](help:editing.shop#connect). This page covers what happens after that. For the sections that show products, see [Foundation shop sections](help:components.foundation-shop).

## What a connected store adds to your site {#pages}

Studio builds these pages from your store’s catalog. You don’t add them in **Pages**:

- `/products/…`: one page for every product.
- `/collections/…`: one page for every collection.
- `/shop/`: all products, with your collections below them.
- `/search/`: product search.
- `/cart/`: the visitor’s cart.

Search engines are asked not to list `/search/` or `/cart/`.

If you make a page of your own at `/shop/`, `/search/` or `/cart/`, yours is used. Product and collection names, pictures, prices and stock come from Shopify, so edit them there.

To link to one of these pages, choose **Shopify storefront** under **Link type**. Then type `shop`, `search`, `cart`, `products/handle` or `collections/handle`. The handle is the last part of the product’s address in Shopify.

## Change the design of product and collection pages {#templates}

Open **Pages** and find **Shopify storefront**. It has two templates:

- **Product template**: the design of every product’s page.
- **Collection template**: the design of every collection, the shop page and product search.

Choose **Edit template**. The first time, Studio makes the default design your own. A change reaches every page of that kind, so check it with a few different products.

Leave **Product** empty in a template’s **Product details** section. It then shows the product of each page. If you choose a product, every product page shows that one. In a live session only the host can change templates, and only while the design is unlocked.

## How visitors use the shopping cart {#cart}

A site with a store has a Cart button in its shared header, a panel that slides open, and a `/cart/` page. Visitors can change quantities, remove items and enter a discount code. Shopify works out the totals.

**Check out** takes the visitor to Shopify’s own checkout, where they pay. Shipping, taxes, payment methods and order emails are set in Shopify.

Checkout is off in the editor’s preview. A demo store shows a simulated one, and no order is placed. To change the cart’s words, look for **Cart** in [Visitor text](help:site.visitor-text).

If checkout can’t open, check the store’s domain in Shopify. When the store’s primary domain is the same as this website’s, give the store a subdomain of its own, such as `checkout.example.com`.

## Sell in several countries and currencies {#markets}

Set up countries, languages and currencies in Shopify, under **Settings**, **Markets**. When the store offers more than one country or language, your site shows a **Country and language** selector after the footer.

A visitor’s choice changes prices, products and the cart. Shopify sets every price, and your site never converts one. The cart says when an item isn’t sold in the new country or its price changed.

If the selector doesn’t appear, check that the store sells in more than one market. This selector is separate from [your site’s own languages](help:site.languages).

## Keep prices and stock up to date {#refresh}

Open **Site settings**, then **Deployment**. What you see depends on **Site type**:

- **Static site**: **Build Shopify product and collection pages when you publish** makes each page ahead of time, with its title and price for search engines. The visitor’s browser then checks Shopify again. With this off, and for products added since you published, pages load in the browser.
- **Site with server**: **Refresh Shopify prices and stock** sets how often the server asks Shopify again. Choose **On every visit**, every 30 seconds, every minute or every 5 minutes.

Carts always go straight to Shopify. If prices or stock change often, choose **Site with server**. [Static or server](help:publishing.static-or-server) explains what that needs from your host. You don’t need to publish again after a price change in Shopify. On a static site, publish again now and then so search engines see new products.

## Which Shopify token goes where {#tokens}

Both tokens are in Shopify admin, under **Sales channels**, **Headless**, your storefront, **Storefront API**, **Manage**, **Credentials**.

- **Public access token**: 32 letters and digits. Paste it in **Storefront public access token** in Site settings. It is safe to save with the site. Leave it empty unless Shopify asks for it. If you paste a private or Admin token there, Studio clears it.
- **Private access token**: a secret for a site with a server. Never put it in a page, a component or the public token field.

The private token is optional. Without it, the server uses the public token. With it, the server signs in to Shopify as a server for product pages. A static site and a demo store never use it.

## Set SHOPIFY_STOREFRONT_PRIVATE_TOKEN on your host {#private-token}

Set this only for a **Site with server** that sells from your own store.

1. Copy the private access token from Shopify admin.
2. Turn on Developer mode. In **Site settings**, choose **Deployment and API endpoints** and open **Environment variables**. Enter `SHOPIFY_STOREFRONT_PRIVATE_TOKEN` as the **Variable name** and choose **Add variable**. Skip this if you installed the store’s server endpoints.
3. Publish the site once if you haven’t. Then open **Publish**, find **Variables on** and your host, and [set the value](help:publishing.variables#set). The variable isn’t listed until you do step 2.
4. On Netlify or Vercel, publish again.

You can [set it in the host’s dashboard](help:publishing.variables#not-listed) instead, without step 2, then publish again. On Cloudflare, add it as a secret, because a publish from Studio keeps only a Worker’s secrets. On a Node.js server you run, set it where the server starts and restart it.

Setting it on your computer doesn’t set it on the host. To replace a token, change the value on the host. If you remove the variable, the site goes back to the public token.

With this token, your server passes each visitor’s IP address to Shopify, and doesn’t wait for cookie consent. See [what loads without asking](help:site.privacy-and-consent#loads-anyway).

## Install the store’s server endpoints {#endpoints}

This is for custom code. You need Developer mode and **Site with server**. In **Site settings**, **Shopify store**, **Server endpoints** adds three addresses to your site’s code:

- `/api/shopify/products`: a page of products.
- `/api/shopify/product`: one product.
- `/api/shopify/cart`: the visitor’s cart.

**Private access token** there is optional and is saved in the project’s `.env` file on this computer. Once it is saved, use **Replace token** or **Remove token**. Set the store’s address, `SHOPIFY_STORE_DOMAIN`, and the token on your host as well. If an endpoint is missing or names another store, Studio offers to repair it.

The product pages and cart above don’t need these endpoints.

## Try a demo store or publish one as a demo {#demo}

Choose **Demo store** and a **Sample catalog**: Apparel, Candles, Coffee or Pets. It needs no account.

Studio doesn’t publish or export a site on a demo store, or push it to Git, unless you turn on **Allow publishing a demo website**. Every page then says “Demo store”. The switch turns off when you close the project. For real sales, choose **Switch to my store**.

## Switch to another store or disconnect {#switch}

In **Site settings**, **Shopify store**:

- **Switch store**: connect a different one. Layouts and styles stay.
- **Add a token** or **Replace token**: set the public token of the same store.
- **Disconnect**: stop selling from the store. Shop sections show nothing until you connect a store and choose their products and collections again, even if it is the same store. Undo brings the old choices back. This also removes the store’s server endpoints and private token from the project.

If you changed one of those endpoint files, Studio won’t disconnect. Remove the file in **API endpoints** or put it back as it was, then try again. Undo connects the store again, but you have to install the endpoints and enter the private token again.

The live site changes when you next publish. After a switch, look for **Chosen from another store**. It lists each product and collection picked from the old store. Use **Choose again** for each one.

If you installed the server endpoints, switching removes the old store’s private token from this computer. Enter the new one under **Server endpoints**. Nothing changes on your host. If you set `SHOPIFY_STORE_DOMAIN` or `SHOPIFY_STOREFRONT_PRIVATE_TOKEN` there, change them yourself, or the site keeps using the old store’s values.

## Fix a Shopify connection or missing products {#problems}

While you connect a store for the first time, the result is a sentence that says what is wrong. A store with its password page on needs its public access token before it can connect.

For a connected store, choose **Test connection** or **Test again**, then read the result:

- **Store not found**: use the permanent address that ends in `.myshopify.com`, not your own domain.
- **Credentials refused**: copy the public access token again.
- **Connected, with no products**: publish products and collections to the Headless sales channel in Shopify, and check the store’s markets.
- **Can’t reach Shopify**: check your internet connection.
- **Connected, with a problem**: the store may be paused, or Shopify is busy. Check the store, then test again.

If the store’s password page is on, **Check out** opens that page, so buyers need the store password. Turn it off in Shopify before you sell.

If one product is missing from a page, choose it again. A product that isn’t published to the storefront is left out.
