// Build step 10b: the server places every capability card of the derivation's scope (docs/composition-lifecycle.md 2.3).
//   node flight-work/frontier-composition-correction-20261116/work/build/23-derive-server.mjs
import fs from 'node:fs';

const edit = (f, change) => { const before = fs.readFileSync(f, 'utf8'); const after = change(before); if (after === before) throw new Error(`${f}: unchanged`); fs.writeFileSync(f, after); console.log(f, 'ok'); };
const once = (s, a, b) => { const n = s.split(a).length - 1; if (n !== 1) throw new Error(`expected once, found ${n}: ${a.slice(0, 120)}`); return s.replace(a, () => b); };

// ------------------------------------------------------------------ compositions.applyDerived: every card, laid out
edit('src/server/workbench/compositions.js', (s) => {
  s = once(s, ` *   applyDerived                   a composition derived from a run, by reference: its one card and the run it names`, ` *   applyDerived                   a composition derived from a run, by reference: its capability cards and the run it
 *                                  names (docs/composition-lifecycle.md 2.3)`);
  s = once(s, `import { createComposeStore } from './compose-store.js';`, `import { freeSpot } from '../../lib/canvas-layout.js';
import { createComposeStore } from './compose-store.js';`);
  s = once(s, `    /**
     * A composition derived from a run, by reference (docs/composition-by-reference.md): its first change of meaning
     * places the one card the person's own reads resolved (CC3) at the grid's origin and names the run it came from
     * (derivedFrom: provenance, outside the digest). Nothing of the run is kept. Refused (conflict) for another revision.
     * @param {string} principalId @param {string} compositionId @param {number} at
     * @param {Omit<Card, 'id'>} card @param {import('../../lib/composition.js').DerivedFrom} derivedFrom
     */
    async applyDerived(principalId, compositionId, at, card, derivedFrom) {
      return this.changeMeaning(
        principalId,
        compositionId,
        at,
        (doc) => {
          if (doc.candidate.cards.length >= bounds.cardsMax) return { error: 'limit-cards' };
          const { card: cardId } = nextIds(doc.counters);
          const candidate = revised({ basis: doc.candidate.basis, derivedFrom, cards: [...doc.candidate.cards, { ...card, id: cardId }], bindings: doc.candidate.bindings }, doc.candidate.revision + 1);
          const moved = moveTo(doc.layout, cardId, 0, 0, layoutBounds);
          return { candidate, counters: { ...doc.counters, card: doc.counters.card + 1 }, ...(refused(moved) ? {} : { layout: /** @type {Layout} */ (moved) }), subject: cardId };
        },
        { by: 'edit', intent: 'derive' }
      );
    },`, `    /**
     * A composition derived from a run, by reference (docs/composition-lifecycle.md 2.3): its first change of meaning
     * places every capability card of the derivation, as the person's own reads resolved them (CC3), each minted an id in
     * the order given and laid at the first free spot, and names the run it came from (derivedFrom: provenance, outside
     * the digest). No binding is derived (CC6). Nothing of the run is kept. Refused (conflict) for another revision, and
     * limit-cards past the candidate's bound (nothing is placed partly).
     * @param {string} principalId @param {string} compositionId @param {number} at
     * @param {Omit<Card, 'id'>[]} cards @param {import('../../lib/composition.js').DerivedFrom} derivedFrom
     */
    async applyDerived(principalId, compositionId, at, cards, derivedFrom) {
      return this.changeMeaning(
        principalId,
        compositionId,
        at,
        (doc) => {
          if (doc.candidate.cards.length + cards.length > bounds.cardsMax) return { error: 'limit-cards' };
          let counter = doc.counters.card;
          const placed = cards.map((card) => ({ ...card, id: nextIds({ card: counter++, binding: 0 }).card }));
          const candidate = revised({ basis: doc.candidate.basis, derivedFrom, cards: [...doc.candidate.cards, ...placed], bindings: doc.candidate.bindings }, doc.candidate.revision + 1);
          let layout = doc.layout;
          for (const c of placed) {
            const spot = freeSpot(layout, layoutBounds);
            const moved = spot ? moveTo(layout, c.id, spot.x, spot.y, layoutBounds) : null;
            if (moved && !refused(moved)) layout = /** @type {Layout} */ (moved);
          }
          return { candidate, layout, counters: { ...doc.counters, card: counter }, subject: placed[0]?.id };
        },
        { by: 'edit', intent: 'derive' }
      );
    },`);
  return s;
});

