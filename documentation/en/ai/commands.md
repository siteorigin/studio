---
id: ai.commands
title: AI chat commands
summary: Every slash command you can type in the chat, and the AI actions in the command menu.
aliases:
  - slash commands
  - /new
  - /export
  - /compare
  - /find
  - /guide
  - command list
---

Commands run in the editor. They send nothing to an AI provider and cost nothing.

## Run a slash command in the message box {#slash}

Type `/` in an empty message box to list the commands you can use now. Keep typing to narrow the list, press **Tab** to complete one and **Enter** to run it. The send button changes to **Run**.

- `/new`: starts an empty chat from the design on the canvas. `/clear` does the same after asking you to confirm. It's listed once you type `/c`, and doesn't work in an empty chat or while the assistant is working.
- `/find`: searches this conversation.
- `/guide`: opens the **Chat guide**.
- `/chats`: opens the list of chats, branches and drafts. Opening a chat can [change the design on the canvas](help:ai.chat#chat-design).
- `/export`: copies the chat as Markdown.
- `/compare`: shows the conversation's design branches side by side.
- `/branch`: makes a branch from the latest reply. Add a name if you like: `/branch Darker header`. `/fork` does the same.

A command is left out of the list when it wouldn't do anything. `/compare`, for example, needs at least one branch.

You can't run a command by saying it with dictation.

## AI actions in the command menu {#command-menu}

Press **Cmd+K** (Ctrl+K on Windows and Linux) and type part of a name:

- **AI chat**: opens the chat.
- **New AI conversation**: starts with no messages, from the design on the canvas.
- **Find, rename or delete AI conversations…**: opens **AI conversations**.
- **Switch AI chats and branches…**: returns to a draft or another design.
- **Compare AI designs…**: compares the conversation's branches.
- **AI chat guide**: shows what the assistant can change.
- **Ask AI a question…**: opens the chat in **Ask** mode.
- **Edit whole site with AI…**: opens the chat in **Edit**, with **Whole site** as the target.
- **Personalize with AI…**: appears while a new project still has its sample words. See [rewrite a design's sample text](help:ai.site-design#personalize).
- **AI working notes**: opens the notes the assistant reads every time.
- **AI assistant settings…**: opens providers, keys and models.

You can also type a whole request in the command menu and choose **Edit with AI:** or **Ask AI:** followed by your words. It goes into the message box for you to check and send. The edit version uses **Whole site** as its target.

Most of these disappear when **AI features** is off.
