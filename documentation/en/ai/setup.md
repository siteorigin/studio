---
id: ai.setup
title: Set up the AI assistant
summary: Choose what runs the assistant, add an OpenAI or Anthropic API key, change or remove a key, or turn AI off.
aliases:
  - connect OpenAI
  - connect Anthropic
  - API key
  - ChatGPT
  - Claude
  - turn off AI
  - disable AI
---

The assistant needs a model to work with. You can run one on your own computer or connect your own account at OpenAI or Anthropic. Nothing is sent to a provider until you set one up and use it.

## Which AI option should I choose? {#choose}

**Set up AI** opens the first time you start Studio. It offers:

- **Studio One, on this computer**: a free model that Studio downloads. It works offline and what you write stays on your computer unless you agree to send a question online. It suits small edits, such as a heading, a paragraph or a button. **Not available** means this computer can't run it, and **Needs more space** that you have to free some first. See [Use Studio One on this computer](help:editing.offline-editor).
- **Use your own API key**: an OpenAI or Anthropic account of your own. These models handle larger jobs, such as a new page or a redesign. The provider bills you for what the assistant uses.
- **Connect to SiteOrigin AI**: marked **Coming soon**. You can't use it yet.

Choose **More options** to use a model server you already run, such as Ollama or LM Studio. See [Connect a local model server](help:ai.local-models).

Choose **Set up later** to skip this. Studio works without AI. To come back, choose **AI assistant** on the Welcome screen. Once a model is set up, that opens **App settings** instead. You can also open **App settings** and choose **AI assistant**. You can set up more than one option and pick a model for each chat.

## Connect an OpenAI or Anthropic API key {#key}

1. In **Set up AI**, choose **Use your own API key**, then OpenAI or Anthropic. Or, in **App settings**, open **AI assistant** and choose **Add key** beside OpenAI or Anthropic under **Providers**.
2. If you have no key, choose **Get an API key from OpenAI**, or the same button for Anthropic. In **App settings** it reads **Get an OpenAI key**. It opens the provider's website, where you sign in and create one. A new provider account usually needs prepaid credit before its key works.
3. Paste the key. OpenAI keys start with `sk-` and Anthropic keys with `sk-ant-`. **Show key** lets you check what you pasted.
4. Choose **Connect**. Studio sends the provider one short test message, which costs a tiny amount, and saves the key if it passes.

A ChatGPT or Claude subscription is not an API key. API use has its own account and billing at the provider. Studio has no sign-in for those subscriptions.

After you connect in **Set up AI**, new chats use that provider, unless Studio One is ready or downloading. In **App settings**, your default model stays as it was if it still works.

If you paste a key for the wrong provider, Studio says so and sends nothing. In **App settings**, choose **Use it for Anthropic** or **Use it for OpenAI** to move it across. In **Set up AI**, choose the other provider and paste the key there.

If the check fails, Studio says why. See [why a key is refused](help:ai.troubleshooting#key). Once you're connected, [choose a model](help:ai.models#compare), see [what you pay for](help:ai.privacy-and-cost#cost) and [make your first change](help:ai.edit-with-ai).

## Replace, test or remove a saved key {#manage-key}

Open **App settings**, choose **AI assistant**, then choose **Edit** beside the provider under **Providers**. Studio shows the last four characters of the saved key.

- **Replace**: enter a new key. The old key stays in use until the new one connects.
- **Test connection**: sends another short message to check that the key works. It reads **Check again** after a problem.
- **Remove**: deletes the key from this computer after you confirm with **Remove key**. This can't be undone. The key still exists at the provider, so delete it there too if you no longer need it.

If you close App settings with a key typed but not connected, Studio asks before discarding it.

## Can I use Gemini, OpenRouter or another AI provider? {#other-providers}

Only OpenAI and Anthropic take an API key directly. For any other service, use **Local model**, which talks to servers that offer an OpenAI-compatible chat API:

1. Open **App settings**, choose **AI assistant**, then **Set up** beside **Local model**.
2. Enter the server's full address, including `/v1` if the service uses it.
3. Press **Enter**, then turn on **Allow a server on another machine**. Your messages, the project content the assistant reads and your saved server key then go to that address, so only allow a service you trust.
4. Under **Advanced server options**, enter the service's key in **API key (optional)** and choose **Save key**.
5. Choose **Test connection**, then choose a model.

Studio refuses to send an OpenAI or Anthropic key to such a server. Not every service works well: the model has to support tool calls or structured JSON replies. See [Connect a local model server](help:ai.local-models) for these settings.

## Where does Studio keep my API key? {#key-storage}

Keys are stored in Studio's own settings on this computer, readable only by your user account. To encrypt them with your computer's own protection, such as the macOS Keychain, open **App settings**, choose **General** and turn on the switch under **Saved keys and passwords**. On a Mac it reads **Encrypt with the macOS Keychain**. Keys are never put in your projects, exports or logs. Someone who opens your project on another computer has to use a key of their own.

Never paste a key into a chat message, a page or the project's notes. If you think a key has leaked, delete it at the provider, create a new one and choose **Replace** in Studio.

If Studio says your saved keys can't be read, chats that need them can't start until the problem is fixed. See [problems with saved keys](help:ai.troubleshooting#saved-key).

## Turn all AI features off {#turn-off}

1. Open **App settings** and choose **AI assistant**.
2. Turn off **AI features**.

This hides every AI control, including the chat, **Edit with AI…** and the **Ask AI** panel on the Welcome screen, and sends nothing to an AI provider. Your keys, chats and settings are kept, so everything returns when you turn it on again.

The switch applies to this computer, for every project. A colleague who opens the same project uses their own setting.
