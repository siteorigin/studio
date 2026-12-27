# Inspect a rendered page

[MCP guide](../mcp.md)

Start with a [phone preview](../mcp.md#try-a-heading-at-phone-width). Choose the smallest view that answers your question. Request measurements when you need to compare the same target at several widths.

## Review the published layout across the site

Use `review_site_layout` to check every published page, archive and entry on phone, tablet and desktop. The tour follows the addresses in the editor, including a scheduled entry once its publication time arrives. A saved project is enough to run the checks. The operation does not visit a deployed site.

**Arguments for `studio_read`**

```json
{ "operation": "review_site_layout", "input": {} }
```

Read up to six pages per call. Use `limit` in the first call for smaller batches. For a runbook, omit `prepare.page`. For just one page, use `check_responsive` instead. While `remaining` is positive, send the whole `next` object as `input` with the same operation and proposal. Start over if the version or publication changes. Choose `scheme` for a specific palette on a site with two.

For an open proposal, replace `PROPOSAL_ID` with its ID. Compare with the version the proposal started from. With `details: true`, Studio includes the measured changes on each page in the same call.

**Arguments for `studio_read`**

```json
{ "operation": "review_site_layout", "proposal": "PROPOSAL_ID", "input": { "compare": "saved", "details": true } }
```

- Check `batchComplete` and `review` in **every** reply. Read `error` and `gaps` for missing evidence. A complete measurement can still have findings.
- With `details: true`, read `details` on each page with findings. If the page has `nextOffset` (even zero), call `check_responsive` with that `pageId` and `offset`, keeping the same scheme, proposal and comparison. For a page that entered publication, omit `compare`. Finish following the batch’s `next` separately.
- Without `details`, the numbers in each example’s `pages` start at one in this batch. An identical warning on a shared element can point to several pages. `at` identifies the sample width. Use `studio_look` with the page ID and `target` to see it. A `match` such as `container` names a surrounding element.
- For more than the examples, call `check_responsive` with the same `pageId`, `scheme` and proposal. Use the same `compare` to see changes. Omit it to see all current findings, including those counted in `unchanged`. `more` counts findings or changes left out of the examples for that page.
- `was` identifies the previous address. `publication` marks a document that entered or left the published set. A different page at an old address is a new document. Check `removed` and `fewerChecks` by eye. A control may be hidden or gone.
- Check [keyboard navigation](#visitor-routes-and-keyboard-navigation) and review content separately. The tour checks clipping, overlap, overflow, image loading, text contrast and phone tap targets.

## Read a picture

`studio_look` accepts a page ID, an entry ID (including a draft with its own page) or a public route such as `/notes/page/2/`. It defaults to the open page at 1280 and 390 CSS pixels. Set `scheme` to check a particular palette on a site that has both.

### Reading order

- To work without pictures, read `inspect_outline` at one `viewport`. It returns Chromium’s accessible names and roles in reading order, including heading levels, controls and links. Filter with `group` and continue with `offset` from `nextOffset`. Keep the page, width and proposal fixed. A `target` identifies the element. A `container` describes its surroundings and can cover other elements too. Use `area` to see one exact box.
- To see only the differences in reading order, add `compare` to `inspect_outline`. For example, use `{ pageId: "/", group: "links", viewport: 390, openDisclosure: "Menu", compare: { viewport: "desktop" } }` to check the expanded phone links against the desktop ones. Use `compare: "rest"` to show what opening the menu reveals, or `compare: "saved"` on a proposal to check against its starting revision. A rename or move appears as a removal and an addition. Follow `nextOffset` for more changes. To locate one, pass the change’s `offset` in a regular outline request for that side and group. Comparisons cover up to 600 items per side, including full accessible names and the public parts of link destinations. Check visual order separately.

### Visitor routes and keyboard navigation

- To check a visitor’s route through the site, call `studio_read` with `operation: "check_journey"`, an optional proposal and `input: { pageId: "/", viewport: 390, steps: [{ name: "Contact", openDisclosure: "Menu", to: "/contact/" }], heading: "Get in touch", controls: [{ name: "Email", role: "textbox", required: true }, "Send"] }`. Each of up to four steps checks a native link and, when supplied, a native disclosure at rest. Get names and one-based occurrences from `inspect_outline` at that width. The result gives Tab positions, the first place the path is blocked, or an incomplete check. Only plain local paths to public pages qualify. With `controls`, `arrival.formIssues` names any forms Project health flags on the destination. A finding applies to that page and may concern another form. Review these findings even if all controls are reachable. Test clicks, scripts, form submission and live redirects separately in a browser.
- To inspect native keyboard navigation, add `order: "tab"` to `inspect_outline`. In a disposable preview, Studio pauses page scripts and presses Tab in Chromium without activating controls. Use `{ pageId: "/", viewport: 390, order: "tab", group: "links", openDisclosure: "Menu", compare: "reading" }` to see which links differ from their reading order on that same page. Repeat with `group: "controls"`. A disabled button or an unselected radio can be skipped by design. The result counts Tab stops before group filtering. Omit `control` when tracing Tab.
- To inspect a stop with `studio_look`, use its original name and occurrence in reading order. If `controlAtRest` is present, use that name and occurrence instead. A null value means no matching name was available before pressing Tab. Use a crop or inspect the surrounding element. Embedded documents, pages that start on a focused control and walks over 200 stops need a browser check. Verify site keyboard handlers and activation separately.

### Computed styles and text wrapping

- To confirm the styles Chromium resolved, use `inspect_layout` with `refs` and `computed: true`. Look for `computed` in the first three elements of each target. Use the same width, scheme and proposal with `inspect_styles` to trace Studio’s winning rule. A font family lists the CSS stack, and a transparent background can show a parent’s color or image.
- To see which responsive findings changed, send `studio_read` the proposal, `operation: "check_responsive"` and `input: { pageId, compare: "saved" }`. Studio uses the proposal’s starting revision and the same palette on both sides. `added`, `removed`, `changed` and `unchanged` count groups at the widths marked `compared`. Each change shows its measurements by width. Follow `nextOffset` for more. The same element can move between widths or have more occurrences. When Studio cannot identify an element, its words can distinguish the groups. Renaming or hiding it can remove a warning. Check `fewerChecks` and the actual page before calling it fixed. If `complete` is false, inspect each skipped width’s `before` and `after` details. Omit `compare` to see the full proposal report.
- To compare specific CSS values across widths or against a saved revision, use `compare_layout` with up to eight `styles`, for example `["fontSize", "lineHeight", "letterSpacing"]` or `["display", "gridTemplateColumns", "columnGap"]`. A target’s `styleIds` follow its boxes in DOM order. Look the IDs up in `styleSets` in this reply. `beforeStyleIds` appears when a proposal differs. `stylesChanged` compares only the requested properties. Null means a missing, inapplicable or truncated value or an incomplete comparison. Grid and flex properties need the corresponding container. The browser can resolve a style even for a hidden element. Check the box to see whether it shows.
- To see how a heading wraps, use `compare_layout` with a heading ref, `widths: [390, 767, 768, 1280]` and `text: true`. For a proposal add `compare: "saved"`. Each target’s `text` follows its boxes in DOM order. The same measurements appear as `textFlow` with `inspect_layout` and `computed: true`. Each width in `widths` spans an occupied line of text in rounded CSS pixels before clipping. `lastLineWords` counts words ending on the last occupied line. A short line with one word can merit a closer look. Check the crop with `studio_look`.
- `changedRefs` compares boxes alone. `textChanged` compares the line measurements and `beforeText` gives the earlier ones when different. A null value means unavailable. Use a short horizontal paragraph or heading, ideally a single match. Studio checks up to three matches per target, 1,024 characters and 32 occupied lines. Check complex layouts, generated content, clipping and word choice separately.

### Menus and disclosures

- To see a phone menu or FAQ answer, use `inspect_outline` with `group: "controls"`. Copy the name of a `disclosure` to `openDisclosure` on `studio_look` or `inspect_outline` at the same width. For a repeated name, use `openDisclosure: { name: "What time does the session start?", occurrence: 2 }`. Copy the occurrence from the resting outline. It counts links and controls together in reading order, including those skipped by Tab. This opens one native `details` element on an isolated preview. Omit `measure` because a separate layout pass would see the page in its initial state. The next call starts fresh.
- To read a single answer, give `studio_look` the same `openDisclosure` and `area: "disclosure"`. This frames the whole open panel with 12 CSS pixels around it. Set `padding: 0` for the exact box. Add `compare: true` and `baseline: "rest"` to see the same coordinates before opening, even when the answer moves everything below it. To see hover inside the panel, add `control`. Studio then keeps the panel open on both sides.
- To follow the same FAQ item after renaming or reordering, pass its `edit_list` target with `itemId` and `openDisclosure: true` to `studio_look`. Add `field: "answer"` to that target to see only the expanded answer. Studio checks the item's own marked disclosure in each version. When an item contains several questions, use the exact name and occurrence in each version instead.

### Links, focus and control states

- To review a link or control's CSS, pass `control: { name: "Join", state: "hover" }` or use `state: "focus-visible"` on `studio_look` or `inspect_outline`. Copy the exact name and any one-based `occurrence` from the outline at the same width. It counts links and controls together in reading order. You can combine this with `openDisclosure` to preview a link inside an open menu. Omit `measure`. The default picture includes the styled control, while an explicit crop can show an effect elsewhere on the page. The preview forces CSS styles without moving the pointer or keyboard focus. Test actual keyboard navigation and event handlers in a browser.
- To zoom in on a named control, use `area: "control"` with `control`. This includes 12 CSS pixels around the control for its focus ring. Set `padding: 0` for the exact box. With `baseline: "rest"` and `compare: true`, the resting image uses the same coordinates. Omit `area` to check for changes elsewhere, such as a photograph that appears when a link is hovered.
- For a text-only check of a focus ring, add `baseline: "rest"` and `compare: "summary"` to the styled picture request. If the whole page changes, `compared.outsideControlPixels` counts changed pixels outside the styled `picture.control.area`, including shadows, focus rings and nearby content. An `identical` comparison has no changes. A crop, wireframe or comparison without pixel counts cannot establish this. Reuse `changedArea` as `area` with `compare: true` for a close-up. Both pictures use the same saved or proposed version. With a control in a disclosure, the disclosure stays open on both sides. With just `openDisclosure`, the baseline is the initial page. Without `baseline`, a comparison requires a proposal and compares it with its starting revision.
- To see just the differences in one call, use `compare: "changes"` in the page view. Each changed width returns two close-ups, current first, with up to 24 CSS pixels of context. `comparedBounds` gives the area checked and `bounds` the part shown. The default check covers the full page, including below the fold. An explicit crop limits both the check and the pictures. Identical widths return text only. On long pages the comparison runs in strips. If the changed area itself exceeds six million pixels, ask for a summary and choose a smaller band, target or area.

### Labels, crops and comparison images

- Use `view: "annotated"` for numbered screenshots or `view: "wireframe"` for the layout alone. Add `labels: false` for a clean wireframe. Numbers are local to the reply. Reuse the corresponding `legend[].target` for a crop, as an `inspect_layout` reference, or with `show_in_editor` to select the saved element for the author. Keep any `partId` and `itemId` to identify one item.
- Choose one crop per call. Use `target` with optional `padding`, an `area` with `x`, `y`, `width` and `height` measured from the page's top left, or `from` and `height`. The default picture shows the first 1800 CSS pixels. Use `height: "full"` for up to 16,384 pixels or request slices of a taller page.
- To isolate one marked text field of a local list, use `{ owner, nodeId, itemId, field: "title" }` in `studio_look.target` or `compare_layout.refs`. Use the key from `edit_list`. Omit `partId`. This targets the text even if one style controls the entire column. A field without a visible marker has no measurable crop. The read does not grant per-item styling.
- Reuse a list edit’s `target` with `nodeId` and `itemId` to frame the visible parts and text marked for that row. This works even if the component groups or reorders its items. Add `padding` to see the surrounding space. A part with `partId` alone includes all visible matches. To see one copy of a repeated part, give both IDs. For rows without visible markers, choose an area or the whole section.
- Each `picture.image` counts from one among the image blocks. `picture.bounds` is in page CSS pixels. The returned image may be smaller. The measurements cover the whole page even for a crop. Set `measure: false` to skip them.
- A comparison uses the proposal's starting revision. Ordinary and annotated screenshots compare the whole page unless a crop is requested. A crop compares its pixels and position. Wireframes compare the visible layout. Read each view's `compared` result and pass any `changedArea` back as `area` to inspect it.

To hand a saved selection back, call `show_in_editor` through `studio_act` with its `target`. The default opens the Inspector. Set `panel: "assistant"` to open chat with the element selected. The author keeps their existing draft and choice of Ask or Edit. No message is sent. Check `shows.panel` and `shows.selected` for the result.
