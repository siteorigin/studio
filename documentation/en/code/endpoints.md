---
id: code.endpoints
title: Build an API endpoint
summary: Write server code for a site, store secret keys, send test requests, and call an endpoint from a form, button or component.
aliases:
  - API route
  - "+server.ts"
  - backend
  - serverless function
  - .env
  - API key secret
  - environment variables
  - webhook receiver
---

An endpoint is a file of server code that answers requests at an address under `/api/`. Use one to call a service with a secret key, receive a form or return data to a component. You need [Developer mode](help:code.developer-mode).

## Add a server route to the site {#add}

1. Open **Site settings**, choose **Deployment and API endpoints** in the list, and open **API endpoints**.
2. If the site already has an endpoint, choose **New endpoint**. For the first one, the form is already open.
3. Enter an address, such as `/api/hello`. Studio adds `/api/` if you leave it out.
4. Choose **TypeScript** or **JavaScript**, then **Add endpoint**.
5. Edit the code and choose **Save**. The preview runs the new code at once.

Studio starts the file with a `GET` and a `POST` handler. An endpoint can be as short as this:

```ts
import { json } from '@sveltejs/kit';
import type { RequestHandler } from './$types';

export const GET: RequestHandler = ({ url }) => {
  const name = url.searchParams.get('name') ?? 'world';
  return json({ message: `Hello, ${name}` });
};
```

The file is `src/routes/api/hello/+server.ts`. You can also create and edit it in the [code workspace](help:code.workspace). Export one function for each method you answer: `GET`, `POST`, `PUT`, `PATCH`, `DELETE`, `OPTIONS` or `HEAD`. A function named `fallback` answers the rest.

