/**
 * What the locked design (Content mode) refuses of replacing a library image, asked before another is picked: main checks
 * the replacement itself again (pipeline/content-mode.ts).
 */
import type { ImageUseTarget, ProjectState } from '@shared/types';
import { contentModeChecker } from '@pipeline/content-mode';

/**
 * Why `assetId` can't be replaced: `everywhere` at once, and `at all`, when not in the places that can be chosen
 * (`targets`) either. A picture on one page and in the site's sample shop can change on the page alone. Null where it can.
 */
export function replaceHeld(
  state: ProjectState,
  assetId: string,
  targets: readonly ImageUseTarget[]
): { everywhere: string | null; atAll: string | null } {
  const check = contentModeChecker(state);
  // Another image, whichever is picked: the same one put back is a different question, which the lock answers otherwise.
  const op = { type: 'asset.replace' as const, assetId, withAssetId: `${assetId}-other` };
  const everywhere = check(op);
  return { everywhere, atAll: everywhere && (!targets.length || check({ ...op, uses: [...targets] })) ? everywhere : null };
}
