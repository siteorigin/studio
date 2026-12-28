# Refine the layout and components

[MCP guide](../mcp.md)

Test a change on a draft, inspect the affected widths, then check the other places that share the component. Use [visual inspection](inspection.md) for close-ups and measurements.

## Build a page and retry a section

Check the address first. The page list in `studio_context` may be incomplete. Use `studio_read` with `read_project` and `{"sections":["pageIndex"],"pageQuery":"/saturdays/"}`. If the address already belongs to a page, `upsert_page_with_sections` updates that page. Ask the author before using an occupied address for different content.

Use `search_components` and `read_component` to confirm what the active theme offers. This Foundation example puts copy under each section’s `props`. Replace the project ID and revision with the ones Studio returned.

**Arguments for `studio_edit`**

```json
{
  "projectId": "<projectId>",
  "revision": 3,
  "mode": "preview",
  "changes": [
    {
      "operation": "upsert_page_with_sections",
      "input": {
        "slug": "saturdays",
        "title": "Weekend groups",
        "sections": [
          { "componentId": "intro.page", "props": { "heading": "A visit to the print room" } },
          {
            "componentId": "content.text",
            "props": { "heading": "Saturday tours", "body": "Meet your guide at the press at 10:30." }
          }
        ]
      }
    }
  ]
}
```

If Studio rejects a preview and offers `repair: true`, send the corrected sections on the same connection. Indexes start at zero. For a problem in `sections[1]`, replace the operation input with the following object. Include all the fields you want in that section. Studio keeps the first section and page title from the rejected draft.

**Input for `upsert_page_with_sections`**

```json
{
  "slug": "saturdays",
  "repair": true,
  "sections": [
    {
      "index": 1,
      "componentId": "content.text",
      "props": { "heading": "Saturday tours", "body": "Meet your guide at the press at 10:30." }
    }
  ]
}
```

A check with `mode: "check"` discards its draft. Send the complete corrected page or component after a failed check. If the author has changed the page since a rejected preview, reread it and prepare a fresh edit that preserves their work.

On success, inspect the proposed page with `studio_look` at phone and desktop widths. Confirm its address, text, links and navigation. Use `studio_finish` with the current proposal ID and version to apply or discard it.

## Preview a phone layout

For a quick structural check without keeping a proposal, send `studio_edit` with `mode: "check"` at the current revision. A successful check reports affected pages and new problems. It runs on a disposable copy, declines changes that need a live project or a decision, and leaves Undo untouched. Use `mode: "preview"` to inspect the result visually or work with a copy draft.

Find the pricing section with `read_page` and its columns control with `inspect_element`. Use `inspect_styles` to see which rule wins at a given width. Check who else uses a design with `find_references`, passing one of `definitionId`, `tokenId`, `presetId` or `assetId`. To see a library image before placing it, use `view_asset` with its `assetId`.

Send this shape to `studio_edit`, substituting the IDs and revision from Studio.

**Arguments for `studio_edit`**

```json
{
  "projectId": "<projectId>",
  "revision": 3,
  "mode": "preview",
  "onlyPages": ["pg_pricing"],
  "changes": [
    {
      "operation": "style_element",
      "input": {
        "target": { "pageId": "pg_pricing", "nodeId": "n_prices", "partId": "grid" },
        "scope": "phone",
        "styles": [{ "property": "columns", "value": 1 }]
      }
    }
  ]
}
```

For card positions, pass the proposal to `studio_read`. Use the repeated part from `inspect_element`. A single measurement covers the requested widths in both snapshots.

**Arguments for `studio_read`**

```json
{
  "operation": "compare_layout",
  "proposal": "<proposal>",
  "input": {
    "pageId": "pg_pricing",
    "widths": [390, 767, 768, 1440],
    "compare": "saved",
    "refs": [{ "owner": { "kind": "page", "id": "pg_pricing" }, "nodeId": "n_prices", "partId": "plan" }]
  }
}
```

Each view reports the document size and one list of boxes per ref. The numbers in `changedRefs` start at 1 and refer to the input order. A changed target includes `before` from the proposal’s starting revision. Compare x positions and widths to check for one column, then check that each card starts below the previous one. A null box marks a hidden match. An empty list means the marker was absent. For an item that might move within the list, use its `itemId` with the placement. Omit `partId` to include all its visible parts and text in one box.

Omit `compare` to measure one snapshot, including a brand new section. Use `inspect_layout` for spacing and computed styles at one exact width or preset. To check appearance, pass the proposal to `studio_look` with `pageId`, `compare: true` and the same `widths`. Check the measured widths, failures and any stale notice before describing the result.

