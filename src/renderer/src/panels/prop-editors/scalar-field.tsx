import { type ReactNode, useId } from 'react';
import type { ScalarPropSchema, ProjectState, ImageValue, LinkValue } from '@shared/types';
import { type CatalogueKind } from '@shared/storefront/routes';
import { type PendingEdit } from '../../store';
import { RequiredMark, missingNote, SwitchRow, InfoTip, Field } from '../../components/ui';
import { type FieldAction, type ReadValue } from './shared';
import { ChoicesEditor } from './choices-editor';
import { ImageEditor } from './image-editor';
import { LinkEditor } from './link-editor';
import { ScalarEditor } from './scalar-editor';

/**
 * One scalar field with its visible label wired to its control. Booleans sit on one line; images are their own
 * titled card. `hint` or `help` replaces the schema's description and `error` replaces both, for text and link fields; a
 * link can also offer an `action` that fixes its problem, and an image one that goes to where its picture is framed. `everywhere` is for a value in a component's design,
 * which shows on every page that places it (see LinkEditor).
 */
export function ScalarField({
  schema,
  value,
  onChange,
  read,
  state,
  label,
  hint,
  help,
  error,
  warning,
  action,
  onLive,
  onRevert,
  placeholder,
  everywhere,
  template,
  notedBy,
  copyOnly,
  sameTab,
  linkStart,
  linkWords,
  clearable,
  tooLong,
  undescribed
}: {
  schema: ScalarPropSchema;
  value: unknown;
  onChange: (v: unknown, edit?: PendingEdit) => unknown;
  read?: () => ReadValue | undefined;
  state: ProjectState;
  label?: string;
  hint?: ReactNode;
  /** For a text field: setup steps in a closed fold under it (see Field's `help`). */
  help?: ReactNode;
  error?: string;
  /** For a link: what its button has yet to do (LinkEditor's `warning`). An error of the field's own comes first. */
  warning?: string;
  action?: FieldAction;
  onLive?: (text: string) => void;
  onRevert?: () => void;
  placeholder?: string;
  everywhere?: boolean;
  template?: CatalogueKind | null;
  notedBy?: string;
  copyOnly?: boolean;
  sameTab?: boolean;
  /** For a link: the kind it opens as while it goes nowhere (LinkEditor's `startAs`). */
  linkStart?: 'url';
  /** For a link: the words it shows, where they are a field of their own (LinkEditor's `detailWords`). */
  linkWords?: string;
  clearable?: boolean;
  tooLong?: (text: string) => string | undefined;
  /** For an image: why a picture in it needs no description (see ImageEditor). */
  undescribed?: string;
}) {
  const id = useId();
  const shown = label ?? schema.label;
  // A hint the caller gives is what the field is doing now, under it; the schema's description says what the field is
  // for, behind the info button beside its label. A given hint replaces the description, as it always has.
  const note = hint;
  const info = hint === undefined && help === undefined ? schema.description : undefined;
  // A value the component requires says so in its name, and while it is empty, that it needs one.
  const mark = schema.required ? <RequiredMark /> : null;
  const named = (
    <>
      {shown}
      {mark}
    </>
  );
  // An empty required link of a button is said by its warning.
  if (!warning) error ??= missingNote(schema, value);
  // A set of choices names itself and says what it is under its own rows.
  if (schema.type === 'choices')
    return <ChoicesEditor schema={schema} value={value} onChange={onChange} read={read} label={shown} error={error} />;
  if (schema.type === 'boolean') return <SwitchRow checked={!!value} onChange={onChange} label={shown} info={schema.description} />;
  if (schema.type === 'image')
    return hint || error ? (
      <div className="col" style={{ gap: 4 }}>
        <ImageEditor
          value={value as ImageValue}
          onChange={onChange}
          state={state}
          title={shown}
          mark={mark}
          describedBy={`${id}-note`}
          copyOnly={copyOnly}
          action={action}
          undescribed={undescribed}
        />
        <div className={error ? 'field-error' : 'field-hint'} id={`${id}-note`}>
          {error ?? hint}
        </div>
      </div>
    ) : (
      <ImageEditor
        value={value as ImageValue}
        onChange={onChange}
        state={state}
        title={shown}
        mark={mark}
        copyOnly={copyOnly}
        action={action}
        undescribed={undescribed}
      />
    );
  // A link is its destination, then what its kind still needs and its new tab; the label names them as a group.
  if (schema.type === 'link')
    return (
      <div
        className="field"
        role="group"
        aria-labelledby={`${id}-l`}
        aria-describedby={[error || note ? `${id}-note` : '', info ? `${id}-info` : ''].filter(Boolean).join(' ') || undefined}
      >
        {/* The label names the link as a whole and is the label of its first control, where it goes. */}
        {info ? (
          <div className="field-head">
            <label className="field-label" id={`${id}-l`} htmlFor={`${id}-kind`}>
              {named}
            </label>
            <InfoTip label={shown}>{info}</InfoTip>
          </div>
        ) : (
          <label className="field-label" id={`${id}-l`} htmlFor={`${id}-kind`}>
            {named}
          </label>
        )}
        <LinkEditor
          value={value as LinkValue}
          onChange={onChange}
          state={state}
          label={schema.label}
          kindId={`${id}-kind`}
          caption={shown}
          everywhere={everywhere}
          invalid={!!error}
          describedBy={[error ? `${id}-note` : '', notedBy ?? ''].filter(Boolean).join(' ') || undefined}
          warning={error ? undefined : warning}
          sameTab={sameTab}
          startAs={linkStart}
          detailWords={linkWords}
        />
        {error ? (
          <div className="field-error" id={`${id}-note`}>
            {error}
          </div>
        ) : note ? (
          <div className="field-hint" id={`${id}-note`}>
            {note}
          </div>
        ) : null}
        {action && (
          <button className="btn btn-sm insp-inline-btn" onClick={action.run}>
            {action.label}
          </button>
        )}
        {info && (
          <span id={`${id}-info`} hidden>
            {info}
          </span>
        )}
      </div>
    );
  return (
    <Field label={named} infoLabel={shown} hint={note} info={info} error={error} help={help} controlId={id}>
      <ScalarEditor
        schema={schema}
        value={value}
        onChange={onChange}
        state={state}
        id={id}
        describedBy={[note || error ? `${id}-note` : '', info ? `${id}-info` : ''].filter(Boolean).join(' ') || undefined}
        invalid={!!error}
        onLive={onLive}
        onRevert={onRevert}
        placeholder={placeholder}
        everywhere={everywhere}
        template={template}
        copyOnly={copyOnly}
        clearable={clearable}
        tooLong={tooLong}
      />
    </Field>
  );
}
