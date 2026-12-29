/**
 * The pictures of a captured Client review round (#7077): each one's thumbnail, asked for as its page comes into view,
 * and one picture opened large.
 */
import { useEffect, useId, useRef, useState, type RefObject } from 'react';
import { ImageOff } from 'lucide-react';
import type { ReviewEditionManifest } from '@shared/review-edition';
import { api } from '../store';
import { Spinner } from '../components/ui';

/** A thumbnail as a data URL, or why its picture can no longer be read. */
export type ReviewThumb = { url: string } | { lost: string };

/** Thumbnails being made at once, whichever round they are of: each decodes a whole page's picture in the main process. */
const AT_ONCE = 2;
let running = 0;
/** The rounds with pictures still to ask for, each told when one may be. */
const rounds = new Set<() => void>();
const oneDone = () => {
  running--;
  for (const next of rounds) next();
};

/** How far outside the round's view a page's pictures are asked for, so they are there as it scrolls in. */
const AHEAD = '120px 0px';

/**
 * The thumbnails of `edition`, by their place in its captures, as they load. The rows of the table in `table`, one for each
 * page, are watched: a page's pictures are asked for once it is in view, a few at a time, and no longer once it has gone
 * out of view before their turn (scrolled past, or the round hidden or closed).
 */
export function useReviewThumbs(edition: ReviewEditionManifest, table: RefObject<HTMLElement | null>): ReadonlyMap<number, ReviewThumb> {
  const [thumbs, setThumbs] = useState<ReadonlyMap<number, ReviewThumb>>(new Map());
  const { editionId } = edition;
  useEffect(() => {
    const rows = [...(table.current?.querySelectorAll('tbody tr') ?? [])];
    const across = edition.widths.length;
    const asked = new Set<number>();
    let waiting: number[] = [];
    let live = true;
    const next = () => {
      while (live && running < AT_ONCE && waiting.length) {
        const at = waiting.shift()!;
        asked.add(at);
        running++;
        void api.project
          .reviewPicture(editionId, at, 'thumbnail')
          .then(
            (r): ReviewThumb => (r.ok && r.size === 'thumbnail' ? { url: r.url } : { lost: r.ok ? UNREAD : r.message }),
            () => ({ lost: UNREAD })
          )
          .then((thumb) => {
            if (live) setThumbs((t) => new Map(t).set(at, thumb));
            oneDone();
          });
      }
    };
    const seen = new IntersectionObserver(
      (entries) => {
        for (const e of entries) {
          const row = rows.indexOf(e.target);
          const places = Array.from({ length: across }, (_, i) => row * across + i);
          waiting = waiting.filter((at) => !places.includes(at));
          if (e.isIntersecting) waiting.push(...places.filter((at) => !asked.has(at) && edition.captures[at]?.status === 'captured'));
        }
        next();
      },
      { root: table.current?.closest('.client-review-detail') ?? null, rootMargin: AHEAD }
    );
    rounds.add(next);
    for (const row of rows) seen.observe(row);
    return () => {
      live = false;
      rounds.delete(next);
      seen.disconnect();
    };
    // An edition never changes: its ID is all there is to follow.
  }, [editionId]);
  return thumbs;
}

export const UNREAD = 'This picture could not be read.';

/**
 * One picture of a round, large (#7077): the whole page as it was captured, the very image the saved file shows, as wide
 * as the dialog (never enlarged) and scrolled down to the bottom of the page. The dialog's footer and Escape go back.
 */
export function ReviewPictureView({
  edition,
  at,
  name,
  onLost
}: {
  edition: ReviewEditionManifest;
  at: number;
  name: string;
  /** The picture could not be shown, and why. */
  onLost: (why: string) => void;
}) {
  const [url, setUrl] = useState<string | null>(null);
  const [lost, setLost] = useState<string | null>(null);
  const scroller = useRef<HTMLDivElement>(null);
  const titleId = useId();
  const c = edition.captures[at];
  const size = c?.status === 'captured' ? { width: c.width, height: c.height } : null;
  const fail = (why: string) => {
    setLost(why);
    onLost(why);
  };
  useEffect(() => {
    // The page scrolls with the keys at once.
    scroller.current?.focus();
    let live = true;
    let made: string | null = null;
    api.project.reviewPicture(edition.editionId, at, 'full').then(
      (r) => {
        if (!live) return;
        if (!r.ok || r.size !== 'full') return fail(r.ok ? UNREAD : r.message);
        made = URL.createObjectURL(new Blob([r.png as BlobPart], { type: 'image/png' }));
        setUrl(made);
      },
      () => live && fail(UNREAD)
    );
    return () => {
      live = false;
      if (made) URL.revokeObjectURL(made);
    };
  }, []);
  return (
    <section className="client-review-viewer" aria-labelledby={titleId}>
      <h3 id={titleId} dir="auto">
        {name}
      </h3>
      <div className="client-review-viewer-page" ref={scroller} role="group" aria-labelledby={titleId} tabIndex={0}>
        {lost ? (
          <p className="client-review-viewer-lost" role="alert">
            <ImageOff aria-hidden /> {lost}
          </p>
        ) : url && size ? (
          <img src={url} alt={name} width={size.width} height={size.height} draggable={false} onError={() => fail(UNREAD)} />
        ) : (
          <p className="client-review-viewer-wait" role="status">
            <Spinner decorative /> Opening the picture…
          </p>
        )}
      </div>
    </section>
  );
}
