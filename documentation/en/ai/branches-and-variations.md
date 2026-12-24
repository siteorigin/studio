---
id: ai.branches-and-variations
title: Compare branches and choose a design
summary: Branch from a reply, try two or three versions of a request, compare designs side by side and use the one you like.
aliases:
  - A/B design
  - alternatives
  - design options
  - side by side
  - merge a branch
  - promote a branch
---

A branch is a separate copy of your chat and design. You can try an idea in it without touching the original, then use all of it, part of it or none. [New chat, Branch and Saved versions](help:history.versions) explains which of the three to use.

## Copy the design from the latest reply or an earlier one {#branch-point}

Choose **Branch** under one of the assistant's replies. Its tooltip reads **Branch from here**. In a read-only project you can't make a branch.

- From the **latest reply**, the branch includes the edits you've made by hand since.
- From an **earlier reply**, the branch starts with the design as it was then. Later changes stay in the original.

If Studio no longer has the design from an old reply, the button says so. Try a later reply.

You can also type `/branch`, with a name if you like, to branch from the latest reply.

The new branch opens in the chat with its design on the canvas. Everything you edit from now on goes into the branch until you switch back.

## Which design branch am I editing? {#current-branch}

When you're in a branch, the status bar at the bottom of the editor shows its name. If [opening an ordinary chat](help:ai.chat#chat-design) put an older design on the canvas, it says **Design from** and that chat's name instead. **Edits, Publish and Export use the branch's design**, so check it before you publish. While a branch is on the canvas, **Publish changes** opens the **Publish** dialog, which names the branch, instead of publishing at once.

Choose the branch name for a menu:

- **Switch to** puts the main design, or the design this branch came from, back on the canvas. It isn't available if you've deleted the chats the branch came from.
- **Open** followed by the branch's name and **in chat** shows its conversation, if the chat isn't on it already.
- **Design Variations** compares the branch with the others.

Switching doesn't merge anything. Each design keeps its own changes.

While the assistant is working or the design is locked, and in a read-only project, choosing a branch shows only its messages and leaves the canvas as it is.

## Get two or three takes on one request {#try-variations}

1. In **Edit**, write your request.
2. Choose **Try variations** beside **Send**, then **Try 2 variations** or **Try 3 variations**. The button isn't there in a read-only project or while this chat has a request running.

Each variation is its own AI request in its own branch, so three cost about three times as much as one request. With OpenAI, Anthropic or a server on another machine, up to three run at once while you keep editing. A model on this computer makes them one at a time.

To vary one element, choose **Try variations…** in its menu on the canvas, or the **Try variations** button in the **Inspector**. It works on elements of a page and of the shared header and footer. The chat opens with that element as the target and a note, "2 AI requests for 2 variations". Write what you want and send. To go back to a normal request, choose **Cancel** beside the note, or **Send as one request instead** in the **Try variations** menu.

Variations work best for open requests, such as "Redesign the top of the home page". For a small fix they only add cost.

The target has to be a page, an element or the whole site. Variations don't work on a component's own design, a collection entry, a collection layout or an attached copied component, or with screenshots or comment pins attached. Send one request for those.

## Ask for design directions to choose from {#directions}

Ask for ideas before anything is built: "Suggest three design directions for this site". The assistant can answer with cards. Each has a title, the reasoning, a color palette, a heading and body font, and the layout it would use. Nothing on your site changes.

- **Try this direction** sends one AI request and builds that direction on a copy of the whole site, in a branch.
- **Open variation** opens one that's already built.
- **Compare all directions** builds the ones you haven't tried, with one request each, and shows them side by side. Studio says how many requests it will send.

You can't build a new direction while the design is locked, in a read-only project or before you've set up a model. The cards say why. Directions you've already built still open.

## View your design branches side by side {#stage}

Choose the **Design Variations** button at the top of the chat, or type `/compare`. The button appears once the conversation has branches. The **Design Variations** link in the chat, where a branch starts, opens the same view, and **Compare these variations** reopens a set. Comparing sends no AI requests.

