# Control the open project with MCP

Connect a client to Studio to read, preview and edit the site while the author works. Each applied batch is one Undo step. The author can stop access in Settings. The built-in assistant and an external client work on the same documents.

| If you need to…                                                  | Start here                                                                                                              |
| ---------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------- |
| Connect a client and try an edit                                 | [First preview](#try-a-heading-at-phone-width) and [tool list](#tools-on-the-connection)                                |
| Find the right tools or plan a client’s requests                 | [Optional runbooks](mcp/guidance.md)                                                                                    |
| Edit many pages, resolve feedback or share a review              | [Content and client review](mcp/content.md)                                                                             |
| Refine a phone layout or build a component                       | [Layout and components](mcp/design.md)                                                                                  |
| Inspect images, text wrapping, links, controls or keyboard order | [Visual inspection](mcp/inspection.md) and [site review](mcp/inspection.md#review-the-published-layout-across-the-site) |
| Divide work between the client and an optional device model      | [Local help and source checks](mcp/local.md)                                                                            |
| Change code, check endpoints or prepare to publish               | [Code and release checks](mcp/release.md)                                                                               |
| Check a pending job, cancel or recover a reply                   | [Jobs and retries](#wait-for-or-stop-a-call)                                                                            |

## Connect

Studio hosts the MCP gateway (`src/main/agent-gateway/`). In **Settings**, **General**, the author turns on **Let AI agents on this computer connect** and copies the configuration into the client. Access starts off. The client launches `siteorigin mcp --studio` over stdio. The bridge (`src/main/project-cli/studio-bridge.ts`) talks to the app through a local socket and authenticates with a token in a file private to the user. On Windows a random named pipe relies on the token for access control. Studio opens no network port for MCP. On the next call after a disconnect, the bridge looks for the app again.

For a project folder with the app closed, use `siteorigin mcp --project <folder>`. The [test driver](../CONTRIBUTING.md#driving-the-app-from-codex-or-another-mcp-client) launches a separate, disposable app. See [the author’s guide](../documentation/en/editing/ai-agents.md) for setup, review and access controls.

## Try a heading at phone width

Open a disposable **Business** starter. Use the tool named above each block with the JSON object as its arguments. Read the result in `structuredContent` or parse the first text block as JSON. If a job is still running, [wait for its result](#wait-for-or-stop-a-call) before continuing.

First read the current project. Keep its `projectId` and `revision` together.

**Arguments for `studio_context`**

```json
{}
```

Find the split hero on the home page. Continue only for `status: "matched"`. If several sections match, use the returned choices to identify the right one and add its `nodeId` to the row. If none match, check the starter and the page.

**Arguments for `studio_read`**

```json
{ "operation": "find_section", "input": { "pageId": "/", "componentId": "hero.split" } }
```

Preview the heading. Replace `PROJECT_ID` and `7` with the values from the first call. Continue only if the result is `proposed`. Save its `proposal` and `proposalVersion`.

**Arguments for `studio_edit`**

```json
{
  "projectId": "PROJECT_ID",
  "revision": 7,
  "mode": "preview",
  "changes": [
    {
      "operation": "edit_page_fields",
      "input": {
        "rows": [
          { "pageId": "/", "componentId": "hero.split", "props": { "heading": "Book a studio visit in Kalk Bay" } }
        ]
      }
    }
  ]
}
```

Replace `PROPOSAL_ID` with the returned proposal ID. Check the structure at 390 CSS pixels. Omit `view` for a screenshot with the actual text and colours. For a closer look, pass the `target` from `find_section`.

**Arguments for `studio_look`**

```json
{ "proposal": "PROPOSAL_ID", "pageId": "/", "widths": [390], "view": "wireframe" }
```

Discard this test using the same ID and the exact version returned with the preview. Expect `discarded`. The saved heading and Undo history stay as they were. For a real change, review the current proposal with the author before choosing `apply`.

**Arguments for `studio_finish`**

```json
{ "proposal": "PROPOSAL_ID", "proposalVersion": 1, "action": "discard" }
```

For an approved proposal, use `action: "apply"` with the version you reviewed. If you already have the full preview report, add `brief: true` to avoid receiving the same details twice. A short confirmation includes `asPreviewed: true`, the proposal and version, the project revisions and the Undo step. Keep the original report, including `notChecked`. Studio repeats the full impact when another change had to be merged, a warning appeared or a requested render was incomplete. Check the status in every reply.

## Tools on the connection

| Tool                             | What it does                                                                            |
| -------------------------------- | --------------------------------------------------------------------------------------- |
| `studio_context`                 | Read the open project, selection, screen sizes, permissions and outstanding proposals   |
| `studio_find`, `studio_describe` | Find operations in ordinary language, then fetch up to 12 contracts together            |
| `studio_read`                    | Inspect the project, pinned feedback or a proposal                                      |
| `studio_edit`                    | Submit an ordered batch as one edit or hold it for review                               |
| `studio_look`                    | Get screenshots, labelled targets, wireframes and measurements                          |
| `studio_finish`                  | Apply or discard a proposal                                                             |
| `studio_act`                     | Open projects, select an element, manage notes and versions, export, use Git or publish |

To see just a few settings, send `studio_describe` a request such as `{"operations":["site.update"],"fields":["privacyConsent"]}`. Use `"fields":[]` to list top-level names and required fields. Each partial result has `inputFields` in place of `input`. It lists unknown names under `notFound` and keeps alternatives separate. Omit `fields` for the complete contract and usage notes.

The page list in `studio_context` is a sample. Follow `nextPages` with `studio_read` or request `read_project` with `{"sections":["pageIndex"],"pageQuery":"/rooms/"}`. Exact page IDs and routes come first. More results may match part of a title or route. Omit `pageQuery` for all ordinary pages in site order and pass each `nextOffset` as `offset`. Read collection entries separately. Runbooks can target a page outside the sample by exact ID or route.

Use `studio_read` with `find_section` to locate a component even inside a container or beyond a page summary. For example, send `{"pageId":"/rooms/","componentId":"faq.list","item":{"list":"items","field":"question"}}` to see FAQ item IDs. Set `nodeId` if the component repeats. Set `item.value` to a chosen ID or exact question. For more choices pass `nextOffset` as `offset`. Labels can be shortened. A `matched` result has a `target` for editing. Pass `proposal` on the read to check a draft.

The optional [runbook service](mcp/guidance.md) adds `studio_runbook`. You can follow the examples on this page without a service or a local model.

## Start with the selection

Read `structuredContent` or parse the first text block as JSON. Keep the `projectId` and `revision` from `studio_context` or a saved page read for each new edit. The ID belongs to one opening on that connection. Opening the same folder again gives a fresh ID. Pass it to project actions too. Operations that work without an open project, such as `create_project`, need neither field.

For a selected heading, use `editor.selected.target` and the field name in `editor.selected.text` with `set_text`. The address stays fixed if the author clicks elsewhere. For other content, run `search_site_content` through `studio_read`. When a long page list continues, pass `nextPages` to `studio_read`.

## Wait for or stop a call

When a call returns `running`, poll `check_job` through `studio_read` with the job ID on the same connection. If it says `waitingFor: "the user"`, ask the author to answer in Studio. With `queued: true`, an earlier change needs that answer.

To stop one job, even while it waits behind another change, send this to `studio_act` on the same connection.

**Arguments for `studio_act`**

```json
{ "operation": "cancel_job", "input": { "job": "JOB_ID" } }
```

`requested` tells you whether Studio sent a new stop request. Read `check_job` for the outcome. A completed change or draft stays in place. An export can stop while Studio is preparing the files. Once delivery starts, check the destination and the completed result. Canceling a poll only stops that wait. This also works with a job ID from `studio_runbook` or its preview.

For calls that accept a `key`, choose a unique value and repeat the identical call on the same connection to recover a reply. Studio keeps the last 200 completed keyed results. It refuses to repeat older keys. A connection accepts up to 10,000 distinct keys.

Studio accepts up to 16 active agents. After a connection drops, Studio keeps up to 16 interrupted sessions for up to ten minutes. The same running bridge can try to resume its session. A new session has a new project ID. The bridge rejects keys from an earlier session. After a restart or an uncertain outcome, inspect the project and the destination before deciding whether another call is needed.
