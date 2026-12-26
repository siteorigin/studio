---
id: code.command-line
title: Change a project from the terminal or an AI coding tool
summary: Check and edit a closed project with Studio’s command line, use its JSON output in scripts, and connect it to a coding tool with MCP.
aliases:
  - siteorigin cli
  - siteorigin.mjs
  - MCP server
  - terminal commands
  - automation
  - batch edit
  - Claude Code
  - Codex
---

Studio comes with a command line script that reads and changes a project without opening the app. It makes the same checked edits that Studio does. You need Node.js 22.17 or newer.

## Find and run siteorigin.mjs {#run}

The script, `siteorigin.mjs`, is inside the installed app, in `app.asar.unpacked/out/main/` in the app’s resources folder. On macOS, with Studio in Applications:

```sh
node "/Applications/SiteOrigin Studio.app/Contents/Resources/app.asar.unpacked/out/main/siteorigin.mjs" help
```

On Windows, look for a `resources` folder where Studio is installed.

The examples below write `siteorigin` for that whole command. You can make a shell alias for it:

```sh
alias siteorigin='node "/Applications/SiteOrigin Studio.app/Contents/Resources/app.asar.unpacked/out/main/siteorigin.mjs"'
siteorigin doctor --project ~/Sites/my-site
```

Run it in the project folder, or name the folder with `--project`. Close the project in Studio before you add `--apply` to a command. Reading and planning work while it is open.

## See what a command would change {#plan}

A command that writes shows a plan and changes nothing, until you add `--apply`:

```sh
siteorigin pages create --title "Services"
siteorigin pages create --title "Services" --apply
```

The plan lists each project file that would be created, changed or removed. A change that removes something needs `--yes` as well as `--apply`.

The command line writes the project’s documents, not the website files made from them. Open the project in Studio afterward so that `src/` is brought up to date before you build or publish.

`siteorigin undo` plans to take back the last change the command line made, and `siteorigin undo --apply` does it. Undoing a change that added a file, such as a new page, removes that file, so it needs `--yes` too. The last 20 changes are kept. Undo stops if something else has edited those files since, or if [Content mode](help:together.content-mode) was turned on after the change. These changes aren’t in Studio’s own Undo.

If a command is cut short, the next one says so, and Studio won’t open the project. Run `siteorigin undo --apply` to put the files back as they were.

## Every siteorigin command {#commands}