It opens with up to three designs. If you close it and open it again while the project is open, it shows the ones you had there. Opening a set of variations shows that set, up to four.

**Escape** or the **Design Variations** button closes the comparison. If you've clicked inside one of the designs, press **Escape** twice: the first press only leaves that design. Nothing is applied when you close it. In a branch, the parent chat's name after **From** switches the chat and the canvas to the parent's design. The comparison stays open.

## Change what the design comparison shows {#stage-view}

**Design Variations** shows two to four designs together, or five with **Baseline**. Use the bar above them to change:

- **Branches**: which designs to show
- **Baseline**: select it to add the starting design, as it was before the first design shown branched off. It appears first, so you can see what each one changed. It's off until you select it.
- the page, the screen width, and a light or dark backdrop. Going to another page in the editor changes it in every design. A design that doesn't have the page says **Page missing**.
- **Sync scroll**: scrolls all of them together
- the size, with the zoom buttons at the bottom. Choose the percentage to go back to 100%, or **Fit** to see every design at once. You can also pinch on a trackpad, or hold **Cmd** (Ctrl on Windows and Linux) and scroll.

A design's **More actions** menu can rename it, hide it from the comparison or delete it. You can't rename or delete while the assistant is working or in a read-only project.

A design marked **Partly done**, **Not finished**, **Stopped**, **Failed** or **Needs your review** may be incomplete. Open its chat to see why.

## Use a whole variation or only parts of it {#use}

Open the chat of the design you want to change, then open **Design Variations**. Choose **Use this design** on the one you like. On a narrow card the button reads **Use**.

- **Apply whole design…** replaces the design open in the chat with it, after you confirm with **Apply design**. That covers styles, pages, collections, components and the media library.
- **Choose changes…** lets you [pick single changes](help:ai.branches-and-variations#choose-changes).

Either way it's one step, so one Undo takes it back. The branch stays.

You can't apply a design in a read-only project, or while the design is locked or the assistant is working.

With **Apply whole design…**, some things stay as they are: who can see the site, its password, the project brief, the to-do list and the welcome note.

To mix ideas from several designs, choose **Combine variations**. It names the branches in the chat's message box, and you write what to take from each before you send.

## Take only some changes from another design {#choose-changes}

**Choose changes…** lists the other design's differences in styles, pages and sections. Select the ones you want, then choose **Apply** with the number of changes.

In that list, **Changed in both** marks something both designs changed. Selecting it replaces the open design's version. Selecting a whole group of styles leaves out what you changed in the open design, so select those one at a time if you want them. If a note says the designs have no shared starting point, Studio can't mark your changes, and a group includes them all.

Studio adds whatever your choices need, such as a component or a picture, and lists it after "They also bring what they need". If your choices can't be applied, a message says why. Change them, or choose **Check again**.

Some changes can't be picked one at a time:

- **A section marked Removed** goes only if you select its whole page.
- **Styles**, when the other design uses a different theme. **Apply whole design…** takes its theme too.
- **Shared header and footer, theme, custom CSS, components, collections, page settings, site settings and removed pages** also need **Apply whole design…**. The list names any that differ.

## Replace the original with a branch {#promote}

If the branch is now the real design, open its **More actions** menu:

- **Promote to** replaces the original conversation's design with the branch's. The command names the original, which is the chat all the branches started from, even if this branch came from another branch. It's unavailable in the same cases as applying a design, and while the branch is still being made.
- **Carry on in this branch…** appears instead if the original conversation was deleted. The branch becomes the one you keep working in.

Studio shows what will happen before you confirm, and can archive the other variations at the same time. One Undo puts the original design back.

To discuss a branch without changing either design, choose **Hand off** beside **From** at the top of its chat, or the hand-off arrow on its card in **Design Variations**. On a narrow card, that and **Open in chat** are under **More actions**. It names the branch in the parent chat's message box, or in a new chat if the parent was deleted.

To throw a branch away, choose **Delete…**. If its chat is open, the chat starts a new conversation in its place and the comparison closes. A design that isn't on the canvas goes with it and can't be reopened, so apply anything you want to keep first.
