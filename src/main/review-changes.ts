/** An unsaved design can be reviewed without creating a saved edition.
 * Keep the visual language and file constraints of the edition sheet.
 * No author messages, private notes, tool labels or filesystem paths. */
import { escapeHtml } from '@shared/status-page';
import type { PreviewPage } from '@shared/inspect-target';
import { REVIEW_SHEET_NOTE, REVIEW_SHEET_STYLE, reviewDay } from './review-sheet';

type Image = { width: number; height: number; data: string };
type Pair = { current?: Image; proposed?: Image };
export type ReviewView = { width: number; heightChange: number; pictures: Pair[] };
export interface ReviewWording {
  pageId: string;
  from: string;
  to: string;
}

export interface ReviewPage {
  page: PreviewPage;
  wording: ReviewWording[];
}

const comparisonStyle = `
.comparison{--accent:#126049;--wash:#e3f2eb}
@media (prefers-color-scheme:dark){.comparison{--accent:#a5dfc5;--wash:#1c3730}}
.comparison .round{color:var(--accent)}
.changes{display:grid;gap:4px;margin:0 0 32px;padding:0;list-style:none}
.change{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:2px}
.change span{padding:14px 18px;overflow-wrap:anywhere;white-space:pre-wrap;background:var(--paper)}
.change span+span{background:var(--wash)}
.change b,.pair strong{display:block;font-size:12px;letter-spacing:.06em;text-transform:uppercase;margin-bottom:5px;color:var(--soft)}
.change span+span b,.pair figure+figure strong{color:var(--accent)}
.view{margin:0 0 clamp(24px,4vw,54px);scroll-margin-top:16px}
.view h3{font-weight:600;font-size:17px;margin:0 0 12px}
.view p{margin:6px 0;font-size:15px;color:var(--soft)}
.pair{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:20px;align-items:start;max-width:calc(var(--wide)*2 + 20px)}
.pair figure{width:100%;max-width:100%}
.pair figcaption{position:static;padding:0;margin:0 0 8px;background:none}
.pair figcaption::after{display:none}
.pair strong{margin:0}
.pair img{background:white}
.comparison .detail{break-inside:avoid;margin:0 0 24px}
.comparison .view h3{margin-bottom:8px}
.comparison .view h4{margin:16px 0 12px;font-size:14px;font-weight:500;color:var(--soft)}
.comparison .view p{margin:4px 0 14px}
.comparison .view .ended{padding:16px;border:1px dashed var(--edge)}
.comparison summary{cursor:pointer;color:var(--accent);font-weight:600;padding:10px 0}
.comparison summary:focus-visible{outline:2px solid currentColor;outline-offset:3px}
.comparison details{border-top:1px solid var(--line);margin:14px 0}
.comparison.single .contents,.comparison.single .jump{display:none}
@media(max-width:670px){.pair,.change{grid-template-columns:minmax(0,1fr)}.pair{max-width:var(--wide)}.changes{gap:14px}}
@media print{.sheet{padding:0}.jump,.skip,.contents,.page-end{display:none}.change{break-inside:avoid}.comparison details::details-content{display:block;content-visibility:visible}.comparison summary{display:none}
.page{break-before:page;padding-top:12px}.pair img{max-height:65vh;object-fit:contain;object-position:top left;box-shadow:none}.page-head{break-after:avoid}.cover{padding:0}}
`;

function image(label: 'Current' | 'Proposed', title: string, size: number, pic: Image | undefined) {
  const caption = '<figure><figcaption><strong>' + label + '</strong></figcaption>';
  if (!pic) return caption + '<p class="ended">The ' + label.toLowerCase() + ' page ends above this area.</p></figure>';
  const alt = escapeHtml(label + ' detail of ' + title + ' at ' + size + ' px');
  return (
    caption +
    '<img alt="' +
    alt +
    '" width="' +
    pic.width +
    '" height="' +
    pic.height +
    '" src="data:image/jpeg;base64,' +
    pic.data +
    '"></figure>'
  );
}