// ------------------------------------------------------------------ compose-derive: the scope's cards
edit('src/server/workbench/compose-derive.js', (s) => {
  s = once(s, ` * A composition derived from a run, by reference (docs/composition-by-reference.md CE1 to CE3; docs/composition-
 * correction-plan.md 2). The Orchestration tab's derive sheet posts compose-derive with the whole run (root) or one
 * call's cursor; the run's events and output are read with the person's own bearer, and the capability is the run's
 * answer, never the post's: for the whole run, what its output names as the producer of its outcome when the run's own
 * capability called it, else the run's own; for a call, what that call reached (src/lib/run-calls.js derivedCall). The
 * new composition holds one card, that capability as the person's own catalog and details reads resolve it (CC3), and
 * names the run (derivedFrom: the run, the call, the capability, whose read and when). Nothing of the run or of the
 * capability's declaration is kept, no turn is proposed and nothing is admitted (CC1, X2).`, ` * A composition derived from a run, by reference (docs/composition-lifecycle.md 2.3; docs/composition-by-reference.md
 * CE1 to CE3). The Orchestration tab's derive sheet posts compose-derive with the whole run (root) or one call's cursor;
 * the run's events are read with the person's own bearer, and what is placed is the run's answer, never the post's: one
 * card for every capability the scope called, each once, in the order it was first called (src/lib/run-calls.js
 * derivedCapabilities; the owner, 2026-11-16: “I should see all the capability cards from the derived run in the created
 * composition.”). Each card is resolved from the person's own catalog and details reads (CC3); a capability they can't
 * pin refuses the derivation, so nothing is placed partly. The composition names the run (derivedFrom: the run, the call,
 * the scope's capability, whose read and when). No binding is derived (CC6); nothing of the run or of a declaration is
 * kept; no turn is proposed and nothing is admitted (CC1, X2).`);
  s = once(s, `import { resolvePointer } from '../../lib/projection.js';
import { derivedCall, runCalls } from '../../lib/run-calls.js';`, `import { derivedCapabilities, runCalls } from '../../lib/run-calls.js';`);
  s = once(s, ` * @param {import('./compose-admin.js').ComposeDeps & {
 *   readOutput: ((req: {runId: string, token: string}) => Promise<{kind: string, output?: any, digest?: string}>) | null,
 *   readEvents: ((req: {runId: string, token: string}) => Promise<EventsRead>) | null,
 * }} deps
 */
export function createComposeDerive(deps) {
  const { paths, compositions, readOutput, readEvents, policy, done, logger, now } = deps;`, ` * @param {import('./compose-admin.js').ComposeDeps & {
 *   readEvents: ((req: {runId: string, token: string}) => Promise<EventsRead>) | null,
 * }} deps
 */
export function createComposeDerive(deps) {
  const { paths, compositions, readEvents, policy, done, logger, now } = deps;`);
  s = once(s, `      const key = input.call === 'root' ? 'root' : Number(input.call);
      // The whole run binds what its output names as its outcome's producer: read only when the whole run is derived.
      let producer;
      if (key === 'root' && readOutput) {
        const out = await readOutput({ runId: input.runId, token });
        if (out.kind === 'ended') return back('needs-identity');
        if (out.kind === 'output') producer = resolvePointer(out.output, policy.retained.producerPointer);
      }
      const call = derivedCall(run, key, producer);
      if (call === undefined) return back('not-derivable');
      const capabilityId = call ? call.capabilityId : run.root.capabilityId;
      const namespaceId = (call ? call.namespaceId : undefined) ?? run.root.namespaceId ?? policy.compose.promotion.promote.namespace;
      if (!capabilityId) return back('not-derivable');
      // The card from the person's own catalog and details reads (CC3), never from the run or the post.
      const resolved = await compositions.resolveCard({ principalId: principal, token, capabilityId, namespaceId, cardId: 'c0' });
      if ('error' in resolved) return back(resolvedNotice(resolved.error));
      const title = input.title.trim().slice(0, policy.compose.titleMaxChars);
      const made = await compositions.create(principal, title);
      if (made.disposition !== 'composition-created') return back(made.disposition);
      const id = made.compositionId;
      const { id: _id, ...card } = resolved.card;
      const derivedFrom = { runId: input.runId, ...(call ? { call: call.cursor } : {}), capabilityId, readAt: iso(), readBy: principalOf(principal) };
      const kept = await compositions.applyDerived(principal, id, 0, card, derivedFrom);
      if (kept.disposition !== 'ok') return done(res, paths.composition(id), kept.disposition === 'limit-cards' ? 'limit-cards' : 'conflict');
      logger.info('workbench composition derived', { compositionId: id, runId: input.runId, ...(call ? { call: call.cursor } : {}), revision: kept.doc.candidate.revision, disposition: 'composition-derived' });`, `      const derived = derivedCapabilities(run, input.call === 'root' ? 'root' : Number(input.call));
      if (!derived) return back('not-derivable');
      // A composition holds at most cardsMax cards; a scope that called more is refused before anything is read (CE4).
      if (derived.capabilities.length > policy.compose.cardsMax) return back('limit-cards');
      // Every card from the person's own catalog and details reads (CC3), never from the run or the post.
      const fallback = run.root.namespaceId ?? policy.compose.promotion.promote.namespace;
      /** @type {any[]} */
      const cards = [];
      for (const c of derived.capabilities) {
        const resolved = await compositions.resolveCard({ principalId: principal, token, capabilityId: c.capabilityId, namespaceId: c.namespaceId ?? fallback, cardId: 'c0' });
        if ('error' in resolved) return back(resolvedNotice(resolved.error));
        const { id: _id, ...card } = resolved.card;
        cards.push(card);
      }
      const title = input.title.trim().slice(0, policy.compose.titleMaxChars);
      const made = await compositions.create(principal, title);
      if (made.disposition !== 'composition-created') return back(made.disposition);
      const id = made.compositionId;
      const derivedFrom = { runId: input.runId, ...(derived.call ? { call: derived.call.cursor } : {}), capabilityId: derived.capabilityId, readAt: iso(), readBy: principalOf(principal) };
      const kept = await compositions.applyDerived(principal, id, 0, cards, derivedFrom);
      if (kept.disposition !== 'ok') return done(res, paths.composition(id), kept.disposition === 'limit-cards' ? 'limit-cards' : 'conflict');
      logger.info('workbench composition derived', { compositionId: id, runId: input.runId, ...(derived.call ? { call: derived.call.cursor } : {}), cards: cards.length, revision: kept.doc.candidate.revision, disposition: 'composition-derived' });`);
  return s;
});