- `doctor`: checks the project’s documents. The exit code is 3 when there is an error.
- `list pages`, `list components`, `list collections`, `list assets`: lists items with their IDs.
- `site update`: takes `--name`, `--language`, `--description`, `--base-url` and `--set`.
- `pages create`: takes `--title`, `--route`, `--draft`, `--layout` and `--add-to-navigation`.
- `pages update <pageId>`: takes `--title`, `--route`, `--description`, `--draft` and `--set`.
- `pages delete <pageId>`: takes `--replacement`, `--new-home`, `--keep-address` and `--retire-old-addresses`.
- `tokens set <tokenId> <value>`: changes a site style. Add `--dark` for its dark value.
- `components create`: takes `--name` and `--description`, and makes an empty component.
- `components rename <definitionId>`: takes `--name` and `--description`.
- `components delete <definitionId>`: removes a component that nothing uses.
- `apply`: makes a [batch of edits](help:code.command-line#batch).
- `schema`: describes the commands and edits.
- `undo`: takes back the last change.
- `theme fetch`: downloads the theme version the project uses. `--newest` gets the latest version the project can use.
- `mcp`: starts a server for [AI coding tools](help:code.command-line#mcp).
- `help`: lists all of this.

Every command that works on a project accepts `--project <folder>` and `--themes-dir <folder>`. Add `--json` to any command except `help` and `mcp` for [output a script can read](help:code.command-line#json). Turn off a yes or no option with `--no-`, such as `--no-draft`.

## Set other page, site and style values {#values}

`--set` takes a JSON object with any other field of a page or the site:

```sh
siteorigin pages update pg_ab12cd34 --set '{"seoTitle":"Our services"}'
```

`siteorigin schema page.update` and `siteorigin schema site.update` list the fields.

`tokens set` takes a style’s ID and a value:

```sh
siteorigin tokens set color.accent "#1d4ed8"
siteorigin tokens set color.accent '{"token":"color.brand"}'
siteorigin tokens set color.accent null
```

The second makes the accent color follow the brand color. The third goes back to the theme’s value.

To get an ID from a style’s CSS variable, leave out `--so-` and change the first hyphen to a dot. `--so-color-accent` is `color.accent`, and `--so-space-md` is `space.md`. A style you added has `custom-` in its ID, such as `color.custom-leaf`, and renaming the style doesn’t change it. A text style has one ID for all its variables: `--so-text-h2-size` and `--so-text-h2-family` both belong to `text.h2`. The **Reference** tab of a [code component](help:code.properties-and-styles#site-variables) lists the variables. Styles you have changed or added are also in `siteorigin/tokens.json`.

## Make many edits in one batch {#batch}

`apply` takes a JSON list of edit operations. All of them are made, or none:

```json
[
  { "type": "page.create", "title": "Services" },
  { "type": "page.create", "title": "Prices" }
]
```

```sh
siteorigin apply --file edits.json
siteorigin apply --file edits.json --apply
```

Use `--file -` to read from standard input, or `--ops` to give the JSON on the command line.

`siteorigin schema` lists the operations, and `siteorigin schema page.create` describes one as JSON Schema.

Some edits need the app. The command line refuses to change Svelte code, layout controls or library files, to paste, to update a theme or to set up a content source. `siteorigin schema` lists most of these under `appOnly`. When [Content mode](help:together.content-mode) is on, its limits apply here too.

## Use the output in a script {#json}

Add `--json` to get one JSON object with `ok`, `command`, `dryRun`, `exitCode`, `result`, `diagnostics` and `error`. An error has a `code`, a `message` and the `paths` involved. Without `--json`, lists are separated by tabs.

- **0**: done.
- **1**: failed for another reason.
- **2**: the command or its options are wrong.
- **3**: the project is invalid, or `doctor` found an error.
- **4**: the change was refused.
- **5**: a file changed in the meantime.
- **6**: the project is open in Studio or in use by another command.
- **7**: an earlier change or a save in Studio was [cut short](help:code.command-line#errors).
- **8**: the theme catalog or download couldn’t be reached.

To check a project in a build service, run `siteorigin doctor --project . --json` and look at the exit code.

## Connect an AI coding tool with MCP {#mcp}

The script can run as a local MCP server, so that a coding tool can read the project and make edits Studio understands. In the tool’s MCP settings, add a server that runs this command:

```json
{
  "mcpServers": {
    "siteorigin": {
      "command": "node",
      "args": ["/path/to/siteorigin.mjs", "mcp", "--project", "/path/to/project"]
    }
  }
}
```

The exact settings file depends on the tool. Use full paths.

The tool gets one MCP tool for each command, with underscores in the names, such as `list_pages` and `pages_create`. It can also read a summary of the project, its documents and the schema, as MCP resources. The `apply` tool takes its edits in the call, not from a file. The tool can’t choose another project or download a theme. Without `--project`, the server uses the folder it is started in.

Writing works as it does in the terminal. A tool call only plans the change unless it includes `"apply": true`, and a removal needs `"yes": true`. Set your coding tool to ask before it runs one of the writing tools, and close the project in Studio first.

The server sends the project’s contents only to the tool that started it. That tool may send them to its own AI service. Code files and source settings aren’t served, but a coding tool may be able to read those files itself.

This is separate from the assistant inside Studio, which needs no setup here. See [AI in Studio](help:ai.setup).

## The command line reports an error {#errors}

- **The project is open in SiteOrigin Studio or being changed by another command**: close it in Studio, then run the command again.
- **The project’s theme isn’t available**: the script reads themes installed in Studio on this computer. Install the theme in Studio, or run `siteorigin theme fetch`.
- **Studio has a copy of the theme installed already**: `theme fetch` never replaces a theme in Studio’s own folder. Update it in Studio, or fetch into another folder with `--themes-dir`.
- **You are on a build server without Studio**: run `theme fetch --themes-dir <folder>` first, then give the same `--themes-dir` to other commands. Name the folder that holds the theme folders, not one theme’s folder.
- **An earlier change made with the CLI was cut short**: run `siteorigin undo --apply`. Add `--yes` if it says that files will be removed.
- **SiteOrigin Studio has an interrupted save to finish**: open the project in Studio, close it, and run the command again.
- **Confirmation required**: the change removes something. Check the plan, then add `--yes`.
- **Conflict**: something else changed a file after the command read it. Run the command again.
- **Change code in SiteOrigin Studio, which checks it**: edit code components in Studio or in your code editor.
