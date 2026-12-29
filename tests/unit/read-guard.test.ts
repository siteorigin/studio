import { describe, expect, it } from 'vitest';
import {
  finishNavigation,
  projectReadWindow,
  rejectedChecks,
  rejectedLookups,
  repeatsProjectReadCycle,
  revisitedProjectReads,
  repeatedChecks,
  repeatedProjectReads,
  repeatsValidationTail
} from '@agent/read-guard';
import type { CanonicalItem } from '@agent/types';

describe('Project read guard', () => {
  it('counts complete batches of eight sections without confusing pagination, new evidence or a new revision', () => {
    const history: CanonicalItem[] = [];
    const originals = new Map<CanonicalItem, string>();
    const batch = (turn: number, offset = 0, revision = 14, value = 'current'): CanonicalItem[] => {
      const toolCalls = Array.from({ length: 8 }, (_, k) => ({
        name: 'read_page',
        id: String(k),
        arguments: JSON.stringify(turn % 2 ? { nodeId: k, offset } : { offset, nodeId: k })
      }));
      return [
        { kind: 'assistant', text: '', toolCalls },
        ...toolCalls.map(({ id, name }): CanonicalItem => ({
          kind: 'tool_result',
          name,
          callId: id,
          content: JSON.stringify({ ok: true, revision, value: id === '7' ? value : 'current' })
        }))
      ];
    };
    for (const i of [1, 2]) {
      history.push(...batch(i));
      const window = projectReadWindow(history, originals);
      expect(repeatsProjectReadCycle(window)).toBe(false);
      expect(repeatsProjectReadCycle(window, 2)).toBe(i === 2);
      for (const r of history) if (r.kind === 'tool_result') r.content = 'superseded';
    }
    const repeated = (next: CanonicalItem[]) => repeatsProjectReadCycle(projectReadWindow([...history, ...next], new Map(originals)));
    expect(repeated(batch(3))).toBe(true);
    expect(repeated(batch(3, 10))).toBe(false);
    expect(repeated(batch(3, 0, 15))).toBe(false);
    expect(repeated(batch(3, 0, 14, 'other'))).toBe(false);
    expect(repeated(batch(3).slice(0, -1))).toBe(false);
    expect(repeated([{ kind: 'user', text: 'Try again' }, ...batch(3)])).toBe(false);
    expect(history[1]).toMatchObject({ content: 'superseded' });
    for (let i = 3; i < 30; i++) {
      history.push(...batch(i));
      projectReadWindow(history, originals);
    }
    expect(originals.size).toBe(24);
  });

  it('keeps the single-read retry budget and never collapses transient errors or writes', () => {
    function repeated(name: string, count: number, error?: string) {
      return Array.from({ length: 3 }, (_, turn): CanonicalItem[] => {
        const toolCalls = Array.from({ length: count }, (_, k) => ({ name, arguments: '{}', id: turn + '-' + k }));
        return [
          { kind: 'assistant', text: '', toolCalls },
          ...toolCalls.map(({ id }): CanonicalItem => ({
            kind: 'tool_result',
            name,
            callId: id,
            isError: !!error,
            content: JSON.stringify({ ok: !error, revision: 3, error: error ? { code: error } : undefined })
          }))
        ];
      }).flat();
    }
    expect(repeatsProjectReadCycle(repeated('read_page', 1))).toBe(false);
    expect(repeatsProjectReadCycle(repeated('read_page', 2))).toBe(true);
    expect(repeatsProjectReadCycle(repeated('read_page', 3, 'INVALID_ARGUMENT'))).toBe(true);
    expect(repeatsProjectReadCycle(repeated('read_page', 2, 'BUSY'))).toBe(false);
    expect(repeatsProjectReadCycle(repeated('edit_section', 2))).toBe(false);
  });

  it.each([1, 2, 4, 8])('compares a full rotation through eight sections, %i at a time', (size) => {
    const history: CanonicalItem[] = [];
    const originals = new Map<CanonicalItem, string>();
    for (let i = 0; i < 24; i += size) {
      const toolCalls = Array.from({ length: size }, (_, k) => ({
        id: String(k),
        name: 'read_page',
        arguments: JSON.stringify({ pageId: 'home', nodeId: 'section' + ((i + k) % 8) })
      }));
      history.push({ kind: 'assistant', text: '', toolCalls });
      for (const { id, name } of toolCalls) history.push({ kind: 'tool_result', callId: id, name, content: '{"ok":true,"revision":5}' });
      const window = projectReadWindow(history, originals);
      expect(repeatsProjectReadCycle(window, 2)).toBe(i + size >= 16);
      expect(repeatsProjectReadCycle(window)).toBe(i + size === 24);
      for (const r of history) if (r.kind === 'tool_result') r.content = 'shortened';
    }
  });

  it.each([
    [9, 3],
    [12, 1],
    [15, 5],
    [32, 8]
  ])('compares three full passes through %i sections in groups of %i on an edit', (count, size) => {
    const history: CanonicalItem[] = [];
    const originals = new Map<CanonicalItem, string>();
    for (let offset = 0; offset < 3 * count; offset += size) {
      const toolCalls = Array.from({ length: size }, (_, i) => ({
        id: String(i),
        name: 'read_page',
        arguments: JSON.stringify({ nodeId: 'n' + ((offset + i) % count) })
      }));
      history.push({ kind: 'assistant', text: '', toolCalls });
      for (const { id, name } of toolCalls)
        history.push({ kind: 'tool_result', callId: id, name, content: JSON.stringify({ ok: true, revision: 1, body: 'value' + id }) });
      const recent = projectReadWindow(history, originals, 100);
      expect(repeatsProjectReadCycle(recent, 2)).toBe(offset + size >= 2 * count);
      expect(repeatsProjectReadCycle(recent)).toBe(offset + size === 3 * count);
      for (const item of history) if (item.kind === 'tool_result') item.content = 'shortened';
    }
  });

  it('requires complete earlier passes over every repeated read even if later batches differ', () => {
    const batch = (ids: string, revision = 3, value = 'current', name = 'read_page'): CanonicalItem[] => {
      const toolCalls = [...ids].map((nodeId, i) => ({
        name,
        id: String(i),
        arguments: JSON.stringify(i % 2 ? { nodeId, offset: 0 } : { offset: 0, nodeId })
      }));
      return [
        { kind: 'assistant', text: '', toolCalls },
        ...toolCalls.map(({ id }): CanonicalItem => ({
          kind: 'tool_result',
          name,
          callId: id,
          content: JSON.stringify({ ok: true, revision, value })
        }))
      ];
    };
    const prior = [...batch('abc'), ...batch('bc'), ...batch('a'), ...batch('cab')];
    const later = [...batch('b'), ...batch('ac')];
    const all = [...prior, ...later, ...batch('cb')];
    expect(repeatsProjectReadCycle(all)).toBe(false);
    expect(revisitedProjectReads(all)).toBe(true);
    expect(revisitedProjectReads([...prior, ...later], 2)).toBe(true);
    expect(revisitedProjectReads([...prior, ...later])).toBe(false);
    expect(revisitedProjectReads([...batch('abcabcabc'), ...later, ...batch('cb')])).toBe(false);
    for (const changed of [
      batch('abd'),
      batch('ca', 4),
      batch('cb', 3, 'changed'),
      batch('cb', 3, 'inspect_component'),
      batch('cb', 3, 'edit_section'),
      batch('cb').slice(0, -1),
      batch('cb').map((r) =>
        r.kind === 'tool_result' ? { ...r, isError: true, content: '{"ok":false,"revision":3,"error":{"code":"INVALID_ARGUMENT"}}' } : r
      )
    ])
      expect(revisitedProjectReads([...prior, ...later, ...changed])).toBe(false);
    expect(revisitedProjectReads([...prior, { kind: 'user', text: 'Try again' }, ...later, ...batch('cb')])).toBe(false);
    expect(revisitedProjectReads([...batch('abc'), ...batch('bac', 3, 'older'), ...batch('bca'), ...later, ...batch('cb')])).toBe(false);

    const first = [...batch('ab'), ...batch('cd'), ...batch('ef'), ...batch('gh')];
    const tour = [...batch('ha'), ...batch('bc'), ...batch('dg'), ...batch('fe'), ...batch('bc')];
    expect(revisitedProjectReads([...first, ...tour])).toBe(false);
    expect(revisitedProjectReads([...first, ...tour], 2)).toBe(true);
    expect(revisitedProjectReads([...first, ...tour, ...batch('db')])).toBe(true);
    for (const last of [
      batch('di'),
      batch('db', 4),
      batch('db', 3, 'changed'),
      batch('db', 3, 'inspect_layout'),
      batch('db', 3, 'edit_section'),
      batch('db').slice(0, -1)
    ])
      expect(revisitedProjectReads([...first, ...tour, ...last])).toBe(false);
    expect(revisitedProjectReads([...first, { kind: 'user', text: 'Continue' }, ...tour, ...batch('db')])).toBe(false);
    expect(revisitedProjectReads([...first, ...batch('ha', 3, 'earlier'), ...tour, ...batch('db')])).toBe(false);
  });

  it('keeps the same text budget for a long edit with large receipts', () => {
    const history: CanonicalItem[] = [];
    const originals = new Map<CanonicalItem, string>();
    for (let i = 0; i < 80; i++) {
      const call = { name: 'read_page', id: 'r' + i, arguments: '{}' };
      history.push(
        { kind: 'assistant', text: '', toolCalls: [call] },
        { kind: 'tool_result', name: call.name, callId: call.id, content: 'x'.repeat(24000) }
      );
      projectReadWindow(history, originals, 100);
    }
    expect(originals.size).toBe(24);
    expect(originals.has(history.at(-1)!)).toBe(true);
    expect(originals.has(history[1])).toBe(false);
  });

  it('spots repeated phone and desktop checks together and leaves new checks or results available', () => {
    const pages = (i: number, revision = 1, issues = 0, width = 'phone'): CanonicalItem[] => {
      const toolCalls = [width, 'desktop'].map((viewport) => ({
        id: viewport + i,
        name: 'inspect_layout',
        arguments: JSON.stringify({ pageId: 'home', viewport })
      }));
      return [
        { kind: 'assistant', text: '', toolCalls },
        ...toolCalls.map(({ name, id }) => ({
          kind: 'tool_result' as const,
          name,
          callId: id,
          content: JSON.stringify({ ok: true, revision, issues })
        }))
      ];
    };
    const twice = [...pages(1), ...pages(2)];
    expect(repeatedChecks(twice)).toBe(false);
    expect(repeatedChecks([...twice, ...pages(3)])).toBe(true);
    expect(repeatedChecks([...twice, ...pages(3, 2)])).toBe(false);
    expect(repeatedChecks([...twice, ...pages(3, 1, 1)])).toBe(false);
    expect(repeatedChecks([...twice, ...pages(3, 1, 0, 'tablet')])).toBe(false);
    expect(repeatedChecks([...twice, { kind: 'user', text: 'Check again.' }, ...pages(3)])).toBe(false);
    expect(repeatedChecks([...twice, ...pages(3).slice(0, -1)])).toBe(false);
  });

  it('recognizes identical component proofs without blocking another page, palette, version or finding', () => {
    const inspect = (id: string, fields = {}, revision = 7, issues = 0): CanonicalItem[] => {
      const name = 'inspect_component';
      const args = JSON.stringify({ definitionId: 'proj.panel', offset: 0, scheme: 'light', ...fields });
      return [
        { kind: 'assistant', text: '', toolCalls: [{ id, name, arguments: args }] },
        { kind: 'tool_result', name, callId: id, content: JSON.stringify({ ok: true, revision, issues }) }
      ];
    };
    const twice = [...inspect('a'), ...inspect('b')];
    expect(repeatedChecks(twice)).toBe(false);
    expect(repeatedChecks([...twice, ...inspect('c')])).toBe(true);
    for (const different of [
      inspect('c', { offset: 5 }),
      inspect('c', { scheme: 'dark' }),
      inspect('c', { definitionId: 'proj.title' }),
      inspect('c', {}, 8),
      inspect('c', {}, 7, 1)
    ])
      expect(repeatedChecks([...twice, ...different])).toBe(false);
    expect(repeatedChecks([...twice, { kind: 'user', text: 'Try again' }, ...inspect('c')])).toBe(false);
  });

  it('stops a cycle of component checks and invalid offsets even when earlier receipts were shortened', () => {
    const history: CanonicalItem[] = [];
    const originals = new Map<CanonicalItem, string>();
    const check = (offset: number, code = 'INVALID_ARGUMENT') => {
      const name = 'inspect_component';
      const id = String(history.length);
      const args = JSON.stringify({ definitionId: 'proj.panel', offset });
      const content = JSON.stringify({ ok: !offset, revision: 4, error: offset ? { code } : undefined });
      for (const item of history) if (item.kind === 'tool_result') item.content = 'shortened';
      history.push(
        { kind: 'assistant', text: '', toolCalls: [{ name, id, arguments: args }] },
        { kind: 'tool_result', name, callId: id, isError: !!offset, content }
      );
      return projectReadWindow(history, originals);
    };
    for (const offset of [0, 390, 1280, 0, 390, 1280, 0, 390]) expect(repeatsProjectReadCycle(check(offset))).toBe(false);
    const repeated = check(1280);
    expect(repeatsProjectReadCycle(repeated)).toBe(true);
    expect(repeatedChecks(repeated)).toBe(false);
    check(0);
    expect(repeatsProjectReadCycle(check(390, 'BUSY'))).toBe(false);
  });

  it('counts changing invalid inspection offsets at one revision, never a valid continuation or transient error', () => {
    const check = (offset: number, code = 'INVALID_ARGUMENT', revision = 2, name = 'inspect_component'): CanonicalItem[] => {
      const id = 'try' + offset;
      return [
        { kind: 'assistant', text: '', toolCalls: [{ name, id, arguments: JSON.stringify({ definitionId: 'proj.sign', offset }) }] },
        {
          kind: 'tool_result',
          name,
          callId: id,
          isError: !!code,
          content: JSON.stringify({ ok: !code, revision, error: code ? { code } : undefined })
        }
      ];
    };
    const misses = [...check(1280), ...check(390)];
    expect(rejectedChecks(misses)).toBe(false);
    expect(rejectedChecks([...misses, ...check(320)])).toBe(true);
    for (const other of [
      check(8, ''),
      check(320, 'BUSY'),
      check(320, 'INVALID_ARGUMENT', 3),
      check(320, 'INVALID_ARGUMENT', 2, 'edit_definition_node')
    ]) {
      expect(rejectedChecks([...misses, ...other])).toBe(false);
      expect(rejectedChecks([...other, ...misses])).toBe(false);
    }
    expect(rejectedChecks([...misses, { kind: 'user', text: 'Try the next set of examples' }, ...check(320)])).toBe(false);
  });

  it('ends a streak of bad field guesses but preserves fresh information, retries and instructions', () => {
    function miss(prop: string, revision = 3, code = 'INVALID_ARGUMENT', name = 'inspect_element'): CanonicalItem[] {
      return [
        { kind: 'assistant', text: '', toolCalls: [{ name, id: prop, arguments: JSON.stringify({ prop }) }] },
        { kind: 'tool_result', name, callId: prop, isError: true, content: JSON.stringify({ ok: false, error: { code }, revision }) }
      ];
    }
    const two = [...miss('tone'), ...miss('background')];
    expect(rejectedLookups(two)).toBe(false);
    expect(rejectedLookups([...two, ...miss('root')])).toBe(true);
    expect(rejectedLookups([...two, ...miss('root', 4)])).toBe(false);
    expect(rejectedLookups([...two, ...miss('root', 3, 'BUSY')])).toBe(false);
    expect(rejectedLookups([...two, ...miss('root', 3, 'INVALID_ARGUMENT', 'apply_operations')])).toBe(false);
    expect(rejectedLookups([...two, { kind: 'user', text: 'Check one more thing' }, ...miss('root')])).toBe(false);
  });

  it('compares original receipts across shortened turns without reviving a stale result or an old call ID', () => {
    const originals = new Map<CanonicalItem, string>();
    const history: CanonicalItem[] = [];
    function check(n: number, revision = 1, text = 'current') {
      const id = 'id' + (n % 2);
      const call = { name: 'inspect_element', id, arguments: JSON.stringify({ offset: n % 2 }) };
      history.push(
        { kind: 'assistant', text: '', toolCalls: [call] },
        { kind: 'tool_result', name: call.name, callId: id, content: JSON.stringify({ ok: true, revision, text }) }
      );
      return projectReadWindow(history, originals);
    }
    for (let i = 0; i < 5; i++) {
      check(i);
      const receipt = history.at(-1)!;
      if (receipt.kind === 'tool_result') receipt.content = '{"ok":true,"revision":1,"superseded":"shortened"}';
    }
    expect(repeatsProjectReadCycle(check(5))).toBe(true);
    expect(history[1]).toMatchObject({ content: expect.stringContaining('superseded') });
    expect(repeatsProjectReadCycle(check(6, 1, 'different'))).toBe(false);
    expect(repeatsProjectReadCycle(check(7, 2))).toBe(false);
    history.push({ kind: 'user', text: 'Please check again' });
    expect(repeatsProjectReadCycle(check(8))).toBe(false);
    // Do not carry receipts across a user turn. Older results fall out even
    // when the assistant requests each of the eight sections separately.
    expect(originals.size).toBe(1);
    for (let i = 9; i < 48; i++) check(i);
    expect(originals.size).toBe(24);
  });

  it('recognizes overlapping final checks, keeping fresh pages, different scopes and new findings available', () => {
    const findings = Array.from({ length: 13 }, (_, i) => ({ message: 'Finding ' + i }));
    const page = (offset: number, revision = 1, rows = findings.slice(offset, offset + 4), list = 'warnings'): CanonicalItem[] => {
      const id = 'v' + offset;
      const args = { profile: 'project', list, offset };
      const call = { id, name: 'validate_project', arguments: JSON.stringify(args) };
      const body = { ok: true, revision, profile: 'project', projectTotals: { [list]: findings.length }, [list]: rows };
      return [
        { kind: 'assistant', text: '', toolCalls: [call] },
        { kind: 'tool_result', name: call.name, callId: id, content: JSON.stringify(body) }
      ];
    };
    const end = [...page(9), ...page(10)];
    expect(repeatsValidationTail(end)).toBe(false);
    expect(repeatsValidationTail([...end, ...page(12)])).toBe(true);
    expect(repeatsValidationTail([...end, ...page(13)])).toBe(true);
    expect(repeatsValidationTail([...page(0), ...page(4), ...page(8)])).toBe(false);
    expect(repeatsValidationTail([...page(8), ...page(9), ...page(10)])).toBe(false);
    expect(repeatsValidationTail([...end, ...page(9)])).toBe(false);
    expect(repeatsValidationTail([...end, ...page(12, 2)])).toBe(false);
    expect(repeatsValidationTail([...end, ...page(12, 1, [{ message: 'Updated' }])])).toBe(false);
    expect(repeatsValidationTail([...end, ...page(12, 1, [], 'errors')])).toBe(false);
    expect(repeatsValidationTail([...end, { kind: 'user', text: 'Check again.' }, ...page(12)])).toBe(false);
    const last = page(12);
    if (last[1].kind !== 'tool_result') throw new Error('Missing validation result');
    expect(repeatsValidationTail([...end, last[0], { ...last[1], content: 'truncated' }])).toBe(false);
    expect(repeatsValidationTail([...end, last[0], { ...last[1], isError: true }])).toBe(false);
    expect(repeatsValidationTail([...end, last[0], { ...last[1], callId: 'other' }])).toBe(false);
  });

  it('ends only a run of repeated directions and keeps other reads and new instructions available', () => {
    const turn = (id: string, name: string, view: string, revision = 2): CanonicalItem[] => [
      { kind: 'assistant', text: '', toolCalls: [{ id, name, arguments: JSON.stringify({ view }) }] },
      { kind: 'tool_result', name, callId: id, content: JSON.stringify({ ok: true, revision, opened: { view } }) }
    ];
    const show = (n: number, view = 'outline', revision?: number) => turn(String(n), 'open_in_editor', view, revision);
    const twice = [...show(1), ...show(2)];
    expect(finishNavigation([...twice, ...show(3)], false)).toBe(true);
    expect(finishNavigation([...twice, ...show(3, 'settings')], false)).toBe(false);
    expect(finishNavigation([...twice, ...show(3, 'outline', 3)], false)).toBe(false);
    expect(finishNavigation([...twice, { kind: 'user', text: 'Open it again' }, ...show(3)], true)).toBe(false);
    const fields = Array.from({ length: 5 }, (_, i) => turn('f' + i, 'locate_field', 'item' + i));
    expect(finishNavigation(fields.flat(), false)).toBe(false);
    expect(finishNavigation([...fields.flat(), ...fields.slice(0, 3).flat()], false)).toBe(true);
    expect(finishNavigation(fields.slice(0, 4).flat(), true)).toBe(false);
    expect(finishNavigation(fields.flat(), true)).toBe(true);
    expect(finishNavigation([...fields.slice(0, 4).flat(), ...turn('page', 'read_page', 'Home'), ...fields[4]], true)).toBe(false);
  });

  it('recognizes alternating batches and validation only after three matching passes', () => {
    const cycle = (n: number, second = 'b', revision = 1): CanonicalItem[] => {
      const toolCalls = ['a', second].map((nodeId) => ({ name: 'inspect_element', arguments: JSON.stringify({ nodeId }), id: n + nodeId }));
      const content = JSON.stringify({ ok: true, revision });
      return [
        { kind: 'assistant', text: '', toolCalls },
        ...toolCalls.map((call): CanonicalItem => ({ kind: 'tool_result', callId: call.id, name: call.name, content })),
        { kind: 'assistant', text: '', toolCalls: [{ name: 'validate_project', arguments: '{}', id: n + 'v' }] },
        { kind: 'tool_result', callId: n + 'v', name: 'validate_project', content }
      ];
    };
    const twice = [...cycle(1), ...cycle(2)];
    expect(repeatsProjectReadCycle(twice)).toBe(false);
    expect(repeatsProjectReadCycle([...twice, ...cycle(3)])).toBe(true);
    expect(repeatsProjectReadCycle([...twice, ...cycle(3, 'c')])).toBe(false);
    expect(repeatsProjectReadCycle([...twice, ...cycle(3, 'b', 2)])).toBe(false);
    expect(repeatsProjectReadCycle([...twice, ...cycle(3).slice(0, -1)])).toBe(false);
    expect(repeatsProjectReadCycle([...twice, { kind: 'user', text: 'Check again.' }, ...cycle(3)])).toBe(false);
  });

  it('finishes a placement explanation once it has the controls and palette, leaving other requests alone', () => {
    const place = { owner: { kind: 'page', id: 'p' }, nodeId: 'n' };
    const inspect = (id: string, nodeId = 'n', content = false): CanonicalItem[] => [
      {
        kind: 'assistant',
        text: '',
        toolCalls: [{ id, name: 'inspect_element', arguments: JSON.stringify({ ...place, nodeId, prop: id }) }]
      },
      {
        kind: 'tool_result',
        name: 'inspect_element',
        callId: id,
        content: JSON.stringify({ ok: true, revision: 4, ...(content ? { text: 'value' } : { appearance: { variants: {} } }) })
      }
    ];
    const palette: CanonicalItem[] = [
      {
        kind: 'assistant',
        text: '',
        toolCalls: [{ id: 'p', name: 'locate_field', arguments: JSON.stringify({ target: { kind: 'colors' } }) }]
      },
      { kind: 'tool_result', name: 'locate_field', callId: 'p', content: JSON.stringify({ ok: true, revision: 4 }) }
    ];
    const start = [...inspect('background'), ...palette];
    expect(finishNavigation(start, true, place)).toBe(false);
    const style: CanonicalItem[] = [
      {
        kind: 'assistant',
        text: '',
        toolCalls: [
          { id: 's', name: 'locate_field', arguments: JSON.stringify({ target: { ...place, kind: 'style', prop: 'background' } }) }
        ]
      },
      { kind: 'tool_result', name: 'locate_field', callId: 's', content: JSON.stringify({ ok: true, revision: 4 }) }
    ];
    expect(finishNavigation(style, true, place)).toBe(true);
    expect(finishNavigation(style, false, place)).toBe(false);
    // A completed handoff is signalled by the orchestrator. No product facts enter the transcript.
    expect(finishNavigation(style, true, place)).toBe(true);
    expect(finishNavigation([...style, ...inspect('background')], false, place)).toBe(true);
    expect(finishNavigation(style, true, { ...place, nodeId: 'other' })).toBe(false);
    expect(finishNavigation(style, true)).toBe(false);
    expect(finishNavigation([...start, ...inspect('color')], false, place)).toBe(true);
    expect(finishNavigation([...start, ...inspect('color')], false)).toBe(false);
    expect(finishNavigation([...start, ...inspect('color', 'other')], false, place)).toBe(false);
    expect(finishNavigation([...start, ...inspect('heading', 'n', true)], false, place)).toBe(false);
    expect(finishNavigation([...start, { kind: 'user', text: 'One more' }, ...inspect('color')], false, place)).toBe(false);
  });

  it('counts a batch of control locations once and ignores failed, incomplete or unrelated calls', () => {
    const pair = (i: number) => {
      const toolCalls = ['title', 'description'].map((field) => ({
        name: 'locate_field',
        id: field + i,
        arguments: JSON.stringify({ target: { kind: 'site', field } })
      }));
      const results = toolCalls.map(({ name, id }) => ({
        kind: 'tool_result' as const,
        name,
        callId: id,
        content: JSON.stringify({ ok: true, revision: 2 })
      }));
      return [{ kind: 'assistant' as const, text: '', toolCalls }, ...results];
    };
    const items = [1, 2, 3, 4, 5].flatMap(pair);
    expect(finishNavigation(items.slice(0, -3), true)).toBe(false);
    expect(finishNavigation(items, true)).toBe(true);
    expect(finishNavigation(items.slice(0, -1), true)).toBe(false);
    const last = items.pop()!;
    if (last.kind !== 'tool_result') throw new Error('missing result');
    expect(finishNavigation([...items, { ...last, isError: true }], true)).toBe(false);
    expect(finishNavigation([...items, { ...last, callId: 'other' }], true)).toBe(false);
    expect(finishNavigation([...items, { ...last, content: 'shortened' }], true)).toBe(false);
  });

  it('distinguishes a repeated inspection from paging through a field', () => {
    const inspect = (n: number, offset: number) => {
      const args = JSON.stringify({ nodeId: 'n_note', prop: 'lead', offset });
      const call = { id: String(n), name: 'inspect_element', arguments: args };
      return [
        { kind: 'assistant', text: '', toolCalls: [call] },
        { kind: 'tool_result', callId: call.id, name: call.name, content: '{"ok":true,"revision":2}' }
      ] satisfies [CanonicalItem, CanonicalItem];
    };
    expect(repeatedProjectReads([...inspect(1, 0), ...inspect(2, 0)])).toBe(2);
    expect(repeatedProjectReads([...inspect(1, 0), ...inspect(2, 117)])).toBe(1);
  });
});
