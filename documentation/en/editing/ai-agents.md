---
id: editing.ai-agents
title: Connect your own AI agent
summary: Let an AI agent on your computer, such as Claude Code or Codex, read and change the project open in Studio.
aliases:
  - mcp
  - mcp server
  - claude code
  - codex
  - cursor
  - external agent
---

An AI agent you already use can work on the project you have open in SiteOrigin Studio. It uses its own AI account. Studio checks each change as it checks yours, and you can keep editing while the agent works.

## Turn it on {#turn-on}

1. Open **App settings**, then **General**.
2. Under **AI agents**, turn on **Let AI agents on this computer connect**.
3. Choose **Copy**, and add what you copied to your agent's MCP settings.
4. Restart the agent, and keep Studio open.

Settings names each connected agent. Studio accepts connections on this computer. Your agent may send project content, including screenshots and drafts, to its AI provider. Check its privacy settings before sharing sensitive work.

## Ask for a change {#ask}

For a quick correction, select a heading in Studio and tell your agent which words to change. An agent can save ordinary edits straight away.

To review a layout first, try “On the pricing page, stack the cards on phones. Keep the other pages as they are. Show me the phone and desktop previews before you save anything.”

Your agent can show the proposed page alongside the version it started from. The proposal stays separate from your project until the agent applies it. Tell the agent to apply it, adjust it or discard it. Some changes, such as importing files, have to be made directly.

If you change something the agent is also changing, your version stays and the agent is told what clashed. Changes to different things are both kept.

## Review the result {#review}

Ask for a screenshot of the whole page, one section or a single item. On a menu or timetable, your agent can zoom in on a price or title when the component marks that text for editing. A wireframe shows how text, images and controls fit together. If your agent can display numbered previews, you can refer to a number when several items look alike.

- “Show me just the second price card on a phone with a little space around it.”
- “Show the same section as a wireframe at 767 and 768 pixels wide.”
- “Before saving this component, try long and empty headings on phone and desktop. Fix any overflow and check again.”
- “The ticket panel is too wide and the text looks faint on my phone. Test fixes on a copy and show me how they look on the booking page before saving.”
- “Which warnings were already there? Show me any new problems on phones, tablets or desktops before you save.”
- “Did the font size and line height change only on phones? Check the heading at 390, 768 and 1280 pixels wide.”
- “Does the new heading leave a word on its own on the last line? Compare it with the saved heading on a phone and a desktop.”
- “Show me just the session title beside the 10 am slot, with enough space to see the time.”
- “Measure the price cards on both sides of the phone breakpoint. Which cards moved? Check that the desktop positions stayed the same.”
- “List the headings and links in reading order. Flag any buttons without an accessible name.”
- “Open the phone menu and compare the links I can reach with Tab to the links in reading order.”
- “Show the phone menu open and tell me which pages I can reach from it.”
- “Show me how the booking link looks on hover and when it has keyboard focus.”
- “Select the price in Studio so I can finish editing it myself.”
- “Select the heading and open Studio’s assistant so I can work on the wording there.”

Your agent can open a menu or FAQ built with the browser’s disclosure control in a temporary preview. If two sections ask the same question, ask for a close-up of the question and answer in the second section. The agent can also show hover and focus styles without activating a link or button. Ask it to compare the two states and zoom in on what changed. For a Tab check Studio pauses the page’s scripts and follows the browser’s built-in keyboard navigation. A disabled button can be skipped by design. Test the full site in a browser before publishing, including any keyboard shortcuts you added.

When your agent opens Studio’s assistant, you choose what to ask. Opening the panel leaves your draft in place and sends no message.

When comparing an edit with the saved page, Studio tells your agent which warnings appeared, changed or disappeared. It flags screen sizes it couldn’t compare and checks that covered fewer elements. If a warning went away, make sure the text, links and buttons you need are still there.

Before you publish, ask the agent to check the site and list what it couldn't check. Studio samples pages, articles and archives at phone and desktop widths. Name any pages you particularly want checked. A website export gives Studio the files it needs to measure page size. Neither check puts your site online.

For a precise extraction, try “In my published walks, preview the sentence containing ‘meeting point’ as the excerpt. Only fill empty excerpts where the phrase occurs once. Skip anything uncertain.” Studio can do this without a local model. Check the sentences and skipped articles before you approve the batch.

## Get a second opinion from Studio One {#studio-one}

Your agent can choose exact sentences for excerpts or search descriptions even without Studio One. Ask it to show you the original words and leave out articles that don’t answer your question.

If Studio One is running on your computer, your agent can ask it for advice or a draft. For example, select a heading and say “Ask Studio One for a short heading inviting beginners to pottery classes in Muizenberg. Show me the draft on a phone before saving.”

For one field, Studio One reads just that field and the request. For advice, it can also use the site name, description, language, page title and the selected text.

Your agent can also give Studio One a whole batch of writing. Try one of these requests.

- “Draft missing search descriptions for these pages. Show me each one beside the words it came from.”
- “Write short excerpts for my published articles. Keep the ones I’ve already written.”
- “Change all the questions in this FAQ to use ‘we’ instead of ‘I’. Leave the answers alone.”

Studio gathers the relevant text for each item and prepares a preview. Ask your agent which items it skipped and check names, dates, prices and wording before saving. You can correct a suggestion and keep the rest of the batch together.

Studio One answers on this computer. Asking it leaves your project and chats alone. Your agent receives the answer and may share it with its own provider. If Studio One is unavailable, the agent can still work on the site.

## Take back a change {#undo}

Each batch of site edits appears as one step in **History**. Undo takes it back like one of your own. Undo leaves exported files and published websites as they are.

## Stop an agent {#stop}

Turn off **Let AI agents on this computer connect**. Studio disconnects agents and discards their open proposals. Edits they already saved stay in History.

## What an agent can and can't do {#limits}

An agent can create projects, edit pages and content, import pictures, save versions, export and publish. It can't read or enter your passwords and keys, unlock what you locked, or turn on Developer mode.

Before an agent publishes, deletes anything for good or brings in code from elsewhere, Studio asks you in its own window. Review the details in Studio. Closing the question or leaving it unanswered for 10 minutes cancels that request.

An agent can still read your whole project and change its pages, so connect only agents you trust.
