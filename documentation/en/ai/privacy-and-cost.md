---
id: ai.privacy-and-cost
title: AI privacy and costs
summary: What the assistant sends and to whom, what stays on your computer, what you pay for and how to spend less.
aliases:
  - is my data safe
  - what does AI cost
  - token usage
  - AI bill
  - GDPR
  - train on my data
  - spending limit
---

Your chat's model decides where your requests go and who you pay. The model's name is always shown under the message box.

## What does the assistant send, and to whom? {#what-is-sent}

Each request sends your message, the earlier messages in that chat, your working notes and **Project summary**, and the parts of the project the assistant reads to do the job.

- **OpenAI or Anthropic model**: they go to that company over the internet.
- **Local model server on this computer**: they stay on your computer.
- **Server on another machine**: they go to that server.
- **Studio One**: everything stays on your computer, unless you approve a [design advice question](help:editing.offline-editor#advice).

With any of these, asking how to use Studio can bring up an offer to send your message to SiteOrigin Help online. Studio shows the whole message first. Choose **Keep local** to send nothing. See [ask how to use Studio](help:editing.offline-editor#help).

Studio sends nothing in the background to a chat model. The one exception you can turn on is [alt text for new images](help:ai.privacy-and-cost#alt-text). For what a provider keeps, and whether it uses your data for training, read its own API terms and your account's settings there.

If you handle other people's personal details, don't paste them into a chat that goes to a provider unless you're allowed to share them.

## What happens to files, pictures and screenshots {#files}

- **Text files you attach**: sent with their names and full contents.
- **Pictures you attach**: the files aren't sent with the message. The assistant gets their name, alt text and private note.
- **Screenshots, recording frames and comment pin crops**: sent as pictures.
- **Library pictures the assistant asks to have described**: a small copy is sent, without location or camera details, with the page's title and language. It goes only where the chat goes: to GPT-6 Luna for an OpenAI chat, Claude Haiku 5.5 for an Anthropic chat, or your local chat's own model.
- **Write with AI for alt text**: a small copy of the picture goes to the model that describes it. For a picture on a page, the page's title and nearby words go too.
- **Web pages you name**: Studio visits them from your computer, so those sites see your connection as they would any visitor's. What the assistant reads there goes to your chat's model, with a small picture of the page if it studies the design and the model can see images.
- **Dictation**: your voice never leaves the computer. The text you send does.

To see this in the editor, choose **Attach files**, then **What happens to files and images…**.

## Automatic alt text for new images {#alt-text}

**Write alt text for new images** is off until you turn it on. It's in **App settings**, under **AI assistant** and **Alt text with AI**, when a model that can describe pictures is available.

While it's on, a small copy of each image that you add, or that the assistant adds from the web, goes to the model named beside the switch if the image has no alt text yet, and Studio saves a suggestion for you to check. With a provider's model, each picture is a small charge. If the model would change, Studio pauses until you turn the switch off and on again, so pictures never start going somewhere new without your say.

## What do I pay for? {#cost}

Studio doesn't charge for the assistant.

- **Studio One**, **a server you run** and **dictation**: free to use.
- **OpenAI and Anthropic**: the provider charges your account for each request, by the number of tokens in and out. Tokens are pieces of words. Prices differ between models.

One request can call the model several times as it reads, edits and checks. To see how many tokens a request used, turn on [Developer mode](help:code.developer-mode). The count then shows under each reply. Point to it to see **Tokens by step**. Tokens marked "from cache" are usually billed at a lower rate. Studio shows tokens, not money. Your provider's usage page has the actual charges.

These also use your account: **Try variations** (one request each), **Compare all directions**, **Write with AI** for alt text, **Ask AI** on the Welcome screen, **Fix with AI**, and testing a key.

## Set a spending limit and spend less {#spend-less}

Studio has no spending limit of its own. Set one in your OpenAI or Anthropic account, where it covers every app that uses the key. A separate key for Studio makes its usage easier to follow.

To use fewer tokens:

- Start a new chat for each job. Long chats send their history again every time.
- Turn on [**Compact automatically at**](help:ai.chat#context-meter).
- Select the element or page instead of **Whole site**.
- Use the everyday model and switch up only for hard jobs.
- Attach only the files a request needs.
- Fix small things by hand. Editing on the canvas is free.

As a safeguard, Studio stops a request to a provider after 10 minutes of work, 50 model calls or 100 tool calls, which are the steps it takes to read or change your project. It keeps the finished changes that pass its checks.

## Who can see my AI conversations? {#who-can-see}

Conversations are kept in the project's folder on your computer. Anyone who gets a copy of the whole folder can read them. Your website never includes them, nor working notes or comment pins.

An editable project that you export leaves the chats out. It includes your notes only if you ask for that when you export: see [hand a project to someone](help:editing.publishing#handoff).

In a live session, guests can use the assistant only if you allow it. Their requests then run on your computer and use your provider account. See [Share and edit together](help:editing.sharing#live).

To remove conversations, open the conversation menu, choose **More actions**, then **Clear history…**. Every design that isn't on the canvas goes too, and so do the page crops on your comment pins. The pins stay. See [what is lost when you delete a chat](help:ai.chat#delete).
