/**
 * Review edition pictures (#1133) in a real headless Chromium: the steps the app's hidden window runs
 * (src/main/review-shot.ts), driven through a DevTools session on a page of a website folder served as the review
 * server serves it, under a base path. A page is pictured whole at the width asked for, lazy images included; a page
 * whose font, background image or picture failed is unavailable at that width rather than pictured with a hole.
 */
import { copyFileSync, existsSync, mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import sharp from 'sharp';
import { chromium, type Browser, type BrowserContext, type CDPSession } from 'playwright';
import { bridge } from './bridge-script';
import { reviewCdp } from './helpers/review-cdp';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { StaticPreviews } from '../../src/main/static-preview';
import { shootReviewPage, type CdpPage, type ShotOptions } from '../../src/main/review-shot';
import { routeUrl } from '../../src/shared/routes';
import { appearCss, appearJs } from '../../src/generator/appear';

const browserInstalled = existsSync(chromium.executablePath());
const FONT = 'node_modules/@fontsource-variable/inter/files/inter-latin-wght-normal.woff2';

let root = '';
let server = '';
let browser: Browser;
const previews = new StaticPreviews();

const page = (title: string, head: string, body: string) =>
  `<!doctype html><html><head><meta charset="utf-8"><meta name="viewport" content="width=device-width"><title>${title}</title><style>html,body{margin:0}${head}</style></head><body>${body}</body></html>`;

/** A red band at the very bottom of a page `height` pixels tall, so the picture shows it reached the end. */
const tall = (height: number) =>
  `<div style="height:${height - 40}px;background:#fff">Top</div><div id="end" style="height:40px;background:#f00"></div>`;

async function png(width: number, height: number, color: { r: number; g: number; b: number }) {
  return sharp({ create: { width, height, channels: 3, background: color } })
    .png()
    .toBuffer();
}

beforeAll(async () => {
  root = mkdtempSync(join(tmpdir(), 'so-review-shot-'));
  const put = (rel: string, body: string | Buffer) => {
    mkdirSync(dirname(join(root, rel)), { recursive: true });
    writeFileSync(join(root, rel), body);
  };
  copyFileSync(FONT, (mkdirSync(join(root, 'fonts'), { recursive: true }), join(root, 'fonts/mono.woff2')));
  put('blue.png', await png(40, 40, { r: 0, g: 0, b: 255 }));
  put('oversized.png', await png(1280, 1280, { r: 255, g: 0, b: 0 }));
  // The camera walks down a full page. A horizontal carousel can keep
  // most slides outside Chromium's lazy-load margin throughout that walk.
  const slide = await png(60, 40, { r: 0, g: 0, b: 255 });
  const slides = Array.from({ length: 12 }, (_, i) => {
    put('slide' + i + '.png', slide);
    return '<img width="60" height="40" loading="lazy" alt="Slide ' + i + '" src="/client/slide' + i + '.png">';
  });
  const track = 'section{display:flex;width:100%;overflow-x:auto}img{flex:none;width:100%;height:65px}';
  put(
    'carousel/index.html',
    page('Sideways', track, '<script>window.__siteoriginPreview={mounted:true}</script><section>' + slides.join('') + '</section>')
  );
  // The last file is also used below the carousel. In Electron it
  // becomes the slide's currentSrc but decode() still waits for a scroll.
  put(
    'carousel-reused/index.html',
    page('Repeated photo', track, '<section>' + slides.join('') + '</section><div style="height:2000px"></div>' + slides[11])
  );
  put(
    'carousel-broken/index.html',
    page('Broken track', track, '<section>' + slides.join('').replace('slide0.png', 'corrupt.png') + '</section>')
  );
  put(
    'auto-sizes/index.html',
    page(
      'Portraits',
      'img{display:block;width:40px;height:40px}',
      `<script>window.__siteoriginPreview={mounted:true}</script>
       <img width="40" height="40" loading="lazy" src="/client/blue.png"
          sizes="auto, 100vw" srcset="/client/blue.png 40w, /client/oversized.png 1280w">
       <div style="height:5000px"></div>
       <picture>
         <source type="image/png" sizes="auto, 100vw" srcset="/client/blue.png 40w, /client/oversized.png 1280w">
         <img width="40" height="40" loading="lazy" sizes="auto, 100vw"
            srcset="/client/blue.png 40w, /client/oversized.png 1280w" src="/client/blue.png">
       </picture>`
    )
  );
  put(
    'waiting-photo/index.html',
    page(
      'Open collection',
      'a{display:block;width:40px}a:focus-visible{outline:3px solid #f00}img{display:block;clip-path:inset(0 10px 0 0)}',
      `<div style="height:4600px"></div>
       <a href="/client/"><img width="40" height="40" loading="lazy" src="/client/blue.png" alt="View ceramics"></a>
       <script>
         window.__siteoriginPreview = {mounted:true};
         const img = document.images[0];
         function reached() {
           const y = img.getBoundingClientRect().top + 20;
           if (y >= innerHeight || y < 0) return;
           removeEventListener('scroll',reached);
           // Opacity alone leaves the photo ready to raster. The server
           // is still holding its bytes when the walk reaches this link.
           const uncovered = document.elementFromPoint(20,y) === img;
           document.body.style.background = uncovered || img.complete ? '#f00' : '#0f0';
           window.releaseImage();
         }
         addEventListener('scroll',reached);
       </script>`
    )
  );
  put('corrupt.png', Buffer.from('not a picture at all'));
  put('index.html', page('Home', '', tall(2600)));
  put('very-tall/index.html', page('Long page', '', tall(22000)));
  put(
    'first-paint/index.html',
    page(
      'Preview',
      // A site's own style may have the same attribute as a temporary
      // preview style. Restoring paint must leave that rule alone.
      '</style><style data-so-defer-paint>html{opacity:0.8} body{height:900px}',
      `<img src="/client/blue.png" alt="" width="28" height="28"><script>
        window.__siteoriginPreview = {mounted:false};
        addEventListener('load', () => {
          // Mark whether the portrait could already be painted during the mount.
          const early = document.images[0].checkVisibility({ opacityProperty: true });
          document.body.style.background = early ? '#ff0000' : '#00ff00';
          window.__siteoriginPreview.mounted = true;
        });
      </script>`
    )
  );
  for (const height of [1200, 22000]) {
    put(
      'profile-' + height + '/index.html',
      page(
        'Staff',
        'img {display:block; width:127.5px; height:116.5px; margin-left:20.5px} body{height:' + height + 'px}',
        `<img src="/client/blue.png" alt="Portrait" width="40" height="40">
        <script>window.__siteoriginPreview = {
          mounted: true,
          geometry: () => ({matches:[document.images[0].getBoundingClientRect().toJSON()],blocks:[]})
        }</script>`
      )
    );
  }
  put(
    'narrow/index.html',
    page('Narrow', '.band{height:300px;background:#f00}@media (max-width: 600px){.band{background:#0f0}}', '<div class="band"></div>')
  );
  put(
    'font/index.html',
    page(
      'Font',
      "@font-face{font-family:Mono;src:url(/client/fonts/mono.woff2) format('woff2');font-display:block}body{font-family:Mono}",
      '<p>Settled type</p>'
    )
  );
  put(
    'missing-font/index.html',
    page(
      'Missing font',
      "@font-face{font-family:Gone;src:url(/client/fonts/gone.woff2) format('woff2');font-display:block}body{font-family:Gone}",
      '<p>Never settles</p>'
    )
  );
  put(
    'palette/index.html',
    page(
      'Palette',
      'div{height:100px;background:#fff}@media (prefers-color-scheme: dark) and (prefers-reduced-motion: reduce){div{background:#123456}}',
      '<div></div>'
    )
  );
  // The phone layout shows a background picture the folder does not have; the desktop layout shows none.
  put(
    'phone/index.html',
    page(
      'Phone',
      '.hero{height:200px;background:#fff}@media (max-width: 600px){.hero{background:url(/client/missing-hero.png) #0f0}}',
      '<div class="hero">Hero</div>'
    )
  );
  // Isolated previews, put in place by a script some time after the page has loaded: one far below the first screen, one
  // that says it cannot be.
  put(
    'mounts/index.html',
    page(
      'Mounts',
      '',
      `<script>window.__siteoriginPreview={mounted:false};addEventListener('load',()=>setTimeout(()=>{document.body.innerHTML='<div style="height:6000px"></div><img src="/client/blue.png" width="40" height="40" loading="lazy">';window.__siteoriginPreview.mounted=true},700))</script>`
    )
  );
  put(
    'state-pair/index.html',
    page(
      'Courses',
      `details[open]{background:#ddd}button{width:160px;height:50px}
       .more{height:1200px;background:#06f}details:hover .more,details:focus-within .more{height:1600px;background:#f30}
       body.touched .more{background:#000}
       @media (min-width:1200px){body::after{content:"";display:block;height:3200px}}`,
      `<details><summary>Menu</summary><button>Classes</button><div class="more"></div></details>
       <script>
         window.__siteoriginPreview={mounted:true};
         for(const type of ['focus','click','pointerover','mouseenter'])document.addEventListener(type,e=>{
           if(e.target.closest('button')) document.body.classList.add('touched')
         },true)
       </script>`
    )
  );
  for (const source of ['blue', 'corrupt']) {
    put(
      'rest-' + source + '/index.html',
      page(
        'Staff',
        `button{display:block;height:50px}button:hover~img{display:none}
         img{display:block;margin-top:4900px;width:40px;height:40px}`,
        `<button>Show bio</button><img width="40" height="40" loading="lazy" src="/client/${source}.png" alt="Portrait">
         <script>window.__siteoriginPreview={mounted:true}</script>`
      )
    );
  }
  put(
    'states/index.html',
    page(
      'Control styles',
      `body{height:3200px}
      section{position:absolute;top:2360px;width:240px;height:70px;background:#fff}
      section a{display:block;width:90px;height:30px}
      section:hover{background:#006622}
      section:focus-within{background:#4433bb}
      section a:hover{background:#ff8800}
      section a:focus-visible{background:#cc2255}
      body.touched section{background:#000}
      button:hover + .answer{display:block}
      .answer,.swap .active,.swap:hover .rest{display:none}
      .swap:hover .active{display:inline}`,
      `<a href="#first">Join</a><button disabled>Closed</button>
      <section><a href="#second">Join</a></section>
      <button>See dates</button><h2 class="answer">July classes</h2>
      <button class="swap"><span class="rest">Before hover</span><span class="active">After hover</span></button>
      <button>Replace me</button>
      <details><summary>Next</summary><button>More dates</button></details>
      <script>
        window.__siteoriginPreview={mounted:true};
        const changing=document.querySelector('.swap + button');
        function replace(){
          if(changing.matches(':hover'))changing.replaceWith(changing.cloneNode(true));
          else requestAnimationFrame(replace);
        }
        requestAnimationFrame(replace);
        for(const type of ['focus','click','pointerover','mouseenter'])document.addEventListener(type,e=>{
          if(e.target.closest('section a')) document.body.classList.add('touched')
        },true)
      </script>`
    )
  );
  put(
    'menu/index.html',
    page(
      'Menu',
      '',
      `
    <details ontoggle="if(this.open) this.open=false"><summary>Menu</summary>Home</details>
    <script>window.__siteoriginPreview={mounted:true}</script>`
    )
  );
  put(
    'repeated/index.html',
    page(
      'Hours',
      'body{background:#fff} summary{height:40px} div{height:42px}',
      `
    <details><summary>Hours</summary><div style="background:red"></div></details>
    <details><summary>Hours</summary><div style="background:blue"></div></details>
    <script>window.__siteoriginPreview={mounted:true}</script>
  `
    )
  );
  put(
    'far/index.html',
    page(
      'Hours',
      'body{background:white;padding-top:17000px}details{margin:0 35px}summary{height:41px}a{display:block;height:42px;background:blue}a:hover{background:red}',
      '<details><summary>Times</summary><a href="#open">Call</a></details><script>window.__siteoriginPreview={mounted:true}</script>'
    )
  );
  put('bridge.js', bridge);
  put(
    'rtl-overflow/index.html',
    page(
      'English translation',
      'html{direction:rtl}article{width:800px;height:250px;background:#00f}#card{background:#f00;position:absolute;left:10px;top:30px;width:40px;height:40px}',
      '<article></article><div id="card" data-so-ctx="page:p" data-so-node="card"></div>' +
        '<script>window.__siteoriginPreview={key:"preview",mounted:true}</script><script type="module" src="../bridge.js"></script>'
    )
  );
  for (const order of ['start', 'moved', 'duplicate', 'rebound']) {
    const red = '<details class="so-oi-first" data-so-part="row"><summary>Times</summary><div style="background:red"></div></details>';
    const blue =
      '<details class="so-oi-last" data-so-part="row"><summary>' +
      (order === 'moved' ? 'Hours' : 'Times') +
      '</summary><div style="background:blue"></div></details>';
    const panel = (id: string, rows: string) =>
      '<section data-so-node="' +
      id +
      '" data-so-ctx="page:p" data-so-code data-so-part-items=\'{"so-oi-first":["row","red"],"so-oi-last":["row","b,1%"]}\'>' +
      rows +
      '</section>';
    put(
      'ordered-' + order + '/index.html',
      page(
        'Course dates',
        'summary{height:40px}div{height:40px}',
        panel('another', blue) +
          panel('calendar', order === 'moved' ? blue + red : order === 'duplicate' ? blue + red + blue : red + blue) +
          (order === 'rebound' ? '<script>document.addEventListener("toggle",e=>e.target.className="so-oi-first",true)</script>' : '') +
          '<script>window.__siteoriginPreview={key:"preview",mounted:true}</script><script type="module" src="../bridge.js"></script>'
      )
    );
  }
  put(
    'open-panel/index.html',
    page(
      'Course dates',
      'body{padding-top:3000px}details{margin:0 35px}summary{height:41px}button{width:200px;height:42px}',
      '<details data-so-node="dates" data-so-ctx="page:p"><summary>Dates</summary><button>Reserve a place</button></details>' +
        '<script>window.__siteoriginPreview={key:"preview",mounted:true}</script><script type="module" src="../bridge.js"></script>'
    )
  );
  put(
    'swapped/index.html',
    page(
      'Places',
      '',
      `
    <details><summary>Locations</summary>North</details>
    <script>
      const d=document.querySelector('details');
      d.addEventListener('toggle',()=>{ if(d.open)d.outerHTML='<details open><summary>Locations</summary>South</details>'; });
      window.__siteoriginPreview={mounted:true};
    </script>
  `
    )
  );
  put('mount-fails/index.html', page('Fails', '', `<script>window.__siteoriginPreview={mounted:false,error:'It threw.'}</script>`));
  // A font file the server delivers whole that is no font: no request fails, the face does.
  put(
    'bad-font/index.html',
    page(
      'Bad font',
      "@font-face{font-family:Bad;src:url(/client/corrupt.png) format('woff2');font-display:block}body{font-family:Bad}",
      '<p>Bad type</p>'
    )
  );
  // A background the server delivers whole that cannot be drawn: never among the page's images, nor a failed request.
  put(
    'bad-background/index.html',
    page('Bad background', '.hero{height:200px;background:url(/client/corrupt.png) #ccc}', '<div class="hero">Hero</div>')
  );
  // A background offering two pictures, the one painted at one pixel per pixel there, the other missing.
  put(
    'image-set/index.html',
    page(
      'Image set',
      '.hero{height:200px;background-image:image-set(url(/client/blue.png) 1x, url(/client/missing-2x.png) 2x)}',
      '<div class="hero">Hero</div>'
    )
  );
  // A background on a ::before that is never drawn (it has no content), of a file that arrives but cannot be drawn.
  put(
    'undrawn/index.html',
    page('Undrawn', '.hero{height:200px}.hero::before{content:none;background:url(/client/corrupt.png)}', '<div class="hero">Hero</div>')
  );
  // An image-set() whose painted picture arrives whole but cannot be drawn.
  put(
    'bad-set/index.html',
    page(
      'Bad set',
      '.hero{height:200px;background-image:image-set(url(/client/corrupt.png) 1x, url(/client/blue.png) 2x)}',
      '<div class="hero">Hero</div>'
    )
  );
  put('über/index.html', page('Über', '', '<p>Über uns</p>'));
  put('broken/index.html', page('Broken', '', '<img src="/client/corrupt.png" width="40" height="40">'));
  put(
    'analytics/index.html',
    page('Analytics', '', '<p>Counted</p>').replace(
      '</head>',
      '<script src="https://cdn.usefathom.com/script.js" data-site="ABCDEFGH" data-spa="auto" defer></script></head>'
    )
  );
  put(
    'blocked-style/index.html',
    page('Blocked', '', '<p>Unstyled</p>').replace('</head>', '<link rel="stylesheet" href="/client/blocked.css"></head>')
  );
  // A page's words, as a generated page lays them out: a header and footer around its main landmark, and text that is
  // shown at one width only, hidden, transparent or kept from assistive technology.
  put(
    'copy/index.html',
    page(
      'Copy',
      '.so-state-off:not(#so-print){display:none!important}.desk{display:block}.phone{display:none}@media (max-width: 600px){.desk{display:none}.phone{display:block}}.badge{display:inline-block;padding:0 4px}.btn{display:inline-block}.flex{display:inline-flex}',
      `<header><nav><a href="/">Site menu</a></nav></header>
      <main id="main">
        <h1>Follow the <span class="badge">covered</span> route</h1>
        <p>Take the <em>covered</em> <strong>route</strong> from the car park,<br>then the lift to <a class="flex" href="#"><span>level 2</span></a>.</p>
        <ul><li>Step-free entrance</li><li><p>Ramp at the back</p><p>with a rail</p></li></ul>
        <ul><li>Second list</li></ul>
        <ol><li>Take the lift</li><li>Turn left</li></ol>
        <h2>First<span style="display:block">Second</span>Third</h2>
        <div><span style="display:contents"><span>Shown through a wrapper</span></span></div>
        <div>Call us<a class="btn" href="#">Book now</a>today</div>
        <div>Before a box<div style="height:1em"></div>after it</div>
        <details><summary>More</summary>Folded words</details>
        <p class="desk">Wide directions</p><p class="phone">Phone directions</p>
        <p hidden>Hidden words</p><p style="opacity:0">Faded words</p><p aria-hidden="true">Decorative words</p>
        <div style="visibility:hidden">Invisible <span style="visibility:visible">but this</span></div>
        <p>Choose <select><option>Option words</option><option>Other option</option></select> a time<span aria-hidden="true">Icon words</span><span style="opacity:0">Faded inline</span>. Try <span class="badge">this</span>.</p>
        <ul class="cards"><li><h2>Card title</h2><p>Card excerpt</p></li></ul>
        <h3>Opening   hours</h3>
        <p>Phone us<a class="btn" href="#">Book now</a>today</p>
        <details><summary><h4>FAQ</h4></summary><p>Folded answer</p></details>
        <details name="g"><summary>One</summary>Answer one</details><details name="g"><summary>Two</summary>Answer two</details>
        <div role="tabpanel" data-tab-label="Second tab" hidden class="so-state-off"><p>Second tab words</p><script>window.panel = "Panel script"</script><p aria-hidden="true">Panel decoration</p></div>
        <ul><li><h2 hidden>Gone</h2>Item under a hidden heading</li></ul>
        <ul><li>Parent <ol><li>Child</li></ol> tail</li></ul>
        <ul><li>Options<div><ul style="display:contents"><li>Basic</li></ul></div>Details</li></ul>
        <script>window.secret = "Script words";</script>
        <select><option>Option words</option></select>
      </main>
      <footer><p>Footer words</p></footer>`
    )
  );
  put('plain-main/index.html', page('Plain main', '', '<p>Outside</p><main><p>Inside</p></main>'));
  put('boxless-main/index.html', page('Boxless main', '', '<main id="main" style="display:contents"><p>Visible copy</p></main>'));
  put('hidden-main/index.html', page('Hidden main', '', '<main aria-hidden="true">Kept from readers<p>and this</p></main>'));
  put(
    'lazy/index.html',
    page('Lazy', '', `${tall(3000)}<img id="late" loading="lazy" src="/client/blue.png" width="40" height="40" style="display:block">`)
  );
  // A generated page's photo far below the first screen with an entrance (#5825): lazy, so it is fetched only once the
  // walk down the page asks for it, in a gray frame that shows wherever the photo is not drawn.
  put('photo.png', await png(40, 40, { r: 0, g: 0, b: 255 }));
  put(
    'entrance/index.html',
    page(
      'Entrance',
      `${appearCss()}.so-img-frame{display:block;width:400px;height:300px;background:#808080;overflow:hidden}.so-img-frame picture,.so-img-frame img{display:block;width:100%;height:100%}`,
      `<main id="main"><div style="height:3000px">Top</div><span class="so-img so-img-frame"><picture><img data-appear="settle" loading="lazy" src="/client/photo.png" alt="" width="400" height="300"></picture></span><div style="height:3000px"></div></main><script type="module">${appearJs()}\nobserveAppear();</script>`
    )
  );
  // A section an entrance of the page's own still holds unseen whatever the visitor asked for, beside menus the picture
  // would not show anyway: one not laid out at all, and one closed by its own transparency.
  put(
    'held/index.html',
    page(
      'Held',
      '[data-appear-state="waiting"]{opacity:0}',
      '<section data-appear="lift" data-appear-state="waiting"><p>Below</p></section><nav hidden><p data-appear="fade" data-appear-state="waiting">Menu</p></nav><nav style="opacity:0"><p data-appear="fade" data-appear-state="waiting">Faded menu</p></nav>'
    )
  );
  // A generated looping clip with no poster (generator/video.ts): muted, fetched for its metadata only, and held still
  // for a visitor who asks for reduced motion, as the picture's visitor does (#5825).
  copyFileSync('tests/fixtures/green.webm', join(root, 'green.webm'));
  put(
    'clip/index.html',
    page(
      'Clip',
      'video{display:block;width:160px;height:120px;background:#808080}',
      `<div style="height:1200px">Top</div><video src="/client/green.webm" muted loop playsinline preload="metadata"></video><div style="height:600px"></div><script>const v = document.querySelector('video'); if (matchMedia('(prefers-reduced-motion: reduce)').matches) v.pause(); else v.play().catch(() => {});</script>`
    )
  );
  // A lazy picture far down the page that the page puts in only once the walk down it is over, so it has not started
  // loading when the picture is taken (#5825).
  put(
    'late-lazy/index.html',
    page(
      'Late lazy',
      '',
      `<div style="height:5000px">Top</div><script>let deep = false; addEventListener('scroll', () => { if (scrollY > 2000) deep = true; else if (deep && scrollY === 0 && !document.getElementById('late')) { const i = new Image(40, 40); i.id = 'late'; i.loading = 'lazy'; i.src = '/client/blue.png'; i.style.display = 'block'; document.body.append(i); } });</script>`
    )
  );
  server = await previews.serve(root, '/client');
  if (browserInstalled) browser = await chromium.launch();
});

afterAll(async () => {
  await browser?.close();
  previews.stopAll();
  rmSync(root, { recursive: true, force: true });
});

/** A fresh page and a DevTools session on it, as the app opens a fresh hidden window for each picture. */
async function session(setup?: (context: BrowserContext) => Promise<void>): Promise<{ cdp: CdpPage; close: () => Promise<void> }> {
  const context = await browser.newContext({ viewport: null });
  await setup?.(context);
  const p = await context.newPage();
  const s: CDPSession = await context.newCDPSession(p);
  return {
    cdp: reviewCdp(s),
    close: () => context.close()
  };
}

async function shoot(path: string, width: number, opts: ShotOptions = {}, setup?: (context: BrowserContext) => Promise<void>) {
  const { cdp, close } = await session(setup);
  try {
    return await shootReviewPage(cdp, new URL(path, server).href, width, opts);
  } finally {
    await close();
  }
}

/** The colour of the picture's pixel at (x, y). */
async function pixel(image: Buffer, x: number, y: number) {
  const { data, info } = await sharp(image).raw().toBuffer({ resolveWithObject: true });
  const i = (y * info.width + x) * info.channels;
  return [data[i], data[i + 1], data[i + 2]];
}

describe.skipIf(!browserInstalled)('a review page pictured in Chromium', () => {
  it.each([true, false])('aligns right-to-left overflow in the image and the returned page coordinates (full raster %s)', async (whole) => {
    const target = { ctx: 'page:p', node: 'card', items: '' };
    const shot = await shoot('rtl-overflow/', 390, { mounts: true, frame: { view: 'page', target, preferPageRaster: whole } });
    if (!shot.ok) throw new Error(shot.detail);
    const card = { x: 10, y: 30, width: 40, height: 40 };
    expect(shot.geometry).toMatchObject({ matches: [card] });
    expect(shot.clip).toEqual(whole ? undefined : card);
    expect(await pixel(shot.png, whole ? 30 : 20, whole ? 50 : 20)).toEqual([255, 0, 0]);
    if (whole) expect(await pixel(shot.png, 51, 50)).toEqual([0, 0, 255]);
  });

  it.each(['page', 'annotated', 'wireframe'] as const)(
    'rejects a %s crop whose element moves between measurement and paint',
    async (view) => {
      const { cdp, close } = await session();
      const page: CdpPage = {
        listen: cdp.listen,
        async send(method, ...args) {
          if (method === 'Page.captureScreenshot')
            await cdp.send('Runtime.evaluate', { expression: "document.querySelector('#card').style.top='100px'" });
          return cdp.send(method, ...args);
        }
      };
      try {
        const frame = { view, target: { ctx: 'page:p', node: 'card', items: '' } };
        const shot = await shootReviewPage(page, new URL('rtl-overflow/', server).href, 390, { mounts: true, frame });
        expect(shot).toMatchObject({ ok: false, detail: expect.stringMatching(/moved|changed|stable/) });
      } finally {
        await close();
      }
    }
  );

  it('opens only the requested native summary and keeps the next capture closed', async () => {
    for (const occurrence of [1, 2, undefined]) {
      const frame = { view: 'page' as const, ...(occurrence ? { openDisclosure: { name: 'Hours', occurrence } } : {}) };
      const shot = await shoot('repeated/', 390, { mounts: true, frame });
      if (!shot.ok) throw new Error(shot.detail);
      const colour = occurrence === 1 ? [255, 0, 0] : occurrence === 2 ? [0, 0, 255] : [255, 255, 255];
      expect(await pixel(shot.png, 200, occurrence === 1 ? 50 : 90)).toEqual(colour);
    }
  });

  it('crops a native disclosure with its full answer even beyond the page capture limit', async () => {
    const frame = { view: 'page' as const, area: 'disclosure' as const, openDisclosure: 'Times' };
    const shot = await shoot('far/', 390, { mounts: true, frame });
    if (!shot.ok) throw new Error(shot.detail);
    expect(shot.disclosure).toEqual({ x: 35, y: 17000, width: 320, height: 83 });
    expect(shot.clip).toEqual({ x: 23, y: 16988, width: 344, height: 95 });
    expect(await pixel(shot.png, 50, 91)).toEqual([0, 0, 255]);
    const styled = await shoot('far/', 390, {
      mounts: true,
      frame: { ...frame, control: { name: 'Call', state: 'hover' }, padding: 0, withRest: true }
    });
    if (!styled.ok) throw new Error(styled.detail);
    expect(styled.clip).toEqual(shot.disclosure);
    expect(styled.control?.area).toEqual({ x: 35, y: 17041, width: 320, height: 42 });
    expect(styled.atRest?.clip).toEqual(shot.disclosure);
    expect(await pixel(styled.png, 50, 61)).toEqual([255, 0, 0]);
    expect(await pixel(styled.atRest!.png, 50, 61)).toEqual([0, 0, 255]);
  });

  it.each(['control', 'disclosure', undefined] as const)('draws the actual %s crop of an open panel below the fold', async (area) => {
    const control = area === 'control' ? { name: 'Reserve a place', state: 'hover' as const } : undefined;
    const frame = { view: 'wireframe' as const, area, openDisclosure: 'Dates', control };
    const shot = await shoot('open-panel/', 390, { mounts: true, frame });
    if (!shot.ok) throw new Error(shot.detail);
    expect(shot.disclosure).toEqual({ x: 35, y: 3000, width: 320, height: 83 });
    expect(shot.geometry).toMatchObject({
      blocks: expect.arrayContaining([
        expect.objectContaining({ kind: 'group', desc: expect.objectContaining({ node: 'dates' }) }),
        expect.objectContaining({ kind: 'control', box: { x: 35, y: 3041, width: 200, height: 42 } })
      ])
    });
  });

  it('keeps the same panel in the resting wireframe when it lies below the first screen', async () => {
    const frame = { view: 'wireframe' as const, restAnchor: { x: 35, y: 3000, width: 320, height: 83 } };
    const shot = await shoot('open-panel/', 390, { mounts: true, frame });
    if (!shot.ok) throw new Error(shot.detail);
    expect(shot.disclosure).toBeUndefined();
    expect(shot.geometry).toMatchObject({
      blocks: expect.arrayContaining([expect.objectContaining({ kind: 'group', box: { x: 35, y: 3000, width: 320, height: 41 } })])
    });
    expect(shot.geometry).not.toMatchObject({ blocks: expect.arrayContaining([expect.objectContaining({ kind: 'control' })]) });
  });

  it('follows one local FAQ item through a rename and reorder without opening another section', async () => {
    const item = { ctx: 'page:p', node: 'calendar', items: '', partItem: 'b%2C1%25' };
    const frame = { view: 'page' as const, openDisclosure: { item } };
    for (const [order, y] of [
      ['start', 80],
      ['moved', 40]
    ] as const) {
      const shot = await shoot('ordered-' + order + '/', 390, { mounts: true, frame });
      if (!shot.ok) throw new Error(shot.detail);
      expect(shot.disclosure).toEqual({ x: 0, y, width: 390, height: 80 });
      expect(await pixel(shot.png, 200, y + 60)).toEqual([0, 0, 255]);
    }
    for (const mismatch of [{ node: 'missing' }, { part: 'price' }, { partItem: 'missing' }, { ctx: 'page:other' }, { items: 'outer' }]) {
      const openDisclosure = { item: { ...item, ...mismatch } };
      const shot = await shoot('ordered-start/', 390, { mounts: true, frame: { ...frame, openDisclosure } });
      expect(shot).toMatchObject({ ok: false, detail: expect.stringMatching(/item/) });
    }
    for (const order of ['duplicate', 'rebound']) {
      const failed = await shoot('ordered-' + order + '/', 390, { mounts: true, frame });
      expect(failed).toMatchObject({ ok: false, detail: expect.stringMatching(/item/) });
    }
  });

  it('rejects a replacement with the same name and expanded state during capture', async () => {
    const frame = { view: 'page' as const, openDisclosure: 'Locations' };
    expect(await shoot('swapped/', 390, { mounts: true, frame })).toMatchObject({
      ok: false,
      detail: expect.stringMatching(/disclosure changed/)
    });
  });

  it('captures the requested palette with reduced motion still on', async () => {
    for (const scheme of ['dark', 'light'] as const) {
      const shot = await shoot('palette/', 390, { scheme });
      expect(shot.ok).toBe(true);
      if (!shot.ok) return;
      expect(await pixel(shot.png, 10, 10)).toEqual(scheme === 'dark' ? [18, 52, 86] : [255, 255, 255]);
    }
  });

  it('does not report a closed menu as open or operate it outside an isolated preview', async () => {
    const frame = { view: 'page' as const, openDisclosure: 'Menu' };
    expect(await shoot('menu/', 390, { frame })).toMatchObject({ ok: false, detail: expect.stringMatching(/only.*isolated/) });
    expect(await shoot('menu/', 390, { mounts: true, frame })).toMatchObject({ ok: false, detail: expect.stringMatching(/closed while/) });
  });

  it.each(['hover', 'focus-visible'] as const)('shows a control’s %s styles and its parent without operating the page', async (state) => {
    const control = { name: 'Join', occurrence: 2, state };
    const frame = { view: 'page' as const, control };
    const shot = await shoot('states/', 390, { mounts: true, frame });
    expect(shot).toMatchObject({ ok: true, control: { role: 'link', area: { x: 0, y: 2360, width: 90, height: 30 } } });
    if (!shot.ok || !shot.clip) throw new Error('Expected a cropped picture');
    const y = 2360 - shot.clip.y;
    expect(y).toBeGreaterThan(0);
    expect(y + 70).toBeLessThan(shot.clip.height);
    expect(await pixel(shot.png, 78, y + 24)).toEqual(state === 'hover' ? [255, 136, 0] : [204, 34, 85]);
    expect(await pixel(shot.png, 190, y + 45)).toEqual(state === 'hover' ? [0, 102, 34] : [68, 51, 187]);
    const area = { x: 178, y: 2394, width: 22, height: 12 };
    const plain = await shoot('states/', 390, { mounts: true, frame: { view: 'page', area } });
    if (!plain.ok) throw new Error(plain.detail);
    expect(await pixel(plain.png, 4, 4)).toEqual([255, 255, 255]);
    const cropped = await shoot('states/', 390, { mounts: true, frame: { ...frame, area } });
    if (!cropped.ok) throw new Error(cropped.detail);
    expect(cropped.clip).toEqual(area);
    expect(await pixel(cropped.png, 4, 4)).toEqual(state === 'hover' ? [0, 102, 34] : [68, 51, 187]);
  });

  it('rejects ambiguous, absent and disabled controls and restricts styling to isolated previews', async () => {
    const request = (name: string, occurrence?: number, mounts = true) =>
      shoot('states/', 390, { mounts, frame: { view: 'page', control: { name, occurrence, state: 'focus-visible' } } });
    expect(await request('Join')).toMatchObject({ ok: false, detail: expect.stringMatching(/occurrence/) });
    expect(await request('Join', 3)).toMatchObject({ ok: false, detail: expect.stringMatching(/occurrence/) });
    expect(await request('Closed')).toMatchObject({ ok: false, detail: expect.stringMatching(/focus/) });
    expect(await request('More dates')).toMatchObject({ ok: false, detail: expect.stringMatching(/inspect_outline/) });
    expect(await request('Join', 2, false)).toMatchObject({ ok: false, detail: expect.stringMatching(/isolated/) });
  });

  it('reads newly revealed content and can style one control in an open disclosure', async () => {
    const at = async (name: string, openDisclosure?: string) => {
      const { cdp, close } = await session();
      try {
        const outline = { openDisclosure, offset: 0, limit: 30, control: { name, state: 'hover' as const } };
        const result = await shootReviewPage(cdp, new URL('states/', server).href, 390, { mounts: true }, outline);
        if (!result.ok) throw new Error(result.detail);
        return result.outline.items;
      } finally {
        await close();
      }
    };
    const items = await at('See dates');
    expect(items).toContainEqual(expect.objectContaining({ role: 'heading', name: 'July classes' }));
    expect(items.filter((i) => i.name === 'Join')).toMatchObject([{ occurrence: 1 }, { occurrence: 2 }]);
    expect(await at('More dates', 'Next')).toContainEqual(expect.objectContaining({ role: 'button', name: 'More dates' }));
  });

  it('limits Tab to isolated previews and measures both orders of the same open disclosure', async () => {
    const url = new URL('states/', server).href;
    const query = {
      order: 'tab' as const,
      openDisclosure: 'Next',
      offset: 0,
      limit: 30,
      orderOnly: true,
      compareReading: true,
      group: 'controls' as const
    };
    const { cdp, close } = await session();
    try {
      const refused = await shootReviewPage(cdp, url, 390, {}, { ...query, openDisclosure: undefined });
      expect(refused).toMatchObject({ ok: false, detail: expect.stringMatching(/isolated preview/) });
      const result = await shootReviewPage(cdp, url, 390, { mounts: true }, query);
      if (!result.ok) throw new Error(result.detail);
      const { items, reading } = result.outline;
      expect(items.map((i) => i.name)).toEqual(['See dates', 'Before hover', 'Replace me', 'Next', 'More dates']);
      expect(reading?.items.map((i) => i.name)).toEqual(['Closed', 'See dates', 'Before hover', 'Replace me', 'Next', 'More dates']);
      expect(items.find((i) => i.name === 'Next')).toMatchObject({ expanded: true });
    } finally {
      await close();
    }
  });

  it.each(['hover', 'focus-visible'] as const)(
    'compares %s and rest inside the same open disclosure at their own page heights',
    async (state) => {
      const frame = {
        view: 'page' as const,
        withRest: true,
        preferPageRaster: true,
        openDisclosure: 'Menu',
        control: { name: 'Classes', state }
      };
      const shot = await shoot('state-pair/', 390, { mounts: true, frame });
      if (!shot.ok) throw new Error(shot.detail);
      expect(shot.atRest).toMatchObject({ ok: true });
      expect(shot.atRest).not.toHaveProperty('control');
      expect(shot.height - shot.atRest!.height).toBe(400);
      expect(await pixel(shot.png, 100, 480)).toEqual([255, 51, 0]);
      expect(await pixel(shot.atRest!.png, 100, 480)).toEqual([0, 102, 255]);
    }
  );

  it.each([
    ['state-pair/', 'Classes'],
    ['rest-blue/', 'Show bio']
  ])('uses the taller height for both area captures when the interaction crosses the raster limit on %s', async (path, name) => {
    const area = { x: 0, y: 0, width: 155, height: 60 };
    const frame = {
      view: 'page' as const,
      withRest: true,
      preferPageRaster: true,
      area,
      control: { name, state: 'hover' as const },
      ...(name === 'Classes' ? { openDisclosure: 'Menu' } : {})
    };
    const shot = await shoot(path, 1280, { mounts: true, frame });
    if (!shot.ok || !shot.atRest) throw new Error(shot.ok ? 'Missing resting picture' : shot.detail);
    expect(Math.min(shot.height, shot.atRest.height) * 1280).toBeLessThan(6_000_000);
    expect(Math.max(shot.height, shot.atRest.height) * 1280).toBeGreaterThan(6_000_000);
    expect(shot.clip).toEqual(area);
    expect(shot.atRest.clip).toEqual(area);
  });

  it('crops both sides of a styled link below the fold on a page too large to compare in full', async () => {
    const frame = {
      view: 'page' as const,
      withRest: true,
      area: 'control' as const,
      preferPageRaster: true,
      control: { name: 'Join', state: 'hover' as const, occurrence: 2 }
    };
    const shot = await shoot('states/', 2200, { mounts: true, frame });
    if (!shot.ok || !shot.atRest) throw new Error(shot.ok ? 'Missing resting picture' : shot.detail);
    const clip = { x: 0, y: 2348, width: 102, height: 54 };
    expect(shot.clip).toEqual(clip);
    expect(shot.atRest.clip).toEqual(clip);
    expect(await pixel(shot.png, 30, 34)).toEqual([255, 136, 0]);
    expect(await pixel(shot.atRest.png, 30, 34)).toEqual([255, 255, 255]);
  });

  it('loads and verifies lazy images visible only after a hover style is released', async () => {
    const frame = {
      view: 'page' as const,
      withRest: true,
      preferPageRaster: true,
      control: { name: 'Show bio', state: 'hover' as const }
    };
    const shot = await shoot('rest-blue/', 390, { mounts: true, frame });
    if (!shot.ok || !shot.atRest) throw new Error(shot.ok ? 'Missing resting picture' : shot.detail);
    expect(shot.height).toBeLessThan(4900);
    expect(await pixel(shot.atRest.png, 24, 4970)).toEqual([0, 0, 255]);
    expect(await shoot('rest-corrupt/', 390, { mounts: true, frame })).toMatchObject({
      ok: false,
      reason: 'assets',
      detail: expect.stringContaining('/client/corrupt.png')
    });
  });

  it('refuses a control comparison if a later render of either state changes', async () => {
    const frame = {
      view: 'page' as const,
      withRest: true,
      preferPageRaster: true,
      control: { name: 'Before hover', state: 'hover' as const }
    };
    for (const change of [3, 4]) {
      const { cdp, close } = await session();
      let pictures = 0;
      const page: CdpPage = {
        listen: cdp.listen,
        async send(method, ...args) {
          if (method === 'Page.captureScreenshot' && ++pictures === change) {
            await cdp.send('Runtime.evaluate', { expression: "document.body.style.background = '#fafafa'" });
          }
          return cdp.send(method, ...args);
        }
      };
      try {
        const shot = await shootReviewPage(page, new URL('states/', server).href, 390, { mounts: true, frame });
        expect(shot).toMatchObject({ ok: false, detail: expect.stringMatching(/stable/) });
        expect(pictures).toBe(change);
      } finally {
        await close();
      }
    }
  });

  it('tracks the same control when CSS reveals a different name, and never follows a replacement', async () => {
    const hover = (name: string) => shoot('states/', 390, { mounts: true, frame: { view: 'page', control: { name, state: 'hover' } } });
    expect(await hover('Before hover')).toMatchObject({ ok: true, control: { role: 'button' } });
    expect(await hover('Replace me')).toMatchObject({ ok: false });
  });

  it('compares a returned pixel rectangle on the same raster as the full page and keeps tall-page crops bounded', async () => {
    const area = { x: 53, y: 1086, width: 319, height: 486 };
    const frame = { view: 'page' as const, preferPageRaster: true };
    const page = await shoot('', 390, { frame });
    const crop = await shoot('', 390, { frame: { ...frame, area } });
    if (!page.ok || !crop.ok) throw new Error('Both comparison captures should succeed.');
    expect(crop.clip).toBeUndefined();
    expect(crop.png.equals(page.png)).toBe(true);
    for (const width of [240, 1280]) {
      const small = { ...area, width: 180 };
      const tall = await shoot('very-tall/', width, { frame: { ...frame, area: small } });
      expect(tall).toMatchObject({ ok: true, height: 22000, clip: small });
    }
  });

  it('keeps a lazy photo hidden through the first scroll and locates the link by its image name', async () => {
    const frame = {
      view: 'page' as const,
      preferPageRaster: true,
      withRest: true,
      control: { name: 'View ceramics', state: 'focus-visible' as const }
    };
    let release!: () => void;
    const reached = new Promise<void>((resolve) => {
      release = resolve;
    });
    const shot = await shoot('waiting-photo/', 390, { frame, mounts: true }, async (ctx) => {
      await ctx.exposeFunction('releaseImage', release);
      await ctx.route('**/client/blue.png', async (route) => {
        await reached;
        await route.continue();
      });
    });
    if (!shot.ok || !shot.atRest) throw new Error(shot.ok ? 'Missing resting picture' : shot.detail);
    expect(shot.control).toMatchObject({ role: 'link', area: { x: 0, y: 4600, width: 40, height: 40 } });
    for (const frame of [shot, shot.atRest]) {
      expect(await pixel(frame.png, 20, 4620)).toEqual([0, 0, 255]);
      // The photo has its own 10px clip. Preserve it on both pictures.
      expect(await pixel(frame.png, 35, 4620)).toEqual([0, 255, 0]);
    }
    expect(await pixel(shot.png, 41, 4620)).toEqual([255, 0, 0]);
    expect(await pixel(shot.atRest.png, 41, 4620)).toEqual([0, 255, 0]);
  });

  it('defers the first paint of a comparison until the isolated page is ready, then restores its own opacity', async () => {
    const frame = { view: 'page' as const, preferPageRaster: true };
    const review = await shoot('first-paint/', 390, { frame });
    const mounted = await shoot('first-paint/', 390, { frame, mounts: true });
    if (!review.ok || !mounted.ok) throw new Error('Expected two complete pictures.');
    // 80% opaque over a white viewport. Use the reference's rounding.
    const reference = await pixel(review.png, 100, 100);
    const blend = reference[1];
    expect(blend).toBeGreaterThanOrEqual(50);
    expect(blend).toBeLessThanOrEqual(51);
    expect(reference).toEqual([255, blend, blend]);
    expect(await pixel(mounted.png, 100, 100)).toEqual([blend, 255, blend]);
    expect(await pixel(mounted.png, 12, 12)).toEqual([blend, blend, 255]);
  });

  it('samples a member portrait, coordinate crop and band from the same pixels while keeping tall-page targets usable', async () => {
    const target = { ctx: 'page', node: 'profile', items: '' };
    const area = { x: 20, y: 0, width: 128, height: 117 };
    const take = (height: number, detail: Partial<NonNullable<ShotOptions['frame']>> = {}) =>
      shoot('profile-' + height + '/', 240, { mounts: true, frame: { view: 'page', preferPageRaster: true, ...detail } });
    const reference = await take(1200);
    if (!reference.ok) throw new Error(reference.detail);
    expect(await pixel(reference.png, 60, 60)).toEqual([0, 0, 255]);
    for (const detail of [{ target }, { area }, { from: 0, height: area.height }]) {
      const shot = await take(1200, detail);
      if (!shot.ok) throw new Error(shot.detail);
      expect(shot.clip).toBeUndefined();
      expect(shot.png.equals(reference.png)).toBe(true);
    }
    expect(await take(22000, { target })).toMatchObject({ ok: true, clip: area });
    expect(await take(22000, { height: 80 })).toMatchObject({ ok: true, clip: { x: 0, y: 0, width: 240, height: 80 } });
    expect(await take(22000)).toMatchObject({ ok: false, reason: 'too-tall' });
  });

  it('pictures exactly the requested area beyond the full page height limit', async () => {
    const area = { x: 20, y: 21940, width: 233, height: 60 };
    const shot = await shoot('very-tall/', 390, { frame: { view: 'page', area } });
    expect(shot).toMatchObject({ ok: true, height: 22000, clip: area });
    if (!shot.ok) return;
    expect(await sharp(shot.png).metadata()).toMatchObject({ width: 233, height: 60 });
    expect(await pixel(shot.png, 0, 19)).toEqual([255, 255, 255]);
    expect(await pixel(shot.png, 232, 20)).toEqual([255, 0, 0]);
    expect(await pixel(shot.png, 232, 59)).toEqual([255, 0, 0]);
    expect(await shoot('very-tall/', 390, { frame: { view: 'page', height: 'full' } })).toMatchObject({ ok: false, reason: 'too-tall' });
  });

  it('pictures the whole page at the width asked for, down to its last row', async () => {
    const shot = await shoot('./', 1440);
    expect(shot.ok).toBe(true);
    if (!shot.ok) return;
    expect(shot.height).toBe(2600);
    expect(await sharp(shot.png).metadata()).toMatchObject({ width: 1440, height: 2600 });
    expect(await pixel(shot.png, 700, 2590)).toEqual([255, 0, 0]);
    expect(await pixel(shot.png, 700, 10)).toEqual([255, 255, 255]);
  });

  it('pictures a page whose analytics script the window leaves out, as the app’s hidden window does (#1485)', async () => {
    // The app's capture window cancels an integration's script (main/hidden-page), which Chromium reports as blocked.
    const blocked = async (context: BrowserContext) =>
      void (await context.route('https://cdn.usefathom.com/**', (route) => route.abort('blockedbyclient')));
    expect(await shoot('analytics/', 800, {}, blocked)).toMatchObject({ ok: true });
    // Anything else left out is still a page that did not load whole.
    const stylesheet = async (context: BrowserContext) =>
      void (await context.route('**/client/blocked.css', (route) => route.abort('blockedbyclient')));
    expect(await shoot('blocked-style/', 800, {}, stylesheet)).toMatchObject({ ok: false, reason: 'assets' });
  });

  it('reads the words of the page it pictured, as laid out at its width, with its shell, folded and tabbed copy, and nothing it does not show (#1863, #2139)', async () => {
    const desk = await shoot('copy/', 1440);
    expect(desk.ok).toBe(true);
    if (!desk.ok) return;
    const blocks = [
      { type: 'group', text: 'Header' },
      { type: 'text', text: 'Site menu' },
      { type: 'group', text: 'Page content' },
      { type: 'heading', level: 1, text: 'Follow the covered route' },
      { type: 'text', text: 'Take the covered route from the car park, then the lift to level 2.' },
      { type: 'item', list: 0, ordered: false, text: 'Step-free entrance' },
      { type: 'item', list: 0, ordered: false, text: 'Ramp at the back with a rail' },
      { type: 'item', list: 1, ordered: false, text: 'Second list' },
      { type: 'item', list: 2, ordered: true, text: 'Take the lift' },
      { type: 'item', list: 2, ordered: true, text: 'Turn left' },
      { type: 'heading', level: 2, text: 'First Second Third' },
      { type: 'text', text: 'Shown through a wrapper' },
      { type: 'text', text: 'Call us Book now today' },
      { type: 'text', text: 'Before a box' },
      { type: 'text', text: 'after it' },
      { type: 'text', text: 'More' },
      { type: 'text', text: 'Folded words' },
      { type: 'text', text: 'Wide directions' },
      { type: 'text', text: 'but this' },
      { type: 'text', text: 'Choose a time. Try this.' },
      { type: 'heading', level: 2, text: 'Card title' },
      { type: 'text', text: 'Card excerpt' },
      { type: 'heading', level: 3, text: 'Opening hours' },
      { type: 'text', text: 'Phone us Book now today' },
      { type: 'heading', level: 4, text: 'FAQ' },
      { type: 'text', text: 'Folded answer' },
      { type: 'text', text: 'One' },
      { type: 'text', text: 'Answer one' },
      { type: 'text', text: 'Two' },
      { type: 'text', text: 'Answer two' },
      { type: 'group', text: 'Tab: Second tab' },
      { type: 'text', text: 'Second tab words' },
      { type: 'item', list: 3, ordered: false, text: 'Item under a hidden heading' },
      { type: 'item', list: 4, ordered: false, text: 'Parent tail' },
      { type: 'item', list: 5, ordered: true, text: 'Child' },
      { type: 'item', list: 6, ordered: false, text: 'Options Details' },
      { type: 'item', list: 7, ordered: false, text: 'Basic' },
      { type: 'group', text: 'Footer' },
      { type: 'text', text: 'Footer words' }
    ];
    expect(desk.copy).toEqual({ complete: true, blocks });
    // At a phone width, the phone's words in place of the desktop's, and the rest as they were.
    const phone = await shoot('copy/', 390);
    expect(phone.ok && phone.copy).toEqual({
      complete: true,
      blocks: blocks.map((b) => (b.text === 'Wide directions' ? { ...b, text: 'Phone directions' } : b))
    });
    // A main landmark without the generator's id, else the whole body; a main kept from assistive technology gives none.
    expect(await shoot('plain-main/', 800)).toMatchObject({
      ok: true,
      copy: { complete: true, blocks: [{ type: 'text', text: 'Inside' }] }
    });
    expect(await shoot('über/', 800)).toMatchObject({ ok: true, copy: { complete: true, blocks: [{ type: 'text', text: 'Über uns' }] } });
    expect(await shoot('hidden-main/', 800)).toMatchObject({ ok: true, copy: { complete: true, blocks: [] } });
    // A main laid out without a box of its own still shows its children.
    expect(await shoot('boxless-main/', 800)).toMatchObject({
      ok: true,
      copy: { complete: true, blocks: [{ type: 'text', text: 'Visible copy' }] }
    });
  });

  it('lays the page out at a phone width', async () => {
    const shot = await shoot('narrow/', 390);
    expect(shot.ok).toBe(true);
    if (!shot.ok) return;
    // A page shorter than the screen is pictured as the screen shows it.
    expect(await sharp(shot.png).metadata()).toMatchObject({ width: 390, height: 900 });
    expect(await pixel(shot.png, 10, 10)).toEqual([0, 255, 0]);
  });

  it('waits for a web font that arrives', async () => {
    expect(await shoot('font/', 800)).toMatchObject({ ok: true });
  });

  it('loads a lazy image far below the first screen before the picture', async () => {
    const shot = await shoot('lazy/', 800);
    expect(shot.ok).toBe(true);
    if (shot.ok) expect(await pixel(shot.png, 20, 3020)).toEqual([0, 0, 255]);
  });

  it('captures the visible slide when later slides are still waiting to enter a horizontal track', async () => {
    for (const width of [390, 1280]) {
      for (const mounts of [true, false]) {
        const fetched: string[] = [];
        const shot = await shoot('carousel/', width, { mounts }, async (context) => {
          context.on('request', (request) => fetched.push(new URL(request.url()).pathname));
        });
        if (!shot.ok) throw new Error(shot.detail);
        expect(await pixel(shot.png, width - 10, 31)).toEqual([0, 0, 255]);
        expect(fetched).toContain('/client/slide0.png');
        expect(fetched).not.toContain('/client/slide11.png');
      }
    }
    expect(await shoot('carousel-broken/', 1280)).toMatchObject({
      ok: false,
      reason: 'assets',
      detail: expect.stringContaining('corrupt.png')
    });
  });

  it('pictures a photo below the carousel even if another copy is a deferred slide', async () => {
    const shot = await shoot('carousel-reused/', 390, { timeoutMs: 4000 });
    if (!shot.ok) throw new Error(shot.detail);
    expect(await pixel(shot.png, 175, 2100)).toEqual([0, 0, 255]);
  });

  it('uses the rendered width for lazy auto-sized images and picture sources in both kinds of preview', async () => {
    for (const mounts of [false, true]) {
      const fetched: string[] = [];
      const shot = await shoot(
        'auto-sizes/',
        1280,
        mounts ? { mounts, frame: { view: 'page', preferPageRaster: true } } : {},
        async (context) => {
          context.on('request', (request) => fetched.push(new URL(request.url()).pathname));
        }
      );
      if (!shot.ok) throw new Error(shot.detail);
      expect(await pixel(shot.png, 20, 20)).toEqual([0, 0, 255]);
      expect(await pixel(shot.png, 20, 5060)).toEqual([0, 0, 255]);
      expect(fetched).not.toContain('/client/oversized.png');
    }
  });

  it('pictures a photo whose entrance it walked past before the photo arrived, every round (#5825)', async () => {
    // The photo arrives well after the walk down the page has gone past it (a few frames), as a real one on a slow
    // first fetch does, and before the entrance would give up waiting for it and show it anyway (2.5 s).
    const slow = async (context: BrowserContext) => {
      await context.route('**/client/photo.png', async (route) => {
        await new Promise((r) => setTimeout(r, 1200));
        await route.continue();
      });
    };
    for (let round = 0; round < 2; round++) {
      const shot = await shoot('entrance/', 1440, {}, slow);
      expect(shot.ok).toBe(true);
      if (shot.ok) expect(await pixel(shot.png, 200, 3150)).toEqual([0, 0, 255]);
    }
  });

  it('marks a page an entrance still holds partly unseen unavailable rather than picturing it with a gap (#5825)', async () => {
    expect(await shoot('held/', 800)).toMatchObject({
      ok: false,
      reason: 'failed',
      detail: 'Part of the page was still waiting to come into view, so the picture would miss it.'
    });
  });

  it.each([
    ['as it arrives', 0],
    ['that arrives late', 1200]
  ])('pictures the first frame of a looping clip with no poster, held still, %s (#5825)', async (_when, ms) => {
    const late = async (context: BrowserContext) => {
      await context.route('**/client/green.webm', async (route) => {
        await new Promise((r) => setTimeout(r, ms));
        await route.continue();
      });
    };
    const shot = await shoot('clip/', 800, {}, late);
    expect(shot.ok).toBe(true);
    // A media element holds the page's load back until its first frame is there, so the still clip shows it (green,
    // within what its codec rounds), never the element's own gray.
    if (!shot.ok) return;
    const [r, g, b] = await pixel(shot.png, 80, 1260);
    expect(r).toBeLessThan(16);
    expect(g).toBeGreaterThan(240);
    expect(b).toBeLessThan(16);
  });

  it('marks a page whose picture had not started loading when it was pictured unavailable rather than pictured empty (#5825)', async () => {
    expect(await shoot('late-lazy/', 800)).toMatchObject({
      ok: false,
      reason: 'assets',
      detail: expect.stringContaining('/client/blue.png')
    });
  });

  it('marks a page whose font failed to load unavailable', async () => {
    const shot = await shoot('missing-font/', 800);
    expect(shot).toMatchObject({ ok: false });
    expect(!shot.ok && ['fonts', 'assets']).toContain(!shot.ok && shot.reason);
    expect(!shot.ok && shot.detail).toMatch(/gone\.woff2|Gone/);
  });

  it('marks only the width whose layout lost a background picture unavailable', async () => {
    const desktop = await shoot('phone/', 1440);
    expect(desktop.ok).toBe(true);
    // The picture is of the desktop layout, not of the one Chromium lays out for a moment while taking it (read
    // inside the hero, clear of its text, whose glyphs each system draws its own way).
    if (desktop.ok) expect(await pixel(desktop.png, 700, 150)).toEqual([255, 255, 255]);
    expect(await shoot('phone/', 390)).toMatchObject({
      ok: false,
      reason: 'assets',
      detail: expect.stringContaining('/client/missing-hero.png (404)')
    });
  });

  it('marks a page whose font arrived but cannot be used unavailable, for its font', async () => {
    expect(await shoot('bad-font/', 800)).toMatchObject({ ok: false, reason: 'fonts', detail: 'Some fonts failed to load: Bad.' });
  });

  it('marks a page whose background picture arrived but cannot be drawn unavailable', async () => {
    expect(await shoot('bad-background/', 800)).toMatchObject({
      ok: false,
      reason: 'assets',
      detail: expect.stringContaining('/client/corrupt.png')
    });
  });

  it('does not hold the picture a background offers but does not paint against the page', async () => {
    expect(await shoot('image-set/', 800)).toMatchObject({ ok: true });
  });

  it('does not hold a background that is never drawn against the page', async () => {
    expect(await shoot('undrawn/', 800)).toMatchObject({ ok: true });
  });

  it('marks a page whose image-set() paints a picture that cannot be drawn unavailable', async () => {
    expect(await shoot('bad-set/', 800)).toMatchObject({
      ok: false,
      reason: 'assets',
      detail: expect.stringContaining('/client/corrupt.png')
    });
  });

  it('pictures a page at an address of any script, under the base path', async () => {
    expect(await shoot(routeUrl('/über/').slice(1), 800)).toMatchObject({ ok: true });
  });

  it('marks a page with a picture that arrived but cannot be shown unavailable', async () => {
    expect(await shoot('broken/', 800)).toMatchObject({
      ok: false,
      reason: 'assets',
      detail: expect.stringContaining('/client/corrupt.png')
    });
  });

  it('refuses a page the review server does not have', async () => {
    expect(await shoot('nowhere/', 800)).toMatchObject({ ok: false, reason: 'navigation' });
  });

  it('gives up on a page that never settles in time', async () => {
    expect(await shoot('./', 800, { timeoutMs: 1 })).toMatchObject({ ok: false, reason: 'timeout' });
  });

  it('waits for an isolated preview to be put in place, and says why one is not', async () => {
    const shot = await shoot('mounts/', 800, { mounts: true });
    expect(shot).toMatchObject({ ok: true, height: expect.any(Number) });
    if (shot.ok) expect(await pixel(shot.png, 20, 6020)).toEqual([0, 0, 255]);
    expect(await shoot('mount-fails/', 800, { mounts: true })).toMatchObject({
      ok: false,
      detail: 'The page could not be shown: It threw.'
    });
  });
});
