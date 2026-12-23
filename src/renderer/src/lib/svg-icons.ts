/** The project's own SVGs the icon picker offers beside the bundled icons (#2112). */
import { assetIconValue, isSvgIconAsset } from '@shared/asset-icons';
import type { AssetRecord } from '@shared/types';
import { originalUnusable, type MissingAssetFiles } from '@shared/api';

/** One of the project's own SVGs the picker offers as an icon (#2112): the value an icon field stores, and its name. */
export interface SvgIconOption {
  value: string;
  name: string;
}

/**
 * The project's SVGs that can be icons, by name (two of one name told apart by their files'), leaving out any whose
 * file is gone, damaged or not the picture it was added as: it would draw nothing, or another picture.
 */
export function svgIconOptions(
  assets: Readonly<Record<string, AssetRecord>>,
  missing: ReadonlyArray<Pick<MissingAssetFiles, 'assetId' | 'original' | 'damaged' | 'originalProblem'>> = []
): SvgIconOption[] {
  const broken = new Set(missing.filter((m) => originalUnusable(m) || m.damaged.length).map((m) => m.assetId));
  const svgs = Object.values(assets).filter((a) => isSvgIconAsset(a) && !broken.has(a.id));
  const counts = new Map<string, number>();
  for (const a of svgs) counts.set(a.name.trim().toLowerCase(), (counts.get(a.name.trim().toLowerCase()) ?? 0) + 1);
  return svgs
    .map((a) => {
      const name = a.name.trim() || a.file.split('/').pop()!;
      return {
        value: assetIconValue(a.id),
        name: (counts.get(a.name.trim().toLowerCase()) ?? 0) > 1 ? `${name} (${a.file.split('/').pop()})` : name
      };
    })
    .sort((a, b) => a.name.localeCompare(b.name) || a.value.localeCompare(b.value));
}

/** The SVGs whose name holds every word of `query`, in their own order; all of them for no query. */
export function searchSvgIcons(options: readonly SvgIconOption[], query: string): SvgIconOption[] {
  const words = query.toLowerCase().split(/\s+/).filter(Boolean);
  return words.length ? options.filter((o) => words.every((w) => o.name.toLowerCase().includes(w))) : [...options];
}
