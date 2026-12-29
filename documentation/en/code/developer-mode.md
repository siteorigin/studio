---
id: code.developer-mode
title: Turn on Developer mode
summary: Show Studio’s code tools, see what each one unlocks, choose an outside code editor and learn which safeguards apply to code.
aliases:
  - enable developer mode
  - advanced mode
  - code tools missing
  - needs Developer mode
  - expert mode
  - where are the developer settings
---

Developer mode shows the parts of Studio meant for people who write Svelte, CSS, HTML and server code. It is off until you turn it on, and it applies to Studio on this computer, for every project you open.

## Show the code tools in Studio {#turn-on}

1. Open **App settings** and choose **General**.
2. Turn on **Developer mode**.

Studio also takes you there from places that need it. For example, **Custom code** in **Site settings** has an **Open App settings** button, and copying a theme’s code component offers **Open Developer mode settings**.

Code components, endpoints and custom code you already have stay in the project and are still published while Developer mode is off. You lose only the tools for changing them. One choice does depend on it: with Developer mode off, **Publish to web** decides by itself whether the site needs a server, instead of following **Site type**. A site connected to a Shopify store keeps following it.

If you turn it off while an API endpoint has unsaved changes, Studio asks first. **Turn off and discard** closes the endpoint editor without saving.

## What Developer mode adds {#unlocks}

- **Components**: **New code component**, a **Code** filter and a **Code** badge on code components. Your own code components also become available in **Insert**, and so do saved components that contain code.
- **Inspector**: **Edit code**, **View source** and **Convert to code** for a component on the page, editable copies of a theme’s code components, and the node and component IDs under **Advanced**. See [code components](help:code.components).
- **Pages**: **View generated source…** in a page’s menu, and **View generated source** with the page ID under **Advanced** in the page’s settings. It shows the code behind a page, which Studio writes from what is on the canvas. You can read it there but not change it.
- **Project menu and command menu**: **Code workspace…**, for a project on this computer. The command menu also has **Packages…** and **New code component…**. See [the code workspace](help:code.workspace) and [npm packages](help:code.packages).
- **Site settings**: editing **Custom code**, plus **API endpoints** and **Environment variables** under **Deployment and API endpoints**. **Site type** is there too. A site with a server or a Shopify store shows that one without Developer mode, in a group named **Deployment**. See [custom code](help:code.custom-code) and [API endpoints](help:code.endpoints).
- **Project health**: a **Packages** group, and **Convert to code component** for a generated component file you [edited by hand](help:code.project-files#yours).
- **Forms and buttons**: a list of your own API endpoints to choose from.
- **Publish to web**: **Publish scripts**, which [run your own npm scripts](help:publishing.troubleshooting#scripts) before or after a publish.
- **AI settings**: a **Model ID** field, for [a model that isn’t in the list](help:ai.models#model-id).
- **Shopify store**: installing the store’s server endpoints.
- **Chat**: the operations behind each change and the number of tokens used.
- [Saved versions](help:history.versions#saved-versions): the line by line file differences are open in the list instead of folded under **Technical details**.
- **View menu**: **Reload**, **Force Reload** and **Toggle Developer Tools**. These act on Studio’s own window.

## Code tools are missing or locked in this project {#locked}

Some projects limit the code tools even with Developer mode on:

- **The project is read-only**: you can open code, search it, run **Svelte check**, read the **Preview log**, look at packages and send endpoint test requests. You can’t save, add, rename or remove anything, run tests, or use **Open in editor** and **Open project**.
- **The [design is locked](help:together.content-mode)**: **Site settings** shows only the project’s own settings, so **Custom code**, endpoints and variables are out of reach there. Code components can’t be created or changed, because they are part of the design.
- **You are a guest in a [live session](help:together.live-sessions)**: the host’s code workspace, packages, endpoints and variables aren’t available to you. Only the host can create, copy, convert or edit code components, or change **Custom code**.

## Open project files in VS Code, Cursor or another editor {#code-editor}

With Developer mode on, **Code editor** appears under the switch in **App settings**, **General**. It starts as **System default**, which opens each file in the app your computer uses for that type.

Choose **Choose…** to pick an editor:

- On macOS, pick an application such as Visual Studio Code in your Applications folder.
- On Windows, pick the editor’s own `.exe` program. A `.cmd` or `.bat` launcher isn’t accepted.
- On Linux, pick a program that can be run, such as `/usr/bin/code`.

**Change…** picks another, and **Use system default** goes back. In the code workspace, **Open in editor** then opens the current file there and **Open project** opens the whole folder.

If a message says the editor “could not be started”, it was probably moved or removed. Choose it again. On Windows with the system default, Studio shows JavaScript files in File Explorer because Windows would run them instead of opening them.

## What Studio checks in your code {#safety}

Studio compiles a code component and applies a short set of rules before it saves it. [Code errors and what they mean](help:code.diagnostics) lists them. These checks catch mistakes. They are not a sandbox: code you add runs in the preview on your computer and in your visitors’ browsers or on your server.

- Read code you copy from elsewhere before you save it.
- Opening a project folder you haven’t trusted on this computer asks **Trust this project?** first, and lists the code components, endpoints, head scripts and extra packages it brings. Studio asks again if the files that build its preview change outside Studio.
- Packages are installed without running their install scripts.
- Code the assistant writes has stricter rules than yours. For example, it can’t import npm packages or contact other websites.

Never put a password or private key in a code component, head code or CSS, because visitors can read all of them. Keep secrets in [environment variables](help:code.endpoints#variables) that only an endpoint reads.
