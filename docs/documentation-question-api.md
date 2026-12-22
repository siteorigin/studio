# Studio documentation question API

Studio uses one unauthenticated HTTP request per question. The production service is a separate project. This repository owns the [manual](../documentation/), the [wire contract](../src/shared/help-docs/online.ts), the desktop client and a development simulator. A new service can implement the [OpenAPI definition](documentation-question-api.openapi.json) independently.

## Minimal integration

Studio uses `POST https://mcp.siteorigin.com/v1/help`. Send one JSON object over HTTPS. Clients do not need an MCP session or a tool discovery step.

The desktop uses that URL by default and asks the author before sending a question. The installed reader works while the service is unavailable. To override the endpoint, set `SITEORIGIN_HELP_URL` in the main process to a full SiteOrigin HTTPS URL or the development simulator on IPv4 loopback. Set it to an empty string to keep Help local. Automated runs ignore the public endpoint and accept only an explicit loopback fixture via `SITEORIGIN_TEST_HELP_URL`.

The request is UTF-8 JSON. There is no API key, session, bearer token or cookie.

```http
POST /v1/help HTTP/1.1
Content-Type: application/json

{"question":"How do I import a WordPress site into my open project?"}
```

A complete response can be as small as this.

```http
HTTP/1.1 200 OK
Content-Type: application/json
Cache-Control: no-store

{"response":"Choose Import… from the command menu. Choose a file or drop your WordPress export onto the dialog. Review the pages and posts before you import."}
```

| Field | Contract |
| --- | --- |
| `question` | The only request field. A single string of 1 to 2,048 UTF-16 code units after trimming. |
| `response` | Required on success. Plain text of 1 to 4,000 UTF-16 code units after trimming. Use the question’s language. Newlines and numbered steps are welcome. Omit URLs, embedded links, markup and tool calls. |
| `sources` | Optional on success. Up to three distinct section references in relevance order, for example `["importing.wordpress#existing-project"]`. Omitting this field is fully supported. |

Keep the request under 16 KiB and the response under 24 KiB, including JSON encoding. The objects are closed. No other fields, streaming events, callbacks, tool requests or conversation state are needed. A question with no documented answer can return 200 with a short explanation of the gap and no sources.

Studio displays the answer directly. Only Studio can resolve a reference to an installed article, title, link or editor action. It ignores unknown sections and deduplicates repeated references. The response cannot execute an edit.

## Availability and rate limits

The service owns rate limiting. Rate-limit before calling a provider. Return HTTP 429 with `Retry-After` expressed in seconds or as an HTTP date. For example, a one-minute wait is `Retry-After: 60`. Studio suppresses new requests during that interval, up to one day, and uses 60 seconds if the header is missing or invalid. It never resends a question automatically.

| Status | Meaning |
| --- | --- |
| 400 | Missing, blank, overlong or malformed question, or unknown fields |
| 413 | Request body too large |
| 415 | Request is not JSON |
| 429 | Rate limit reached |
| 5xx | Service or provider unavailable |

Error bodies are optional and never displayed. Keep provider errors and credentials private. Studio cancels on Stop, uses a 30-second timeout and rejects redirects, invalid JSON, malformed responses and oversized replies. On failure or when offline, it offers the installed manual and any relevant local links. It does not ask the local model to invent a substitute answer.

## What reaches the service

The assistant calls `ask_siteorigin_help` with `{}`. It cannot compose a query, add arguments or attach a project. Studio shows the author the message before sending it. Only that approved question is sent, even when it includes a separate editing request. Text the author typed or pasted may contain private information. The API receives no attachments, site snapshot, other chat messages, locale, model identifiers or account details. Treat questions as private. Keep them out of cache keys, analytics and application logs.

## Indexing and the two DeepSeek calls

1. Pull the [documentation tree](../documentation/) from a specific revision of this repository. Follow its [file format](../documentation/AUTHORING.md). Use the Markdown articles in the locale directories. Exclude authoring guides, templates and developer docs. English is the complete source. Use stable front matter IDs and explicit heading anchors for references. Run `npm run help:check` when changing the corpus.
2. Build a deterministic list of article IDs, titles and summaries. Include the section headings with each summary so a specific topic such as a header notice end date is discoverable in a broader article about publishing. The first DeepSeek call gets that list, then the question, and returns the relevant article IDs. Validate them against that revision’s index. An unrelated question may select nothing.
3. Pass the complete text of just those articles, including section references, to the second DeepSeek call. Keep catalogue order even if selection order changes. Put the question last so repeated selections can reuse the same prompt prefix. Have this call answer directly from the documents and acknowledge gaps. Only include references found in the selected text.
4. Return the answer to Studio in the success shape above. The choice of provider, caching strategy, storage and refresh schedule are internal to the service. A provider credential belongs only on the service side.

## Local simulation

With dependencies installed, run `npm run build` in this checkout. With `FIREWORKS_API_KEY` available in the developer shell, run this command to start the temporary listener and the built app together.

```sh
npx tsx --tsconfig tsconfig.node.json scripts/help-server.ts --studio
```

The script selects an ephemeral loopback port, removes the Fireworks key from the child environment and closes the listener when Studio exits. Each approved question can make two metered Fireworks calls. The simulator prints timings and token counts, including any reported cache hits. It binds only to `127.0.0.1`, rejects browser origins and limits its own traffic. Use it on a trusted development machine only.

For a client smoke test, omit `--studio` to listen at `http://127.0.0.1:8789/v1/help` until interrupted. In a second shell run the following.

```sh
curl --fail-with-body --json '{"question":"How do I preview a phone screen?"}' http://127.0.0.1:8789/v1/help
```

The offline contract tests in [online-help.test.ts](../tests/unit/online-help.test.ts) use a fake provider and disposable loopback listener. They require no key.
