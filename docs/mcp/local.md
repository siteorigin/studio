# Use the local assistant

[MCP guide](../mcp.md)

The [copy check](#check-copy-before-spending-a-model-call) works with or without a model. For **Input**, put the object in the named operation’s `input`. For **Arguments**, send the whole object to the named tool.

## Ask for local help

The ordinary editing loop works without a second model. If `studio_context` reports `can.localAssistant.ready`, an agent can ask the active Studio One model for advice or a single draft. Use `studio_read` with `operation: "ask_local_assistant"`. Pass the reported `model` in the input to require that model. A `proposal` on the read selects its version of the text.

- For advice, supply a `question` and optionally a `target`. The model gets the site name, description, language, page title where available and editable text at that target.
- To draft, include the `target` and a `field` from `editor.selected.text` or `inspect_element`. Only that field's words and your question go into the request. Include any facts the new words need. The model can suggest text alone. Studio fixes the operation, target and field.
- For `kind: "draft"`, check the wording, facts and length before passing `changes: [reply.suggestion]` to `studio_edit` with `mode: "preview"`. If the figures differ, Studio returns the words as advice with a warning and leaves out the edit. A reply with `kind: "unchanged"` offers no edit. For an unavailable model, continue the task directly.

This read runs on the device without tools, account routing or downloads. It leaves the project and the author's conversations alone. The calling agent receives the answer and may use an online provider.

## Check copy before spending a model call

For a few articles, supply `entries` with up to twelve published entry IDs or routes in the requested order. Studio checks the whole list for drafts, duplicates and ordinary pages before returning even the first window. Use `collectionId` for an entire collection or `pages` for a mixture of pages and articles. Supply just one selector. For a runbook asking for selected entries, keep the list in `prepare.values.entries`. A prepared batch can take new answers for the inspected items. Changing the list, order, filter or offset needs a fresh inspection.

Use `studio_read` with operation `inspect_copy_batch` and put a `draft_site_copy` input under `request`. The result gives eligible item IDs, skip reasons and any next offset. It works without a local model and leaves the site and proposals alone. Use `sources: true` for the text or, with `verbatim: true`, complete candidate sentences.

`limit` sets the maximum item count. Long sources can make a window smaller so that the entire set of choices remains readable during review. Even when you name `pages` or `fields`, follow `nextOffset` by passing it as `offset` on the same request. Finish the current batch, check the revision and inspect the next batch before choosing answers. Copy the full `item` ID. It identifies the target and source within this window.

Verbatim selection normally checks the first 3,000 characters. To find a phrase later in an article, include `contains` in the request, or `prepare.values.contains` for a runbook. Studio looks for the literal phrase locally, ignoring case, in the first 60,000 characters. Both paths offer up to 18 complete statements and 3,000 characters per item. If `shortenedSource` is true, narrow the phrase or read the original. A missing answer can mean the search stopped early. Keep the same filter when supplying sentence numbers.

For an overview, use `acrossArticle: true` with verbatim excerpts. Studio takes up to eight distinct statements spread across the article in reading order, including the first and last eligible statements. Up to two places favour sentences with distinctive words from the headline. A paraphrase can be missed. It skips articles over 60,000 characters. Omit `contains` and `onlyMatch`. When `shortenedSource` is true, other eligible sentences were left out. Read the original for context before choosing a quotation.

**Arguments for `studio_read`**

```json
{
  "operation": "inspect_copy_batch",
  "input": {
    "request": { "task": "excerpts", "entries": ["en_open_day"], "verbatim": true, "acrossArticle": true },
    "sources": true
  }
}
```

For `task: "quotes"`, repeat `acrossArticle: true` and copy the `sample` string from each returned item into its pick alongside `id` and `sentence`. Studio checks that the same choices are still available. Alternatively send `replacements` to `inspect_copy_batch` with the same request and item IDs. A runbook for verbatim excerpts takes `prepare.values.acrossArticle: true` whether the client or the optional device model chooses. The model receives only the sampled choices and the title for a general quotation.

`overLimit.count` tells you how many matching statements were too long. `overLimit.shortest` gives the length of the shortest one. If the field permits, raise `maxCharacters` to at least that value and inspect again. Use the new sentence numbers.

For exact quotations without a model, use `draft_site_copy` with `task: "quotes"` and `field: "excerpt"` or `"description"`. Choose by document ID and sentence number from the verbatim inspection. Include only documents to change. Keep the same project, revision, field, filter, length limit and existing-text setting.

**Input for `draft_site_copy`**

```json
{ "task": "quotes", "field": "excerpt", "picks": [{ "id": "en_open_day", "sentence": 2 }] }
```

Studio refuses the entire selection if a document or sentence is unavailable. Check the exact words before saving. This preview numbers items in the order of `picks`. Use those new item numbers for corrections on its proposal. Studio checks the source again if you extend the proposal or the author edits the site before you save. An extension that invalidates a draft leaves the last reviewed version intact. Replace both the source and the dependent text together, or start again with the new source.

To supply your own wording, repeat the inspection with `replacements` containing one `{ item, text }` per eligible item, or `{ item, sentence }` for verbatim choices. Sentence numbers start at one. Keep the same limits, filters and offset. Review the returned changes, then pass them to `studio_edit` in preview mode with each `fromCopy` reference intact. Studio rechecks the source when preparing the edit and when applying a proposal alongside newer work. If the source or window changed, inspect again. For a prepared runbook put the answers under `prepare.values.replacements` and continue a longer batch with `prepare.values.offset`.

If no answer fits a field, supply `{ item, skip: true }` for it. Studio leaves it alone and includes its ID in `omitted`. Check that list before calling the job complete.

For verbatim excerpts or search descriptions, omit `prepare.values.instruction` to have the device propose a complete sentence from each source. If a specific fact matters, set it to a question such as “Where is the class held?” Studio asks the device to check each selected sentence on its own. When there are several choices it also reverses the list and requires the same words. The question stays on the device. If the helper is unavailable, choose the sentences from the returned sources yourself.

To see the options for skipped items in the same preview, set `includeChoices: true` on a verbatim device draft or in `prepare.values`. Only skipped items marked `canRevise` can include `sentences`. If the preview has too little room, use `inspect_copy_choices` with that proposal. When every item was skipped there is no new proposal. Use `inspect_copy_batch` with `sources: true` for a direct edit.

With local drafting enabled, review the batch size before sending the request to `draft_site_copy`. The same eligibility rules apply. Check each answer against its source before saving. A correct quotation may still answer the wrong question. A correction to a verbatim draft must be an exact sentence offered for that item. Read `inspect_copy_choices` on the proposal to keep its original numbers. Fill a skipped item only when its review says `canRevise`.

## Delegate repeated writing

When `can.localAssistant.ready` is true, send `draft_site_copy` as the only change to `studio_edit`. Studio finds the source for each item, asks the active local model for words only and prepares the checked changes together. This operation always previews. Give it the current revision or extend a proposal. An example for articles in a collection called `notes` follows.

**Arguments for `studio_edit`**

```json
{
  "projectId": "from studio_context",
  "revision": 7,
  "mode": "preview",
  "changes": [
    {
      "operation": "draft_site_copy",
      "input": { "task": "excerpts", "collectionId": "notes", "limit": 6 }
    }
  ]
}
```

- Use `search_descriptions` for pages and articles or `excerpts` for articles. Give `pages` a list of up to twelve IDs or routes, or browse in site order. The batch leaves drafts, protected pages and synced collections out. It keeps existing descriptions and excerpts unless you request `replaceExisting`.
- Add `verbatim: true` to select a sentence without rewriting it. By default Studio offers up to 18 statements from the first 3,000 characters of the page text or article body. Each must fit the limit. Include an `instruction` such as “What is included in the class price?” to ask for a particular detail. The model selects a number or declines. Studio checks that sentence alone, then repeats a choice between multiple candidates in reverse order. It skips a failed check or an inconsistent selection. If several documents suggest the same answer to a question, Studio leaves all of them for you to review. An explicit `onlyMatch` rule applies independently to each document. The preview includes the original words. `review.requests` includes the initial selections, `review.checks` for relevance and `review.orderChecks` for agreement. Counts of zero for either check are omitted. Check that each answer still makes sense out of context.
- Use `rewrite` with an `instruction` and up to twelve `fields`, each a `target` and `field` from `set_text`. For a whole list, use `rewrite_list` with one repeated part as the `target`, its `field` and an `instruction`. For example, use the question part of an FAQ, omit `itemId` and set `field` to `items.question`. Each request sees only its own words and the instruction.
- Studio skips rewrites that change figures it recognizes, including common currencies, times, ranges and units. Summaries can leave figures out. Check which figure belongs to each offer. For a deliberate price change, use `set_text` with the author's new price.
- Read `review.drafts` and `review.skipped`. A source quote is a passage with words in common. A verbatim match says the same words occur in the source. Check the meaning, prices, names and language yourself. If all items are skipped, the reply says `unchanged`. For more results, pass `review.nextOffset` as `offset` with the same task on the proposal.
- To correct only the exceptions, send `revise_copy_drafts` alone in `studio_edit` on that proposal version. For example, `{"items":[{"item":2,"text":"Saturday classes in Muizenberg."},{"item":4,"text":null}]}` replaces the second draft and omits the fourth. These numbers refer to `review.drafts[].item` and last only until a different operation extends the proposal. Corrections use no model.
- Apply or discard the reviewed version with `studio_finish`. Studio writes the approved changes as one Undo step. Cancellation, a model change or a project change during drafting stops the batch. When merging newer work, Studio rechecks the published text and language behind descriptions and excerpts. If a source changed or became unavailable, read it again and draft from the current revision.
