---
id: ai.troubleshooting
title: Fix AI assistant problems
summary: What each AI error means and what to do, from refused keys and missing credit to edits that fail or do the wrong thing.
aliases:
  - AI not working
  - AI error
  - invalid API key
  - insufficient quota
  - rate limit
  - assistant stuck
  - chat won't send
---

When a request fails, the result card says why and offers the next step. **Resend now** sends the same request again after you fix the cause. **Edit and try again** puts it back in the message box.

## The API key was rejected {#key}

- **didn’t accept this key**: it's mistyped, incomplete, deleted or from another provider. Copy it again, or choose **Get a new key**.
- **This key isn’t allowed to send messages**: the key works but is restricted. In the provider's console, which Studio has a button for, give it permission to use models, or create a key without restrictions.
- **This key can’t use** the model: your account has no access to it. Choose another model.
- **couldn’t find the model**: check the **Model ID** if you typed one.

To enter a new key, choose **Update API key** on the result card, or [replace the saved key](help:ai.setup#manage-key).

If the provider can't be reached or is busy when you add a key in **App settings**, **Save anyway** keeps the key without checking it. Choose **Test connection** later. The button isn't there when you replace a saved key, or in **Set up AI**.

## Your provider account needs credit {#credit}

"Your account needs credit" means the provider refused the request because the account is out of credit or has reached a spending limit. The key itself is fine.

1. Choose **Open billing** to go to the provider's billing page.
2. Add credit, or raise the limit. A new account usually needs prepaid credit before its first request.
3. Return to Studio and choose **Resend now**.

New credit can take a few minutes to count. A ChatGPT or Claude subscription doesn't include API credit.

## The provider is busy, limiting requests or unreachable {#busy}

- **The provider is rate limiting requests**: you've sent too much in a short time for your account's level. Wait a minute.
- **The provider is temporarily unavailable**: the problem is at the provider. Wait, or switch to a model from another one.
- **Could not reach the provider**: check your internet connection, VPN and firewall.

Studio tries again by itself up to three times before it gives up, so a short interruption often clears without you doing anything. If it keeps happening, check the provider's status page. While you're offline, Studio One and a server on this computer still work.

## The message or chat is too long for the model {#too-long}

If Studio says a request is too long for the model's context, the chat, the files and the page together don't fit.

1. Choose **New** and send the request in a fresh chat.
2. If that also fails, send long copy a few sections at a time, attach fewer files, or select one section instead of the whole site.
3. Use a model with a larger context window. For a local server, [load the model with a larger context](help:ai.local-models#results).

If a reply was cut off before it finished, ask for a smaller piece of the work.

## The request stopped before it was done {#stopped-early}

A request to a provider can work for up to 10 minutes, and one to a local model for up to 30. There is also a limit on how many steps it can take. At a limit, Studio checks the finished changes and keeps them if they pass.

Read **Not finished** on the card, then choose **Continue**. If it stops again, split the job: one page or section to a request.

If the model declined the request, reword it or try another model. If Studio closed while a request was running, open the chat, check what changed in **History**, and send it again.

## The AI changed the wrong thing or nothing at all {#wrong-result}

1. Choose **Undo all** on the result card.
2. Select the exact element, or check the target beside **Edit**.
3. Ask again for one change, with exact wording in quotes.

If nothing changed, check that the message box is on **Edit**, not **Ask**. Then look at the reply for a reason:

- the item is locked, or the site is in Content mode
- the change needs a wider target than you allowed
- the change needs code and Developer mode is off
- the change was undone because it caused an error

A small model may also fail at a request that a larger one handles. [Switch the chat's model](help:ai.models#chat-model) and try again.

## I can't send a message or the AI chat is missing {#cannot-send}

- **The whole panel is missing**: turn on **AI features** in **App settings**, under **AI assistant**.
- **Connect to send…** instead of **Send**: this chat has no working model. Choose **Connect a provider** or **Choose another model**. Your draft is kept.
- **Queued, next**, or a place in line: your message was sent and starts by itself when an earlier request in another chat ends. Choose **Cancel** to take it back.
- **A question is waiting**: [answer it](help:ai.questions-and-approvals#answer) first.
- **The screenshot is still being added**: wait until it shows under the message.
- **Ask only**: the project is read-only here because another copy of Studio has it open. You can ask questions but not make changes.
- **AI requests unavailable**: the project is read-only for another reason, such as a missing theme. Fix what the editor asks for. Until then you can only read earlier conversations.
- **Local model unavailable**: this chat uses a Studio One size that isn't ready. The message says why, and usually has a button such as **Download**, **Start**, **Resume** or **Reload** with the size's name. It opens that size in **App settings**, where you choose the same action. If the size is downloaded but not in use, choose **Use for new chats** there. You can also pick another model for the chat.
- **Studio One is loading or stopped**: see [repair a downloaded model](help:editing.offline-editor#manage).

## Studio can't read or save my API keys {#saved-key}

**couldn’t be saved** means Studio couldn't write to its settings folder. Free some disk space, check that your user account can write there, and close anything that may be locking the file, such as a backup tool. Then choose **Connect** again.

**Your saved keys can’t be read** means Studio can't open or unlock the file that holds them. Quit Studio, open it again and allow access if your computer asks. On Linux, unlock your desktop's keyring first. The message in **App settings** says more, for example that encryption was turned off while the keys were still encrypted.

Other parts of Studio, including models on this computer, keep working.
