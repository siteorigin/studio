---
id: ai.models
title: Choose an AI model
summary: Change the model for one chat or for new chats, compare the OpenAI and Anthropic models, and use other model IDs.
aliases:
  - GPT
  - GPT-6.2 Sol
  - GPT-6.2 Astra
  - GPT-6 Luna
  - Claude Sonnet
  - Claude Opus
  - Claude Haiku
  - best model
  - reasoning effort
---

Every chat has its own model, and new chats start with your default. The model decides how well a request is handled, how long it takes and what it costs.

## Switch the model for one chat {#chat-model}

You can switch to a different AI model at any time.

1. Choose the model's name under the message box.
2. Pick another model.

The change applies to this chat only, from your next message. While a request is running, **Next:** before a model's name marks the one your next message goes to. The chat remembers it. You can switch in the middle of a conversation, but not while a message is being sent.

The menu groups models by provider and marks your default with **Default**. Providers that still need a key or a download are under **Needs setup**, with a button for the next step.

The new model gets the earlier messages in the chat too, and a model from another provider means that company gets them. If you don't want that, choose **Start fresh** when Studio offers it. That moves your unsent message into a new conversation.

## Set the model new chats start with {#default-model}

Pick the model in a chat, then open the model menu again and choose **Make**, the model's name and **the default**. The command is there only when the chat's model isn't the default already. You can also open **App settings**, choose **AI assistant** and pick a **Default model** under **New chats**.

For Studio One, open **App settings**, choose **AI assistant**, then choose **Use for new chats** beside the size you want, under **Studio One, on this computer**. The same list is under **Downloads**.

Existing chats keep the model they have.

If the default can't be used, **App settings** says why under the menu. The provider's key may be missing or refused, its account may need credit, or your local server may not be answering. New chats can't send until you fix it or choose another default.

## Which OpenAI or Anthropic model should I pick? {#compare}

Start with a model marked for everyday work and move up only if it struggles.

OpenAI:

- **GPT-6.2 Sol**: recommended for everyday writing and edits. Context window of 400,000 tokens.
- **GPT-6.2 Astra**: for complex edits with several requirements. 400,000 tokens.
- **GPT-6 Luna**: for small edits you can review at a glance. 272,000 tokens.

Anthropic:

- **Claude Sonnet 5.5**: recommended for everyday writing and edits. 200,000 tokens.
- **Claude Opus 5.5**: for complex edits. 200,000 tokens.
- **Claude Haiku 5.5**: for short rewrites. 200,000 tokens.

The context window is how much of the chat and your project the model can take in at once. All six can see [screenshots](help:ai.context-and-attachments#screenshots). Larger models usually cost more for each request. Prices are on the provider's website, and Studio doesn't show them. See [what you pay for and how to spend less](help:ai.privacy-and-cost#cost).

## Can the assistant pick the model automatically? {#automatic}

Not yet. Automatic routing between models depends on SiteOrigin AI, which is marked **Coming soon**. For now, each chat uses the model you choose, and Studio never moves a request to a different one by itself.

**Automatic** under a local model server means something else: the first model that server lists.

## Is there an effort or thinking setting? {#effort}

There is no effort setting for OpenAI or Anthropic models. For a harder job, choose a more capable model.

Studio One has two options under **Model options** below the message box: [**Thinking**](help:editing.offline-editor#thinking), which lets it reason before it replies, and [**Design advice**](help:editing.offline-editor#advice), which can put questions to OpenAI with your approval.

## Use a model that isn't in the list {#model-id}

With [Developer mode](help:code.developer-mode) on, you can enter an OpenAI or Anthropic model by its ID:

1. Open **App settings**, choose **AI assistant**, then **Edit** beside the provider.
2. Enter the provider's exact ID in **Model ID** and press **Enter**.
3. Choose **Test connection**.

Studio assumes a context window of 128,000 tokens for it and treats it as text only, so you can't send it screenshots. If Studio says it can't find the model, check the spelling and that your account has access.
