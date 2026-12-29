/** Facts behind the tools' own questions. A native dialog can use the
 * editor's language without parsing a question, asking a model to translate
 * the user's data or changing the tool's decision identifiers. */
import type { SourceWithdrawal } from '@shared/api';
import type { SourceConnectReview } from './source-tools';

export type ControlCleared = {
  name: string;
  component: string;
  places: string[];
  placements: number;
  range?: { min: number; max: number };
};

export type ToolConfirmation =
  | {
      kind: 'saveEndpoint';
      path: string;
      route: string;
      change: { added: number; removed: number } | null;
      origins: string[];
      fresh: string[];
      elsewhere: boolean;
      names: string[];
      unnamed: boolean;
    }
  | { kind: 'deleteEndpoint'; path: string; route: string }
  | { kind: 'testEndpoint'; method: string; path: string }
  | { kind: 'demo'; from: string | null; name: string; domain: string }
  | { kind: 'install'; domain: string; files: string[]; variables: string[] }
  | { kind: 'connect'; review: SourceConnectReview }
  | { kind: 'withdraw'; source: string; collection: string; withdrawal: SourceWithdrawal }
  | { kind: 'removeFiles'; files: { name: string; count: number; lost: boolean; labels: string[] }[] }
  | { kind: 'clearControls'; controls: ControlCleared[] };
