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

An AI agent you already use can work in SiteOrigin Studio on the project you have open. It uses its own AI account, not the one Studio's assistant uses. Studio checks each change as it checks yours, and you can go on editing meanwhile.

## Turn it on {#turn-on}

1. Open **App settings**, then **General**.
2. Under **AI agents**, turn on **Let AI agents on this computer connect**.
3. Choose **Copy**, and add what you copied to your agent's MCP settings.
4. Restart the agent, and keep Studio open.

Settings names each agent while it is connected. Only programs running as you on this computer can connect, and nothing is opened to the network.

## Ask for a change {#ask}

Ask in your own words, such as "On the pricing page, stack the cards on phones and show me before you save it". The agent can show you a change before it is saved. Your project stays as it is until you tell the agent to apply it.

If you change something the agent is also changing, your version stays and the agent is told what clashed. Changes to different things are both kept.

## Take back a change {#undo}

Each change an agent makes is one step in **History**. Undo takes it back like one of your own.

## Stop an agent {#stop}

Turn off **Let AI agents on this computer connect**. Connected agents are cut off at once, and what they had already saved stays, ready to undo.

## What an agent can and can't do {#limits}

An agent can create projects, edit pages and content, import pictures, save versions, export and publish. It can't read or enter your passwords and keys, unlock what you locked, or turn on Developer mode.

Before an agent publishes, deletes anything for good or brings in code from elsewhere, Studio asks you in its own window. Nothing happens until you answer there, and the agent can’t answer for you. If you don’t answer within 10 minutes, nothing is done.

An agent can still read your whole project and change its pages, so connect only agents you trust.