function picture(view: ReviewView, name: string) {
  const { width, pictures, heightChange } = view;
  const heading = '<section class="view"><h3>' + width + '&#160;px wide</h3>';
  if (!pictures.length) return heading + '<p>No visible difference at this width.</p></section>';
  const height = heightChange
    ? '<p>The proposed page is ' + Math.abs(heightChange) + ' px ' + (heightChange < 0 ? 'shorter' : 'taller') + '.</p>'
    : '';
  const parts = pictures.map(({ current, proposed }, i) => {
    const which = pictures.length > 1 ? 'Detail ' + (i + 1) + ' of ' + pictures.length : '';
    const title = which ? name + ', ' + which.toLowerCase() : name;
    const wide = Math.max(current?.width ?? 0, proposed?.width ?? 0);
    return (
      '<div class="detail">' +
      (which ? '<h4>' + which + '</h4>' : '') +
      '<div class="pair" style="--wide:' +
      wide +
      'px">' +
      image('Current', title, width, current) +
      image('Proposed', title, width, proposed) +
      '</div></div>'
    );
  });
  const rest =
    parts.length > 2
      ? '<details><summary>Compare ' + (parts.length - 1) + ' more areas</summary>' + parts.slice(1).join('') + '</details>'
      : (parts[1] ?? '');
  return heading + height + parts[0] + rest + '</section>';
}

export async function* proposalSheet(details: {
  site: string;
  reference: string;
  pages: ReviewPage[];
  widths: number[];
  date: string;
  capture: (item: ReviewPage) => Promise<ReviewView[]>;
}) {
  const { site, pages, widths, capture } = details;
  const name = escapeHtml(site.trim() || 'Website');
  const reference = escapeHtml(details.reference);
  const list = pages
    .map(
      ({ page }, i) =>
        '<li><a href="#page-' +
        (i + 1) +
        '"><span class="n">' +
        (i + 1) +
        '</span><span class="t">' +
        escapeHtml(page.title || page.route) +
        '</span> <span class="r">' +
        escapeHtml(page.route) +
        '</span></a></li>'
    )
    .join('');
  yield `<!doctype html>
<html lang="en"><head>
<meta charset="utf-8">
<meta http-equiv="Content-Security-Policy" content="default-src 'none'; img-src data:; style-src 'unsafe-inline'">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>Proposed changes to ${name}</title>
<style>${REVIEW_SHEET_STYLE}${comparisonStyle}</style></head>
<body><a class="skip" href="#page-1">Skip to comparisons</a>
<div class="sheet comparison${pages.length === 1 ? ' single' : ''}"><header class="cover">
<div class="intro"><p class="label">Website review, ${escapeHtml(reviewDay(details.date))}</p><h1 dir="auto">${name}</h1>
<p class="round">Proposed changes</p>
<section class="note"><h2 class="label">For your approval</h2><p>Compare the current design with the proposal. Each pair shows the area that changed at that screen width.</p></section></div>
<aside class="about"><dl class="facts"><div><dt>Reference</dt><dd><code>${reference}</code></dd></div>
<div><dt>Pages</dt><dd>${pages.length}</dd></div>
<div><dt>Widths</dt><dd>${widths.map((w) => w + ' px').join(', ')}</dd></div></dl>
<p class="static">${REVIEW_SHEET_NOTE}</p></aside>
<nav class="contents" id="pages" aria-label="Pages in this review"><ol>${list}</ol></nav></header><main>`;
  for (const [i, item] of pages.entries()) {
    const { page, wording } = item;
    const views = await capture(item);
    const title = page.title || page.route;
    const draft = 'draft' in page && page.draft ? ' <span class="draft">Draft</span>' : '';
    yield `<section id="page-${i + 1}" class="page" aria-labelledby="page-${i + 1}-title"><header class="page-head">
   <span class="label">Page ${i + 1} of ${pages.length}</span><h2 id="page-${i + 1}-title" dir="auto">${escapeHtml(title)}</h2>${draft}
   <span class="route">${escapeHtml(page.route)}</span><p class="jump"><a href="#pages">All pages</a></p></header>`;
    if (wording.length)
      yield (
        '<ul class="changes" aria-label="Wording changes">' +
        wording
          .map(
            (row) =>
              '<li class="change"><span><b>Current</b><bdi>' +
              escapeHtml(row.from) +
              '</bdi></span><span><b>Proposed</b><bdi>' +
              escapeHtml(row.to) +
              '</bdi></span></li>'
          )
          .join('') +
        '</ul>'
      );
    for (const view of views) yield picture(view, title);
    yield '</section>';
  }
  yield `</main><footer class="close" id="reply"><section class="reply"><h2>When you reply</h2><p>Include this reference and tell us which changes you approve. For any revisions, name the page and screen width.</p><code class="ref">${reference}</code></section></footer></div></body></html>`;
}
