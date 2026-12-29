# Measuring Help search

`npm run help:relevance` asks Help search a fixed set of questions and reports how often the right section is in the first ten results (#5786). It exists to show whether a change to the ranking finds more than it loses. It is how combining keyword search with [Shimmer](help-search-shimmer.md) was judged (#5808, [below](#the-hybrid-ranking)). It runs offline on this checkout, with no service or user data. The hybrid ranking compiles the articles with the Shimmer model in the repository, as a build does.

```sh
npm run help:relevance                       # the keyword ranking's report, and what changed from its recorded baseline
npm run help:relevance -- --ranking hybrid   # the ranking the app uses, against the same baseline
npm run help:relevance -- --tuning           # only the tuning questions, while adjusting a ranking
npm run help:relevance -- --check            # also fail unless the baseline is reproduced exactly
npm run help:relevance -- --record           # write the keyword ranking's results as the new baseline
```

It exits with 1 when a question that must pass fails, whatever the totals are.

## What is measured

Everything is in `tests/unit/fixtures/help-relevance/`:

- `questions.yaml`: the questions, and the sections that answer each. Its opening comment explains every field.
- `en/`: sample articles that compete with the real ones. Their IDs start with `sample.`. They are not a description of Studio and never ship: the app's Help is built from `documentation/` alone.
- `keyword-baseline.json`: the recorded keyword results, with hashes of the articles and questions they came from.

The questions are asked of the English articles in `documentation/en/` and the sample ones together, 1,705 sections when the baseline was recorded, 1,651 of them published. The sample ones date from when Help had few sections of its own, when returning all of them would have looked perfect.

A section counts only by its whole reference, so the right article at the wrong heading is a miss. The report gives counts with percentages:

- **Correct section in the first ten**: any section that answers the question, or any part of it, with the place of the first one.
- **Everything needed**: every part of a question with several. Each missed part is named.
- **Unsupported** questions, which Help has no answer to, and **empty** ones, which have no words, are counted apart. Finding something for an unsupported question is reported, since a keyword can match by chance. Finding anything for an empty one fails.

The headline is the `held-out` questions alone. Adjust a ranking with `--tuning`, which shows nothing of the others: once a held-out question has shaped a ranking, it no longer measures it, so move it to `tuning` and write another. `exact` questions are control names and file types typed as they are, which any ranking has to keep.

## Results

Recorded on 2026-12-24, for held-out questions, over the 190 articles Help has since it was extended to cover the whole app. Keyword is the recorded baseline, and hybrid is what the app uses:

| Measure                                        |          Keyword |            Hybrid |
| ---------------------------------------------- | ---------------: | ----------------: |
| Correct section in the first ten               | 19 of 34 (55.9%) |  28 of 34 (82.4%) |
| Everything needed in the first ten             | 19 of 34 (55.9%) |  28 of 34 (82.4%) |
| First correct section in first place           | 13 of 34 (38.2%) |  15 of 34 (44.1%) |
| First correct section in second or third place |   3 of 34 (8.8%) |   7 of 34 (20.6%) |
| First correct section lower down               |   3 of 34 (8.8%) |   6 of 34 (17.6%) |
| WordPress                                      |  8 of 15 (53.3%) | 15 of 15 (100.0%) |
| History                                        |   3 of 7 (42.9%) |    4 of 7 (57.1%) |
| Other                                          |  8 of 12 (66.7%) |   9 of 12 (75.0%) |
| Unsupported questions that found something     |   5 of 8 (62.5%) |    5 of 8 (62.5%) |
| Empty questions that found something           |    0 of 3 (0.0%) |     0 of 3 (0.0%) |

Exact names and file types are found for 10 of 10 by both, nine of them in first place.

With only 10 published sections, on 2026-12-14, keyword found 10 of 32 and hybrid 24 of 32. The questions kept their wording, but many gained answers, since the new articles answer them too, four that Help didn't cover then are now covered, and four new questions it doesn't cover were added in their place. So the two dates show what a reader finds, not a change in the ranking alone. More articles also mean more chance matches: five of the eight unsupported questions now find something, against one of six.

Most keyword misses are whole sentences: unless a question is exactly a heading, alias or control name, keyword search needs two thirds of its distinct words (joining words like `how` aside) in one section, and people use other words than the article does. The sample is small, so one question is worth about three points. Finding a correct section for 98% is a longer-term goal that needs a larger manual and more questions, not a target for this set.

## The hybrid ranking

`src/shared/help-docs/hybrid.ts` combines the keyword ranking with Shimmer's by section reference (#5808). Both assistants, the Help window and `npm run help:check -- --search` get this one order.

- **Exact names first.** A section whose whole label the query is, or that has a file type the query names (`.sql.gz`), comes above the rest, in keyword order, however long the question is.
- **The rest by reciprocal rank fusion**: a section counts 1 / (60 + its place) for each ranking that has it in its first ten. Equal sections keep their keyword order.
- **Evidence.** A section's vector holds its own tokens and related ones, and Shimmer scores every section with any token of the query. One found by meaning counts only when it has at least a third of the query's weight, and a fifth by how much the section is about it. It also has to rest on two words: the second has to count for at least two fifths of what the first does, so "backup quarterback" finds nothing by "backup" alone. All three are shares of the query's own weights, so they don't move as articles are added.
- **Languages.** The model reads English. A query with a letter outside the Latin script, or of only one distinct word (joining words aside), is searched by keyword alone, in any locale, and translated titles and aliases are found that way. Other languages of the Latin script aren't told apart: they are held to the same evidence, which they can have only in words, or parts of words, that they share with English. "importer un blog WordPress" finds the import sections, and "cambiar los colores de mi sitio" finds nothing.

- **One good answer first.** Since 2026-12-24, nothing found by meaning is shown unless at least one section has half of the query's weight, a quarter by how much the section is about it, and a second word that counts for at least 45% of the first. With 1,651 sections, some section shares a third of almost any question by chance, and "who won the football last night" had started to find articles.

The section limits were chosen on the tuning questions alone. Over the extended manual, hybrid finds 15 of those 25 against keyword's 10, and something for 4 of the 9 unsupported ones against 2.

The rule for one good answer was chosen on the tuning questions too, and on half of 269 plain questions written for the coverage review, one for each thing a person can do in Studio. It cost one held-out question that was found before. The held-out questions were asked several times while it was being settled, so they are a weaker measure of this rule than of the others. Sections with one keyword score, of which a common word has dozens, are listed with those of articles about it first; before that they came in the order they are read in. Four other ideas were tried and left out because they gained little on the questions they weren't chosen on, or broke a question that must pass: lifting an article's best section when its opening matches, counting an article's title and aliases for each of its sections, giving partial matches a place in the keyword ranking, and counting common words less.

**What the unit tests ask of it.** On the held-out questions, hybrid has to recover at least half of the answers keyword search misses and find at least 80% of them all, besides losing none that keyword finds and putting more in first place. Until 2026-12-27 it had to find ten more than keyword, a number set when keyword missed 22 of 32. That failed when a new heading and a change to how equal scores are ordered took keyword from 18 to 19 of 34 while hybrid stayed at 28. Both new limits were chosen after that failure, with the results known. With keyword at 19 they ask hybrid for 28 answers where the old one asked for 29, and unlike the old one they also fail when both rankings get worse together.

The rest of this section describes the first two versions, measured on 2026-12-14 over the ten published sections Help had then.

The held-out questions have been asked of two versions. The first had no two-word rule, and found 27 of 32, with something for 2 of the 6 unsupported ones. Review showed that it let one word fill the list, so the rule was added, its limit was chosen on the tuning questions, and the held-out ones were asked again: the 24 above. The rule stopped "merge two projects into one", which Help doesn't cover, from finding three WordPress sections. It lost "change the layout only on mobile", "undo what the AI just did" and "if I press New do my edits still touch the same site". The last is about a published section, New chat, whose evidence is just under the limit (0.39 against 0.4), so that question now finds Branch and not New chat. Neither the rule nor its limit was changed back for those, since that would be tuning on the held-out questions. Whether the rule is worth what it misses is a question for new ones.

**What improved** on held-out questions, among 14 found that were not and 2 that moved up: "bring across my old blog" (second place), "will the photos from my old site come over too" (second), "keep writing in WordPress and have new posts show up in Studio" (first) and "how can I save a version before a big change" (first).

**What got worse.** No question with an answer lost one or moved down. "import my Wix site", which Help didn't cover then, still found five WordPress sections, as it does by keyword. Eight held-out questions are still missed, such as "undo what the AI just did" and "alt text for blind visitors", and "publish my site and connect my domain" finds only its second half.

**What it costs**, measured on 2026-12-14:

- **Package**: nothing more in data. The semantic files, 705,924 bytes then, have been in every package since #5804, and search now reads them. They grow with the articles: with 190 of them, they are 4.3 MB and all of Help is 8.1 MB (`npm run help:check` prints the sizes). The time and memory below haven't been measured again at that size.
- **Code**: the search thread's task, `src/main/thread-tasks/help-search.ts` bundled and minified with esbuild, goes from 12,386 to 35,532 bytes. About half of that growth is the tokenizer and its character classes.
- **Time**: the first query that can use meaning took 160 to 390 ms, loading included, in Node on an M1 Max busy with other work. That is once for each search thread. Later searches took under 1 ms.
- **Memory**: about 2 MB in the search thread, until it ends.

The last two come from timing `loadHelpEngine` on a build's files, with the heap and array buffers read after a forced collection. `npm run perf:help` measures both in Electron, with the whole search thread's memory and what is left once it ends ([results](../scripts/perf/README.md#help-search)).

When the semantic files are missing, damaged or from other Help, or a search with them fails, the thread answers from the keyword ranking until it ends, without trying them again.

## Extending it

- **A question**: add it to `questions.yaml`, worded before looking at what search returns. No code changes. The report names any that repeat an article's own words.
- **A competing article**: add a Markdown file under `en/`, in the format of [documentation/README.md](../documentation/README.md), with an ID starting `sample.`.
- **A ranking**: add it to `RANKINGS` in `scripts/help-search/relevance.ts`, a function from the articles, parsed and compiled, to one that returns references, best first. `npm run help:relevance -- --ranking <name>` then measures it on the same inputs and lists every question that got better or worse than the keyword baseline.

Editing a question, a sample article or a published article changes the inputs, so the report says the baseline no longer applies rather than comparing unlike runs. Record it again in the same change when the ranking is being worked on. An article edit alone doesn't have to. A change to keyword ranking should record it too: the unit tests (`tests/unit/help-relevance.test.ts`) check the scoring and the questions that must pass, never the exact baseline, which only `--check` does.