// ------------------------------------------------------------------ runs.js: the sheet needs no output read
edit('src/server/workbench/runs.js', (s) => {
  s = once(s, `   * once the run ended (partial before). The toolbar derives from the whole run: what its output names as the producer
   * of its outcome (output, as read), else its own capability; a call's card derives from that call.
   * @param {string} runId @param {import('../../sfx-api/events.js').EventsRead} read @param {OrchestrationState} view @param {boolean} ended @param {Record<string, any> | null} output
   */
  function orchestrationOf(runId, read, view, ended, output) {`, `   * once the run ended (partial before). The toolbar derives from the whole run, a call's card from that call; the
   * sheet names every capability card the derivation places (docs/composition-lifecycle.md 2.3).
   * @param {string} runId @param {import('../../sfx-api/events.js').EventsRead} read @param {OrchestrationState} view @param {boolean} ended
   */
  function orchestrationOf(runId, read, view, ended) {`);
  s = once(s, `      ...(view.derive ? { derive: view.derive === 'root' ? /** @type {const} */ ('root') : Number(view.derive), producer: output ? resolvePointer(output, policy.retained.producerPointer) : undefined } : {}),`, `      ...(view.derive ? { derive: view.derive === 'root' ? /** @type {const} */ ('root') : Number(view.derive) } : {}),`);
  s = once(s, `orchestration: orchestrationOf(runId, await reads.readEvents({ runId, token }), view, true, out?.kind === 'output' ? /** @type {Record<string, any>} */ (out.output) : null) } : kept;`, `orchestration: orchestrationOf(runId, await reads.readEvents({ runId, token }), view, true) } : kept;`);
  s = once(s, `      // The Orchestration tab draws from the same events and output reads (one read each per view).
      const charts = () => (charted ? { orchestration: orchestrationOf(runId, events, view, typeof runDoc?.endedAt === 'string' && runDoc.endedAt.length > 0, output?.kind === 'output' ? /** @type {Record<string, any>} */ (output.output) : null) } : {});`, `      // The Orchestration tab draws from the same events read (one read per view).
      const charts = () => (charted ? { orchestration: orchestrationOf(runId, events, view, typeof runDoc?.endedAt === 'string' && runDoc.endedAt.length > 0) } : {});`);
  s = once(s, `import { resolvePointer } from '../../lib/projection.js';\n`, '');
  return s;
});
