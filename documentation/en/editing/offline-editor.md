---
id: editing.offline-editor
title: Use Studio One on this computer
summary: Choose an AI model, limit what it can edit, ask SiteOrigin Help and use Studio One offline.
aliases:
  - work offline
  - on-device assistant
  - Qwen3.5
  - Qwen3.5 2B
  - Qwen3.5 4B
  - Qwen3.5 0.8B
  - Studio One
  - Studio One Small
  - Studio One Standard
  - Studio One Large
  - offline editor
  - local AI
  - without Wi-Fi
---

**Studio One** is SiteOrigin's own AI for editing your projects. It runs on your computer, so it works without a connection and what you write stays there. It's free, with no account or key. It comes in three sizes, Small, Standard and Large, each fine-tuned from a Qwen3.5 model for editing websites. Try it on a heading, a paragraph or a button.

You can also [connect your own AI agent](help:editing.ai-agents) to inspect the site and ask Studio One for help with individual tasks.

Studio One edits projects. Finding designs on Welcome's **Ask AI** column uses your own API key.

## Download a local model and start a new chat {#download}

1. The first time you open Studio, **Set up AI** offers **Download local AI**. Choose it. To come back to it later, choose **AI assistant** at the bottom of the Welcome screen, or open **App settings** and choose **AI assistant**.
2. Studio recommends a size based on your computer’s memory and the free space for the download. **Standard** suits everyday edits, **Small** older or smaller computers, and **Large** a computer with memory to spare. Choose **Choose a different size** to pick another. If memory is low, close other apps and check again.
3. Choose **Download**. The download keeps going while you use Studio, and the **AI assistant** row on Welcome shows how far it has got. You can **Pause** and **Resume** it. If you quit Studio, it pauses and carries on from where it stopped when you resume it. Studio checks every file against the size and checksum it expects before using it.
4. In a project, the conversation panel shows the amount downloaded, percentage and estimated download time. When the selected model will start automatically, Studio uses the download speed and file checks to estimate how long until you can chat. At 100%, Studio still needs to check the files and start the model. Wait for the ready message before sending your draft. In the editor, start a [new chat](help:history.versions#new-chat) and check that **Studio One** is selected. An existing chat can still use a different model.

Choose **Use for new chats** to switch to another downloaded size. **Studio One Small** uses Qwen3.5 0.8B, **Studio One Standard** uses Qwen3.5 2B and **Studio One Large** uses Qwen3.5 4B.

The model files come from a public download server with no account or key. Because Studio checks each file itself, a file that was changed or damaged on the way is never used.

After you restart Studio, the model loads on your first request. Studio frees memory after a few minutes without a request, or sooner if memory is low. Choose **Free memory** to do this yourself. Your chosen model stays downloaded and loads again when you next use it.

You can use a downloaded model offline. Downloading a new theme, publishing to a host and using online services still need a connection.

## Choose who receives a message and what can change {#scope}

Check the model menu below the message box before sending. Choosing the loaded model marked **On this computer only** applies to this chat. If the model unloads, the chat pauses. A separate model server may be on another computer. **Automatic** can use a hosted model for larger jobs or a retry. Set provider keys and defaults in **AI settings**. Keep keys out of chat.

Open **Chat guide** above the conversation or type `/guide`. **Ask** leaves the project unchanged. To make changes, switch to **Edit** and check the target beside it. Choose a selection, the page or **Whole site** where available. The selection stays tied to what you sent. Shared headers and footers change on every page that uses them.

New pages and site styles need **Whole site**. Declining an offer to widen the scope keeps the original limit. Mentioning another page or chat with `@` gives context and leaves the limit in place.

## Ask how to use Studio {#help}

Open **Studio Help** from the **Help** menu to search the manual on this computer, even without a connection.

If you ask in chat how to use a feature, the assistant can hand your question to SiteOrigin Help. When online Help is available, Studio shows the message for you to review before sending it. The whole message goes to Help, including any details you typed or pasted. Studio leaves out attachments, earlier messages and project files.

Choose **Keep local** to use the installed manual instead. If online Help is unavailable or busy, you can still open the manual and follow any suggested links.

## Choose a memory target and model precision {#memory}

In **Settings**, open **Advanced model options** under **Studio One, on this computer**. It also says which base model, precision and engine each size uses. Leave the settings on automatic to start with Studio’s recommendation.

- **Memory target** guides the recommendation and automatic working memory. Choose a target in GB to leave room for other apps. The estimate covers the model and its helper. Your project and Studio need additional memory. Actual use can be higher.
- **Model precision** sets how much space the model weights take. Try 6-bit first. Fewer bits usually save memory and disk space but can reduce accuracy. The options depend on your computer and model size. Changing this menu previews a download. Choose **Download**, then **Use for new chats** to switch. You can keep the previous version.
- **Context window** sets how much the model can read and write in one step, including instructions, chat history, tool results and the reply. On Apple silicon Macs and x64 Windows PCs, **Automatic** chooses 24K, 64K or 128K tokens based on available memory and your target. Choose up to 256K for a long document. A large limit leaves room for more material without filling that space on every edit. The Linux download has a fixed 24K window.
- **Working memory** controls how much of a request Studio processes at once. **Compact** uses smaller chunks and frees idle memory sooner. **Balanced** works well for most projects. **Fast** uses larger chunks and may speed up long requests when memory is available. A manual choice takes priority over your target. Changing the working buffers restarts a loaded model without downloading it again.

## Reuse a document in the same chat {#context}

On an Apple silicon Mac or x64 Windows PC, choose **Update** if it appears beside your downloaded model. Studio checks and reuses matching files. Keep **Thinking** off, paste the document once in **Ask**, then ask follow-up questions in the same chat. **Reading your request** shows how much of the input the model has processed. The model may still need time to answer.

The first read can take minutes. Very long requests can reach the 30-minute time limit, especially on a CPU or a graphics card with limited memory. If that happens, try a smaller model, paste the relevant passages or select the section you want to edit.

Studio keeps one active cache in memory. It can skip the parts at the start of a request that match what it has already read. Changing an early instruction or working in a different chat can mean reading everything again. Studio frees the cache after at most three minutes of inactivity, sooner when memory is low. Changing the window size or choosing **Free memory** also clears the cache. Your saved chat stays intact.

The number beside each window size estimates how much memory to allow for the cache, in addition to the model and working memory. For Studio One Large on a Mac or a Windows GPU, allow about 2.2 GB at 128K and 2.3 GB at 256K. On a Windows CPU, allow up to 3.2 GB at either limit. Studio shows the CPU estimate until it knows which device will run the model.

Short edits use less memory. Studio can compress the cache more for very long requests or to fit the graphics card, independently of the model precision you downloaded. This can affect accuracy. Use **Automatic** for everyday edits and check answers against the source.

Studio keeps your chosen model when the recommendation changes. Use **Free memory** if another app needs the space.

## Turn off local thinking for faster replies {#thinking}

**Thinking** is off by default. To give a downloaded model extra time to work out what to do, open **Model options** under your message and turn on **Thinking** before sending your request. Studio remembers your choice for all three model sizes.

If you use **Automatic**, the switch is called **Local thinking**. It applies only when Studio chooses a downloaded editor model. Automatic can still choose an online model. To keep an edit on this computer, choose the downloaded model directly and leave **Design advice** off.

## Select the right text and retry a missed edit {#retry}

Select the text on the canvas and ask for one change at a time. Give the exact replacement in quotes. For a change to a whole section, name its page and heading. If Studio asks you to confirm a removal or a move, check the item and position before you agree.

Check the page and the list of changes after each request. If the assistant changed the wrong thing, choose **Undo all** on the result card and check that the original is back. If nothing changed, you can go straight to selecting the intended text. Then ask again, naming the exact item. See [how to undo a change](help:history.versions#undo).

## Keep edits offline or review OpenAI design advice {#advice}

Under your message, open **Model options** and leave **Design advice** set to **Off** to keep a local edit on this computer. The local editor can run without an OpenAI key. In **Ask** mode it answers questions without requesting design advice.

For a complex design, you can let the editor ask GPT-6.3 Astra for advice if you have a connection and a saved OpenAI key. **Low** allows one question for the edit. **High** allows up to three. The editor may need fewer or none.

Review each proposed question and any project files before approving it. The files can include their full contents. Decline if you want to keep them private. OpenAI charges the account for your saved key. The local editor still makes the changes.

## Repair or remove a downloaded model {#manage}

If Studio One can't start, close other apps to free memory and choose **Try again**, or **Try a smaller size**. Trying again uses the files you already downloaded. In Settings, choose **Reload** when available. If Studio asks you to check the download, reconnect and choose **Repair**. Choose **Update** if Studio needs a newer version.

To free space, use the trash button beside the model and confirm **Remove model**. Studio keeps your projects and chat history. Choose another model or download that model again to continue a chat that used it.