**Delete** asks first, then deletes the file for good, along with any folders under `src/routes/api/` that it leaves empty. Undo and an ordinary saved version can’t bring it back. To move the file to the Trash (the Recycle Bin on Windows) instead, delete it in the [code workspace](help:code.workspace#manage). The endpoint stops answering in the preview, and leaves the live site the next time you publish.

If Studio stops before you save an endpoint, your edits are offered again when you open it.

In a read-only project you can read endpoints and [send test requests](help:code.endpoints#test), but not change endpoints or variables.

## Use a parameter in an endpoint address {#addresses}

Address parts use lowercase letters, numbers, hyphens, underscores and dots, as in `/api/feed.json`. There can be up to six parts after `/api/`, each up to 60 characters. Give each parameter its own name.

- `[id]` matches any one part: `/api/orders/[id]`.
- `[[lang]]` matches one part or none.
- `[...path]` matches any number of parts. An address can have one.
- `[id=integer]` matches only what your own SvelteKit matcher named `integer` accepts.

In the same kind of file as above, read the value from `params`:

```ts
export const GET: RequestHandler = ({ params }) => json({ order: params.id });
```

Studio refuses an address that another endpoint already answers.

## Store an API key for server code {#variables}

Keep keys out of your code. In **Site settings**, choose **Deployment and API endpoints** and open **Environment variables**. At the end of the list:

1. Enter the **Variable name**, such as `WEATHER_API_KEY`.
2. Enter the **Value (optional)**. You can add the name now and the value later.
3. Choose **Add variable**.

Then import it in the endpoint:

```ts
import { WEATHER_API_KEY } from '$app/env/private';
```

The name decides who can read it. A name that starts with `PUBLIC_` is **Public**: import it from `$app/env/public`, and expect every visitor to receive it. Every other name is **Private**, for server code alone. Never put a secret in a public variable.

Values stay in the project’s `.env` file on this computer. That file is never saved in versions or exports, so set the values again on another computer.

In a **Static site**, `PUBLIC_` values are built into the pages when you export or publish. A site with a server reads its variables on the host, so give your host its own values. See [variables on your host](help:publishing.variables).

## Change, clear or remove a variable {#change-variable}

Studio never shows a saved value again. If you have lost it, get a new one from the service.

- **Change value** or **Set value**: type the new value and choose **Save value**.
- **Clear value**: removes the value from this computer and keeps the name.
- **Remove**: removes the name and the value. Take the import out of your code first. The website can’t be built while an endpoint still imports a name that is gone, even if the preview seems to work. To keep the name without a value, use **Clear value**.

Each change starts the preview again, so your endpoints read it at once. Your host keeps its own values, so change them there too.

## Share a content source’s secret with an endpoint {#source-secret}

If a [content source](help:content.sources) already has a secret, an endpoint can use it without a second copy. Under **Where its value comes from**, choose the **Source secret** instead of **A value typed here**. The choice appears only when a source has a secret of its own.

The value is then kept once, with the variable, which is marked as shared. Changing it changes it for the source too. If you clear or remove the variable, the source can’t sync until it has a value again. Studio says so before it does either. After you remove one, add the variable again with a value, or give the secret its own value in the source’s settings.

A secret can’t be shared:

- With a name that starts with `PUBLIC_`, or a variable that a public one is made from in `.env`.
- When `.env.local`, `.env.development` or `.env.development.local` sets the same name, because that value would win.
- When the project has its own `src/env.js` or `src/env.ts`.

## An environment variable isn’t working {#variable-problems}

- **Not set on this computer**: the project declares the name, but this computer has no value. Choose **Set value**.
- **In .env, not declared**: the value is in the file, but the site doesn’t know the name. Choose **Declare** before you change its value, or remove it.
- **“X is not a declared environment variable”**: the endpoint imports a name that isn’t in the list. Add it or check the spelling.
- **It works in the preview and not on the live site**: the host needs its own value.
- **You edited `.env` by hand**: choose **Restart preview**, at the end of the section.

A name has letters, numbers and underscores, usually in capitals, and doesn’t start with a number. Studio refuses names that the server or computer uses, such as `PORT`, `HOST`, `ORIGIN`, `NODE_ENV` and `PATH`, names that start with `VITE_`, and JavaScript’s reserved words. A project can have 100 variables. A value can hold 8,192 characters on one line, and can’t contain single quotes, double quotes and backticks all at once.

If the project has its own `src/env.js` or `src/env.ts`, declare new variables in that file. Studio doesn’t change or read it, so it can’t tell you when an endpoint imports a name the file lacks. You can still set values in Studio.

## Send a test request {#test}

1. Save the endpoint. A test runs the saved code.
2. Under **Test a request**, choose the **Method**. Methods without a handler are listed separately.
3. In **Address and query**, replace each part in brackets with a real value, and add a query such as `?name=Sam`.
4. Add **Headers**, one per line, such as `Accept: application/json`, and a **Body** if you need one.
5. Choose **Send**, or press Cmd+Enter (Ctrl+Enter on Windows and Linux).

While Studio waits, **Stop** takes the place of **Send**. The result shows the status, time, size, response headers and body. A redirect is shown and not followed.

The preview must be running. A request can take up to 30 seconds, send 1 MB and have 40 headers, 8 KB in all. The first 1 MB of the answer is shown. `GET` and `HEAD` requests have no body. Studio sets a few headers itself, such as `Host`, and tells you to leave those out. Requests run your real code. A test that sends an email or charges a card does so, so use a service’s test keys.

For the output of `console.log` and errors, open [the preview log](help:code.workspace#log).

## Call an endpoint from a page {#call}

**From a form**: when the form sends to an endpoint of your own, choose **Choose one of your site’s endpoints** under the endpoint field. It lists those that answer `POST` and have no parameters in their address. The choice is there only when **Site type** is **Site with server**. See [contact forms](help:editing.contact-form).

**From a button**: select a [Button element](help:design.elements#button). In the **Inspector**, under **When clicked**, set **Does** to **Calls an API endpoint** and pick one that answers `GET` and has no parameters. The button then does that instead of following a link. A button drawn by a code component, such as a Foundation section, doesn’t have this setting.

**From a code component**: use `fetch` with `resolve`, so that the address also works when the site is in a subfolder:

```svelte
<script>
  import { resolve } from '$app/paths';
  let message = $state('');

  async function greet() {
    const response = await fetch(resolve('/api/hello') + '?name=Sam');
    if (response.ok) message = (await response.json()).message;
  }
</script>

<button type="button" onclick={greet}>Say hello</button>
<p>{message}</p>
```

Anyone can call a published endpoint, whether or not a page uses it. Check what it receives, limit what it returns and never trust a value because your own form sent it.

## Publish a site that has endpoints {#publish}

Endpoints need a host that runs server code. **Publish to web** sets that up on hosts that support it. A static website export can’t run them. See [static site or site with a server](help:publishing.static-or-server).

An endpoint whose answer is the same for everyone can be built ahead of time and work on any host. Add this line, and it is updated only when you publish:

```ts
export const prerender = true;
```

That works only for `GET`, and only when the answer doesn’t depend on the query, cookies or headers.
