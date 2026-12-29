# Use a runbook

[MCP guide](../mcp.md)

A runbook can suggest operations and values for a task. Check its scope on the open project and review a preview before applying an edit. The [local tools](../mcp.md#tools-on-the-connection) work independently.

## Optional guidance

To use a trusted runbook service, set `SITEORIGIN_RUNBOOK_URL` to its full HTTPS endpoint and `SITEORIGIN_RUNBOOK_TOKEN` to its bearer credential in the bridge's private environment. Keep the credential out of project files. HTTP is accepted for loopback development. These requests go directly to the local service. Use a 32 to 256 character bearer token without the `Bearer` prefix. Restart the bridge. Without both settings the eight local tools work as usual. With a missing or invalid setting the bridge reports the setting name on stderr. During use, `unavailable` includes a next step for an HTTP failure, invalid response or timeout. Use `studio_find` to continue locally.

The additional `studio_runbook` tool sends the supplied `task` (up to 500 characters total) and lookup flags for local help, title search, browsing or a list of edits to that service. Describe the job in general terms and keep private data out of the task. Set `local` to true only when the author wants on-device help and `can.localAssistant.ready` is true. The bridge attaches no project files, screenshots or context.

If preparation or opening a preview returns `running`, call `studio_read` with `{"operation":"check_job","input":{"job":"JOB_ID"}}` on the same bridge until the review or draft arrives. The bridge follows each step of the original request. Don’t repeat the edit. It keeps up to eight completed runbook jobs for five minutes or until disconnection. If the result expired, check `studio_context` for an open draft first.

### Find and combine tasks

A single lookup that returns `unavailable` can include up to four nearby titles in `choices`. Studio has prepared no steps. Review the whole goal and whether it inspects or edits. To use a matching title, send its exact `goal` as the new task and repeat any local preparation with current project values. A title alone never grants approval.

For nearby titles, try `{"task":"Check pricing on phones","search":true}`. Use one generic task and omit `local` and `prepare`. Results include up to four choices. Each has a `goal` and an `effect` of `inspect` or `edit`. A result can be related without covering what the author asked for. If one goal fits the entire request, pass its exact wording as `task` in another call without `search`. Otherwise use `studio_find`.

If you are unsure which words to search for, ask `studio_runbook` for `{"browse":true}`. Read the returned `topics` and choose one by sending `{"browse":true,"task":"<exact topic>"}`. Repeat with a narrower topic if needed. You can go straight to a topic you have already seen. A topic lists up to 16 titles. Use a separate request with the exact `goal` as `task`, omitting `browse`, only when it covers the entire job. Each browse is a lookup. Omit `search`, `local` and all project data. The editor can stay closed. For a simple edit with a known operation, use it directly.

The bridge labels service suggestions with `guidanceSource`. These include goals, verification notes, hints and suggested steps. Only the author can grant approval. The bridge accepts a limited set of suggested inspections. Use Studio directly for network searches, web pages and file imports. Check the goal, look up operation contracts locally and replace each `$value` with a value the user supplied or an ID from a fresh read. On `unavailable` or a scope mismatch, continue with `studio_find`.

To request several changes to the same target, `task` can be an array such as `["Change a pricing plan’s price", "Change a pricing plan’s badge"]`. Keep two to four tasks within 500 characters in total. Check the combined goal and every field. If using a prepared ID, repeat the tasks in the same order. A service may decline a group. In that case look up the individual changes and review the whole batch before saving.

### Prepare against this project

To have the bridge prepare the steps, add `prepare` with `projectId`, `revision`, an optional `page` ID or route (with or without the final slash), and any `values` keyed without the dollar sign. These fields stay on this computer. Studio looks up the current operations, resolves a unique placement on the chosen page and checks supported edits on a disposable copy. A page limits the proposed edits to that page. Use `values.node` for a particular section and `values.item` for one list item by ID or exact label. If a field is missing, `needs_input` names it. Run a local copy draft separately when requested.

Studio supplies `page` and `selection`. When a page is chosen it also supplies `route` and `owner`. For a matched section it fills `target`, `ref`, `section` and `definition`. Leave these names out of `values` in those contexts. A `$heading` target refers to the heading on that section. As a text value, `$heading` accepts the caller’s words.

For a `compare_layout` step about a selected element, use `pageId: "$page"` and `refs: ["$selection"]`. Studio fills both from the editor and keeps the selected part or list item. You can pin the exact target locally with `prepare.values.selection`. A click elsewhere during lookup, a different page or a mismatched target stops preparation. Request a fresh check after changing the selection. For example, add `widths: [390, 767, 768, 1280]` and `spacing: "vertical"` to see padding, margins and the space to nearby boxes.

For ordinary edits, `sources` follows the order of the proposed changes. Each `inputs` map uses JSON pointers into that change’s input. For example, `"/props/heading": "$title"` means the heading came from `values.title`. The other origins are `studio` for a resolved address and `service` for a guide constant. Check `unusedValues` and each source’s `review` pointers and `siteWide` flag against the request. A service value can be a title, link or shared setting. Check before previewing.

A prepared edit can include `suggestedChecks`. Studio has not run those steps. Each `afterChanges` count puts the step in order. A zero means before the edit. For a visual check after a change, request the draft and pass its proposal ID. Compare these results with `checked`, which reports the checks Studio ran on its temporary copy.

### Special cases

If a guide requires a blank project, omit `page`. Studio checks the theme, the empty home page, collections and pending proposals. Supply a distinct address for each new page. Use any `hints` with `needs_input` to understand which local values the guide needs. The author provides the content and contact details. Look up imported images with `search_assets`.

For a guide that reviews an open draft, choose its ID from `studio_context` and supply it in `prepare.values.proposal`. Only the caller can choose the proposal. Check the returned `projectId`, `revision`, `proposal` and `proposalVersion` against the intended draft before following the steps and again on each result. A prepared `studio_read` step carries `proposal` alongside `operation` and `input`. For `studio_look` it is already in the step’s input. If a version changes, prepare again. Review and editing are separate requests.

For a custom code review, keep identifiers, search text and source hashes in `prepare.values`. Use a generic task description. Developer mode must be on for `read_source`. Preparation checks the arguments and returns the steps for you to run locally. Read the saved and proposed results separately and continue a search with the hash from that same version. Plan any edits after review.

### Review the result

Check the returned scope and any `review` findings. No proposal has been opened. For a page change with potentially wider reach, such as a description shown in page lists, `prepare.reviewShared: true` explicitly lifts the page limit for review. Keep that limit when asked to preserve other pages. When the request fits, send the returned `preview` object to `studio_edit` and review the result before saving. Read the proposal for new page and section IDs. The disposable check identifies new pages by route.

To measure the layout as part of that check, pass up to three page IDs or routes in `prepare.render`, for example `["/", "/visit/"]`. These stay local. Studio measures the changed copy at phone, tablet and desktop widths. Check `rendered.complete`, `rendered.review` and each page’s findings. For a device batch these measurements wait for the explicit draft preview. Read-only guides and unchanged edits have no changed copy to measure. Inspect the design separately with `studio_look`. Use `check_responsive` on the proposal for the full report.

Without a runbook, pass the same `render` array directly to `studio_edit` with explicit mode `check` or `preview`. A check discards the working copy. A preview keeps it for further review. Neither saves the edit.

To check a template you already have without calling a service, use `studio_read` with `prepare_guide`. Supply the `task`, `prepare` and a `template` containing the goal, steps, verification advice and any placement description. This works offline. Keep the same scope when resuming and omit `template` for that follow-up.

### Reuse a plan

For a long direct batch, set `prepare.reuse` to `true`. Studio can keep up to eight plans of at most 256 KiB each in this connection’s memory for five minutes. If a response includes `prepared`, repeat the same task, project, revision, page, shared review setting and local preference with that ID in `prepare.reuse`. Supply just the missing or corrected values. When Studio asks for a missing page, put its exact ID or route in `prepare.page`. If a rejected list row returns the same `prepared` ID, correct the row and repeat `fill` with every requested field. The original time limit still applies. Corrections keep the requested render checks unless you supply a new `render` list. Each key replaces the whole value, including a list. Studio rechecks the plan locally. A retry consumes the previous ID.

When `preview.changes` is a short reference, review the full `changes` alongside it. For pinned feedback, Studio shows the exact fields in `revisions`. For an exact batch of caller-supplied page fields, check the `operation` and `rowCount` against your list. Send the exact `preview` to `studio_edit` once. No other session, mode or scope can use it. A stopped connection, expired reference or newer revision calls for a fresh `studio_context` and preparation. Live selection and model requests always use explicit inputs.

## Check known fields together

If you know the [fields and components](content.md#change-known-fields-on-several-pages), you can send the batch directly to `studio_edit`. For a checked plan, ask for “Prepare a batch of mixed page fields” and give the same rows in `prepare.values.rows`. Each row includes its own page. A guide for this job can request only `{"rows":"$rows"}` in a single `edit_page_fields` step. Studio binds the list locally. If any match is missing or ambiguous, check `unresolved` and resend all rows together with the corrections.

With `reuse: true`, a ready plan can report `operation: "edit_page_fields"` and `rowCount` when the rows match your input exactly. Review the affected pages and the measurements before opening the preview. A warning brings back the full changes. Include `prepare.page` for a one-page limit. If the author explicitly wants to review wider effects, omit `prepare.page` and set `prepare.reviewShared` to true. Read those changes in full.

## Review a client change list

For two to eight independent page edits, give `studio_runbook` one generic task per row (500 characters total). Pair each with a page ID or route in `prepare.targets`, in the same order. Omit the top-level `prepare.page` and `prepare.values`. The bridge sends the generic tasks and lookup flags to the service. It keeps the project, pages, measurements and field values local.

For example, a pottery studio wants to change the price of a class and the search title of a different page. Read `studio_context` first. Substitute the current project ID and revision and check both routes.

**Arguments for `studio_runbook`**

```json
{
  "task": ["Change the price of one plan", "Set the search title of a page"],
  "prepare": {
    "projectId": "PROJECT_ID",
    "revision": 17,
    "targets": [{"page": "/workshops/"}, {"page": "/about/"}],
    "reuse": true,
    "render": ["/workshops/", "/about/"]
  }
}
```

A `needs_input` result lists the missing fields by row, starting at 1. Check each goal. If the bridge returned a `prepared` ID, use it on the same connection to fill only those fields. This call stays local. If you already know the fields, put the same values directly in each target's `values` in the first call.

Replace the sample `r_` reference with the exact value returned on this connection.

**Arguments for `studio_runbook`**

```json
{
  "fill": {
    "prepared": "r_AAAAAAAAAAAAAAAAAAAAAA",
    "rows": {
      "1": {"item": "Wheel lesson", "text": "£39"},
      "2": {"title": "Meet the potters at the dairy"}
    }
  }
}
```

When the result includes `unmatched`, those task numbers do not fit a change list. No row has been prepared. Look up each unresolved task separately with `search: true` or `studio_find`. Recheck the goals before retrying the complete list.

If a page repeats a section, `needs_input` can ask for `node` and list up to eight choices in `sections` in page order. Headings can be shortened. Check `read_page` when `moreSections` is present and use `inspect_element` for the complete text. Choose the matching section ID or ask the author. Studio checks supplied current text against the full value even after you choose the ID.

Studio resolves the list item against the whole list and checks the combined edit on one disposable copy. It stops if a target is ambiguous, two rows write the same field or an effect reaches other pages without `reviewShared`. For a different section or item, start a new request. No change list needs a model.

Review all returned goals, resolved changes, affected pages and render findings. Send the exact `preview` to `studio_edit`. For a phone screenshot before saving, call `studio_look` with `{"proposal":"PROPOSAL_ID","pageId":"/workshops/","widths":[390]}`, substituting the returned ID. Stop there if the author wants to decide. Use `studio_finish` with the proposal ID and version to apply or discard the group. Applying the list creates one Undo step.
