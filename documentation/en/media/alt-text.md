---
id: media.alt-text
title: Write alt text for your pictures
summary: Describe pictures yourself or with AI, check many at once, and choose when a picture needs no description.
aliases:
  - alternative text
  - describe images
  - image descriptions
  - screen reader images
  - alt tags
  - auto alt text
  - generate alt text
---

Alt text is a short description of a picture. Screen readers say it aloud, and browsers show it if the picture can't load.

## Add alt text to one picture {#one}

Select the image on the page and open **Content** in the **Inspector**. Under **Alt text**, say what the picture shows in that spot, in up to 300 characters.

Write for someone who can't see it: "Baker lifting sourdough loaves from the oven" tells them more than "bread". You don't need to start with "image of".

Each place has its own alt text, so the same photo can be described differently on two pages. The **Suggested alt text** on a picture in **Assets** is a starting point. Studio fills it in when you place the picture, and changing it later doesn't change places that already have their own words.

If the picture adds no information, see [decorative images](help:editing.first-edits#alt).

## Check every picture on the site {#review}

Open **Assets** and choose **Review alt text**, or search for it in the command menu, which also works for guests in a live session. **All images** lists every picture on the site and **No alt text** shows what still needs words.

- **Edit** opens the description with the picture and the text beside it on the page.
- **Save and next** saves your words and opens the next picture that has none. You see it when you write missing alt text. The picture you finished stays in the list, marked **Saved**.
- **Save** saves without moving on. You see it when you change words that are already there, or when no other picture needs any. Enter saves in both cases, and Esc cancels.
- **Use the same words** copies the description from another place that shows the same picture.
- **Show on page** closes the list and selects the picture. **Back to alt text** in the message returns you to the list.

Save or cancel the words you are writing before you edit another picture. A picture with no alt text can't be saved with the box empty.

If you leave to look at the page and the picture is replaced there, your unsaved words are set aside. When you come back, choose **Use them for the new picture** if they still fit.

To mark a picture as decorative, use **Show on page** and turn on **Decorative image** in the **Inspector**.

Some pictures can't be edited here, for example when their words come from somewhere else. The row says why.

## Generate alt text with AI for one picture {#write-with-ai}

With AI features on, choose **Write with AI** beside **Alt text** in the **Inspector**, or beside **Suggested alt text** in **Assets**.

If the field is empty, the description goes straight in. If you already have words, Studio shows its version and you choose **Replace** or **Keep current**. If the picture looks decorative, it says so and offers **Mark decorative** where that's possible.

A suggestion written in **Assets** is marked **Written by AI, not checked yet.** Read it, then choose **Confirm** or edit it. The **Unchecked** filter lists the ones still waiting.

After you [replace a picture](help:media.assets#replace-effects), the list of places to check also offers **Write with AI** where a place has no alt text.

Always read the result. AI can misread a picture, and it doesn't know the names of your staff, products or places.

## Write missing alt text for many pictures {#many}

1. In **Assets**, on the **Images** tab, choose **Write suggested alt text with AI**. It appears when AI features are on and pictures have no suggestion. It isn't there in a read-only project, while you use **View as** or while you are selecting pictures.
2. Describe all of them, or choose **Choose images** and tick some.
3. Check which model will do it, because each picture is sent to it and your AI service may charge. Then choose the **Describe** button.
4. Edit the results, and choose **Accept** or **Discard** for each. **Accept all** and **Discard all** decide every one.
5. When the run is finished, choose the **Apply** button.

You can close the dialog while it works. Assets shows the progress, with **Review** to come back. To end the run early, choose **Cancel**: descriptions already written stay for you to review. **Stop and discard** ends it and throws them away. After the run, that button is **Discard results**.

Nothing changes until you apply. You have to accept or discard every result first. Everything you accept is one step, so one Undo takes it all back.

## What applying many AI descriptions changes {#many-results}

The accepted words become the **Suggested alt text** in Assets. They also fill places on the site where the picture has no alt text. Each result lists those places before you apply. Places that have their own words stay as they are. A place that is locked, or synced from its source, is listed but not changed.

Some results need something from you:

- **Looks decorative**: Studio sets no alt text. If the picture says nothing a visitor needs, [mark it decorative](help:editing.first-edits#alt) where it is placed.
- **Retry**: the picture couldn't be described. Try it again, or write the words yourself. If several failed, one button retries them all, such as **Retry 3 not described**.
- **Describe again**: the picture's file changed while the run was going, so its description may not fit and was left out.

## Describe new images automatically {#automatic}

Open **App settings**, then **AI assistant**, and turn on **Write alt text for new images** under **Alt text with AI**. Pictures you add, and pictures the assistant adds from the web, then get suggested alt text in the background. Each one is sent to the model named beside the switch, and your AI service may charge for it. Pictures you added before aren't described.

The words are marked **Written by AI, not checked yet.** In **Assets**, choose **Unchecked** to find them. Read each one, then choose **Confirm**, or edit it.

The switch is off until you turn it on, and it applies to that model only. If your AI settings change to another model, it pauses. Turn it off and on again to use the new one.

## Which AI describes your pictures {#which-ai}

Studio uses a light model from the AI service you have set up:

- **OpenAI**: GPT-6 Luna, using your OpenAI key.
- **Anthropic**: Claude Haiku 5.5, using your Anthropic key.
- **A local model**: your own model, if it can see images.

If you have none of these, set one up in [AI setup](help:ai.setup).

Studio names the model before it sends anything. It sends a small copy of the picture, without location or camera details, and the language to write in. For a picture on a page, **Write with AI** also sends the page title and nearby words. With a local model on this computer, nothing leaves it. A local model on another computer receives the same things. Your AI service may charge for each picture.

## Fix AI alt text that won't work {#ai-problems}

- There is no **Write with AI** button: AI features are off, the project is read-only, you are using **View as**, or you are a guest in a live session. A decorative picture doesn't offer it either.
- The button is dimmed: the AI is working on the project. Wait until it has finished.
- It says no model can see images: choose OpenAI, Anthropic or a local model that supports images in **App settings**, **AI assistant**.
- It says it can't tell whether your model can see images: you chose a custom model name. Pick one of the listed models.
- The description was too long to use: try again, or write it yourself.
- The picture's file changed or can't be read: [repair or replace it](help:media.assets#missing) in Assets first.

**Open AI settings** appears with the message when a setting is the cause.
