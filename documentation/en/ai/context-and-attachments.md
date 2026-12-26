---
id: ai.context-and-attachments
title: Give the assistant context
summary: Mention pages and pictures, attach text files and images, capture the canvas, pin comments and keep working notes.
aliases:
  - "@ mention"
  - upload a file to chat
  - attach image
  - screenshot
  - screen recording
  - comment pin
  - custom instructions
  - system prompt
---

The assistant can read your project, but it doesn't know which part you have in mind or what is in files outside it. These tools show it.

## Mention a page, section or picture with @ {#mentions}

Type `@` in the message box and part of a name. You can mention:

- pages, and sections of the current page or of a page you've mentioned
- your own components
- collections and their entries
- images and documents in **Assets**
- design tokens, such as a site color or spacing size
- other conversations in the project

Choose an item to add it as a chip. A message can have up to 20. In a message you've sent, a conversation's chip opens that chat, which can [change the design on the canvas](help:ai.chat#chat-design).

A mention tells the assistant what you mean. It doesn't let the request change that item: [the target beside **Edit**](help:ai.edit-with-ai#scope) still decides. If you mention another page and want it changed, choose **Whole site**.

Click a design token's chip to swap it for a similar one, or a component's chip to add one of its properties, variants or slots to your message. From the keyboard, put the cursor beside the chip and press **Option+Down** (Alt+Down on Windows and Linux).

## Attach a text file or document to a message {#text-files}

Choose **Attach files**, then **Text files…**, or drag files onto the message box.

- Types: `.md`, `.markdown`, `.txt`, `.csv`, `.tsv` and `.json`, saved as UTF-8 text.
- Limits: four files in a message, 64 KB each and 128 KB together. All your unsent messages together can hold 1 MB. If you reach that, send or clear one first.
- If a file "isn't UTF-8 text", open it in a text editor or spreadsheet, save it again as UTF-8, and attach the new copy.

The file's name and full contents go to the model your chat uses. Tell the assistant what to do with it: "Use this copy for the About page, word for word".

Studio doesn't read Word documents or PDFs as text. Copy the words into the message or save them as a text file.

For a page with pictures, [attach a folder](help:editing.page-folder). If you drop a folder holding a whole WordPress export or website, Studio offers **Open Import…** instead, which handles many pages at once.

## Attach a picture for the assistant to use {#images}

Give the assistant a photo or another picture to use on your site. Choose **Attach files**, then:

- **Images from your computer…** adds pictures to **Assets** and attaches them.
- **From Assets** lists every picture and downloadable document in the project, by name. **Browse in Assets…** opens the library, where you can see and search them.

You can also drag or paste pictures into the message box, or choose **Use in AI chat** on a picture in **Assets**. A message can have up to four images and documents.

Attaching a picture lets the assistant place it. The picture file isn't sent with the message. The assistant works from its name, alt text and private note, so describe the picture if what it shows matters. To let the assistant see something, capture it from the canvas.

## Attach a component you copied {#copied-component}

To have the assistant place a particular component, copy it first: in **Components**, open the component's menu and choose **Copy**. While you have one of this project's components copied, a button under the message box offers to **Attach copied** followed by its name.

1. Choose the button. The component shows as a chip marked **Copied component**.
2. Say where it goes: "Put this after the opening section on the Services page".

The assistant places a fresh copy with the component's starting content, not the words or pictures from the place you copied it. To take it out of the message, use the remove button on its chip. If the button isn't there, copy the component again.

## Show the assistant a screenshot of the canvas {#screenshots}

1. Choose the camera button, **Capture a screenshot**, or press **Shift+Cmd+S** (Ctrl+Shift+S on Windows and Linux).
2. Drag over part of the page. Press **Escape** to cancel.
3. Say what you want: "The gap under this heading is too big".

The picture appears under your message. You can attach up to four. Large captures are scaled down to 1,600 pixels on the longest side.

Screenshots are sent as pictures, so the model has to be able to see images. The models listed for OpenAI and Anthropic can. Many local models can't, and Studio tells you.

If the page moves, the conversation changes or something opens over the page while you capture, Studio takes nothing. Close what opened and try again.

The button isn't there in a read-only project, and guests in a live session can't capture. Only the page on the canvas can be captured. To show another website, [give its address](help:ai.site-design#web-page). Screenshots can't be sent with **Try variations**.

## Record an animation or hover effect for the AI {#recording}

Use a recording to show the assistant how something moves, such as a menu opening.

1. Press **Shift+Cmd+S** (Ctrl+Shift+S) and choose **Record** at the top. The canvas switches to preview so the page behaves as it does for visitors.
2. Drag over the part to record, then use the page. Recording stops by itself after 10 seconds.
3. In **Pick frames**, play the recording and choose the frames that show the problem. **Pick evenly** spreads your picks across it.
4. Choose **Attach** with the number of frames.

Up to four frames go with a message, fewer if it already has screenshots. The assistant sees the frames you pick as still pictures, never the video.

## Pin comments on the page and send them together {#pins}

Comment pins let you mark up a page and send all of your notes in one message. They work on a page you're editing on the canvas, in your own project. You can't add them in a read-only project, in **Preview**, in **View as**, or while you edit a component, a collection's layout, a post in the writer or search details.

1. Choose **Comment pins** in the toolbar.
2. Click an element and write what should change. Type `@` to name something, or attach up to four images from **Assets**. Studio adds a small crop of the page.
3. Repeat for the other changes.
4. Choose **Send to AI** at the bottom. The button says how many pins will go.

A comment can be up to 4,000 characters. Drag a pin onto another element to move it. **Retake** takes the crop again, and **Remove crop** sends the comment without it. After that, **Take crop** adds one.

Use the menu beside **Send to AI** to choose which pins to include, up to eight at a time. Turn off **Include in Send to AI** on a pin to hold it back, or choose **Save as note** to keep it in **Notes & tasks**.

## Follow, reopen or find your comment pins {#pins-after}

Each sent pin shows its progress: **Working**, **Needs you**, **Done**, or a problem such as **Stopped** or **Failed**. **Show in chat** opens the reply. **Reopen** makes the pin a draft again. **Clear done** removes the finished ones.

**A pin is missing.** Pins belong to the screen size you dropped them at. The bar at the bottom counts the others as "at another width". Switch the canvas to that size to see them.

**A pin's element was deleted.** The pin has no marker any more, so open the pins menu in the bar. You can delete the pin there, and a sent one still leads to its reply.

Pins are never part of your website. **Exit** leaves pin mode and keeps them. A page shows up to 30 at one screen size, and a project keeps up to 100. At the limit, clear or delete some.

## Add code to a message {#code}

In a code editor, select some lines and choose **Add to chat**, or press **Cmd+J** (Ctrl+J on Windows and Linux). The selection goes into your message as a chip that names the file and lines. Hover over it to see the code. After you send, choose the chip to scroll through the code as it was sent.

One selection can be up to 8,000 characters, and a message with code up to 32,000. Changing the code needs [Developer mode](help:code.developer-mode).

## Save instructions the AI reads every time {#working-notes}

Working notes hold what you'd otherwise repeat in each chat: who the site is for, the tone, words to use, and rules such as "Prices never include tax".

1. Choose **Working notes** at the top of the chat. They are in **Site settings** as **AI working notes**.
2. Write your notes. They can be up to 20,000 characters.

The assistant reads them on every request, but only the start of long notes: roughly the first 700 words, and fewer with some local models. Put the most important rules first and keep the notes short. The **Project summary** is read each time too.

Notes are saved in the project folder, so anyone with the project can read them. They are never published. Don't put passwords or keys in them.
