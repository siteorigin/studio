---
id: ai.local-models
title: Connect a local model server
summary: Use Ollama, LM Studio, llama.cpp, MLX or another OpenAI-compatible server with the assistant.
aliases:
  - Ollama
  - LM Studio
  - llama.cpp
  - MLX
  - OpenAI compatible
  - custom endpoint
  - self-hosted AI
---

If you already run models with your own software, the assistant can use them. If you want a model that Studio downloads and runs for you, use [Studio One](help:editing.offline-editor) instead.

## Connect Ollama, LM Studio, llama.cpp or MLX {#connect}

1. Start the server in your model app and load a model that is good at following instructions and calling tools.
2. In Studio, open **App settings**, choose **AI assistant**, then **Set up** beside **Local model**.
3. Choose your app under **Usual address for**, or type the address in **Server address**:
   - llama.cpp: `http://127.0.0.1:8080/v1`
   - Ollama: `http://127.0.0.1:11434/v1`
   - LM Studio: `http://127.0.0.1:1234/v1`
   - MLX: `http://127.0.0.1:8000/v1`
4. Press **Enter**. Studio lists the server's models.
5. Choose **Test connection**. It sends one short chat message, because a server can list a model that can't chat.
6. Pick a model as the **Default model**, or choose it from the menu in a chat.

**Automatic** uses the first model the server lists. Once models are listed, **Refresh** reads the list again after you load another one. Studio remembers the model you chose for each server.

If you leave out `/v1`, Studio adds it. The address can't contain a username, password or query string.

## Use a model server on another computer {#remote}

By default Studio only talks to a server on your own computer. For one on your network or the internet:

1. Enter its address in **Server address** and press **Enter**.
2. Turn on **Allow a server on another machine**, which appears once you've entered such an address, or choose **Use this address** when Studio asks whether to switch.

Your messages, the project content the assistant reads and any saved server key then go to that machine. Only allow a server you trust. Use an `https://` address outside your own network, because `http://` sends everything unencrypted.

Until you agree, Studio keeps using the server you had. Choose **Keep current server** to cancel. Chats that use a server elsewhere mark it as remote.

## Tool calling, context size and server key settings {#advanced}

Open **Advanced server options** if the defaults don't work:

- **Tool calling**: how the assistant asks your model to make edits. Leave it on **Automatic** unless edits fail. If the model describes a change instead of making it, try **Constrained JSON**, which makes it answer in a fixed form that Studio can act on. If the server reports an error with that, try **Native tool calls**, which relies on the model's own way of asking for an action.
- **Context size**: how much the model can take in at once, in tokens. Leave it empty to use what the server reports. If the server doesn't say, Studio uses the size it knows for some models, such as Qwen3.5, and otherwise assumes 32,768. Enter a number from 1,024 to 10,000,000 if you know the size the model was loaded with. If the server reports a size too, Studio uses the smaller one. The setting doesn't change the server.
- **API key (optional)**: only for a server that asks for one. Paste it and choose **Save key**. Studio refuses to store an OpenAI or Anthropic key here.

## Get better results from a small local model {#results}

The assistant's instructions, your page and the chat share the model's context window. If a message may not fit, Studio warns you before you send it.

- Load the model with a larger context in its own app. Ollama and LM Studio often start with a small one. If the server doesn't report the size, set the same number in **Context size**.
- Select one element or section instead of the whole site.
- Send long copy a few sections at a time.
- Start a new chat for each job.

Small models can miss instructions or fail to make a change. Check every result. Many can't see pictures, so screenshots may be refused. A request to a local model can run for up to 30 minutes, and one to a hosted provider for up to 10.

## Fix a local server that doesn't connect {#fix}

- **Can’t reach the server** or **Start your model server**: nothing answered at the address. Check that the server is running and the port is right, then choose **Try again**.
- **No models loaded**: load a model in your server app, then choose **Refresh models**.
- **The server needs an API key**: add it under **Advanced server options**.
- **The server didn’t accept this key**: paste a new one.
- **This server is on another machine**: turn on **Allow a server on another machine**.
- **Your default model isn’t on this server**: choose another model, or load that one.
- **The model did not answer**: the server lists the model but it can't chat. It may be an embedding model or too large for your computer. Try another.
- **The model is still loading**, or **The local server is busy**: wait and send again.
- **The connection closed**, or **an empty response**: the server stopped partway, often because it ran out of memory. Look at its own window or log, restart it, and try a smaller model or context.

If the server works in its own app and not in Studio, look for a separate switch that starts its local API server. LM Studio has one.