To revise the proposal, give `studio_edit` the `proposal` and `proposalVersion` instead of the saved revision. A successful extension advances the version. After review, send `studio_finish` the pair just reviewed and the user's choice of `apply` or `discard`.

In Developer mode, `read_generated_css` reads the stylesheet the generator produces for the saved project or a proposal. Choose `sheet` from `tokens`, `theme`, `components`, `site`, `global` or `route`. For a route, also pass `pageId`. A page, article or archive can have no separate rules. In that case check the shared sheets. Use `find` for a literal selector or value. Pass `nextOffset` as `offset` and keep the returned `hash` to continue searching or reading the same file.

## Find the words a component shares

Use `studio_read` with the saved design or add a `proposal` ID for an unsaved version. Supply a placement’s node ID when the wording on one page differs from the shared design.

**Arguments for `studio_read`**

```json
{
  "operation": "read_component",
  "input": {
    "definitionId": "<project definition ID>",
    "structure": true,
    "section": "text",
    "placement": "<instance node ID>"
  }
}
```

`structure.nodes` lists the design’s own text and button labels in document order. Use `structure.next` as `offset` until it is null. Nested components have their own designs. A repeat lists its binding once. This is the stored structure. Check a rendered preview for visibility and visual order.

- A plain `text` value without a binding is shared by every placement. On a managed project component use `node.setContent` with the component owner, `nodeId`, `field` and the new `value`.
- With `binding.$prop`, `text` is the default. Editing the component may affect several layers and placements. `uses` counts matching text layers when there is more than one. A placement with an `override` keeps that choice. Edit the placement’s property for a change to just that instance.
- An `excerpt` is shortened or flattened. Read the full field before replacing it. Edit repeated words on the source item. Use the usual component contract for code components.

## Check a component before placing it

Pass a proposal ID to `studio_read` with `inspect_component` and the component ID from the edit. This also works for components that have no placements.

**Arguments for `studio_read`**

```json
{
  "operation": "inspect_component",
  "proposal": "<proposal>",
  "input": { "definitionId": "<definitionId>" }
}
```

The check renders the proposed design at 390 and 1280 pixels with sample content and variant choices. A finding's `at.nodeId` identifies a node inside the design. For an existing placement, use its `owner` and `nodeId` together in place of `definitionId` to include its content. Follow `next.offset` if present, keeping the same proposal version. Report incomplete checks. After extending a proposal, check the new version from the beginning. Use `inspect_layout` to see how the component fits with its neighbors on a page.

For a managed design, add `"suggestRepairs": true` beside `definitionId` on the first check. Studio tests phone fixes on a temporary copy. Set `suggestRepairs` to `"width"` to focus on overflow, including a minimum width that exceeds the phone screen, or `"contrast"` to try only a text color change. Studio uses the same cases and checks at both widths. A `repair` gives the changes tested together, the number of measurements and the remaining phone findings. When the original defect is present on desktop too, `desktopUnchanged` means it remains there. Review the proposal on the pages that use the design. If Studio cannot verify a fix, use the findings to investigate.

Review `repair.changes` against the request. To try them, pass the changes to `studio_edit` in a preview. For an existing proposal include its ID and current version. Check the new preview and the pages that use the design before saving. An isolated component check cannot tell you whether its surroundings still work.

## Preview a custom component in place

With Developer mode on, describe `component.createCode` and `node.insert`. In a single `studio_edit` preview, give the component a fresh `definitionId` such as `code.print-schedule-x3j9p`, then use it in each placement. Start with `code.`, use a lowercase slug and end with a hyphen and five lowercase letters or digits. If you omit the ID, use the assigned ID from the result in a later edit.

Give each placement a distinct `newNodeId` such as `n_schedule`. The `n_` prefix takes 4 to 32 lowercase letters or digits. Use its owner and node ID with `studio_look` to check the proposal at phone and desktop widths. You can revise the proposed source with `read_source` and `apply_source_patch` before saving. Discarding the proposal leaves the project unchanged. Applying it makes the shared source and all placements one Undo step.

For a focused fix, call `read_source` with `definitionId` and `find` set to an exact string like `min-height:`. Each match has a line, column and the nearby source text. Clipped edges are marked separately. `total` counts non-overlapping matches. Continue with the same query, the returned `hash` and `nextOffset` as `offset`. Use `startLine` and `endLine` without `find` for more context. Include line 1 to read editable properties.

Send `apply_source_patch` with `definitionId`, `expectedHash` and `edits` containing a unique `find` and its `replace`. The revision belongs on `studio_edit` once for the whole batch. Inspect every affected placement, including those on other pages.
