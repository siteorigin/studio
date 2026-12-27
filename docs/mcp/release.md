# Work with code and releases

[MCP guide](../mcp.md)

For **Input**, put the object in the named operation’s `input`. For **Arguments**, send the whole object to the named tool. Replace example paths and versions with values from the current project.

## Edit a project code file

In Developer mode, call `read_code_file` through `studio_read`. Use the returned path and `version` together. To read further, send `nextOffset` as `offset` with that version. Offsets count UTF-16 code units. Start over if the file changes.

For a focused edit, pass `patch_code_file` to `studio_act`. Each `find` must match exactly once in the original. Include enough context to distinguish similar lines. Studio applies up to 32 non-overlapping changes together and preserves all other text.

**Input for `patch_code_file`**

```json
{
  "file": "src/routes/api/estimate/+server.js",
  "version": "<version from read_code_file>",
  "changes": [{ "find": "const maximum = 12", "replace": "const maximum = 15" }]
}
```

Only a complete read returns the `hash` for `save_code_file`. Use a patch for a file that spans replies. Send the current `version` to `delete_code_file`. The author approves file changes and running the project's own tests. These files are outside editor Undo.

## Verify an endpoint result

In Developer mode, use `studio_act` with `test_endpoint` to check the preview site. The author approves the exact request each time. A preview can call a real service. Check side effects with the author before testing.

**Arguments for `studio_act`**

```json
{
  "projectId": "PROJECT_ID",
  "operation": "test_endpoint",
  "input": {
    "method": "GET",
    "path": "/api/catalogue",
    "expect": {
      "status": 200,
      "json": [
        { "path": "items", "type": "array" },
        { "path": "items[0].amount", "equals": 3600 },
        { "path": "items[0].available", "equals": true }
      ]
    }
  }
}
```

Read `status` for the Studio action, `httpStatus` for the server response and `met` for the expectations. The checks are in request order. Use `equals` with a string, number, boolean or null. A missing property fails even when the expected value is null. Studio compares parsed values locally and keeps the response body out of the reply.

## Check a release

Use `check_launch` on the saved project. For every published layout including tablet widths, also run the [site review](inspection.md#review-the-published-layout-across-the-site). By default it samples up to six public pages, entries and archives in total at phone and desktop widths. To select up to twelve, give `pages` a list of IDs or public addresses. Read `notChecked`, including any missing measurements. An export supplies the speed measurements. Publishing or pushing to Git requires the reviewed revision as `checked` and the author's confirmation in Studio. For Git, check the destination again if the branch moved. Studio stops the push if the reviewed tip has changed.

When exporting a site or a review, allow extra disk space. On a volume without hard links or file cloning, the final step may need another full copy. Check the destination after an interrupted export.
