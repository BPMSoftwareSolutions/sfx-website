// @ts-check
/** A scene places things in their holder's coordinates. Every chain must reach the world.
 * @param {{id: string, on?: string}[]} things
 */
export function containmentProblems(things) {
  const byId = new Map(things.map((t) => [t.id, t]));
  const findings = [];
  for (const t of things) {
    if (!t.on) continue;
    const seen = new Set([t.id]);
    let parent = t.on;
    while (parent) {
      if (seen.has(parent)) { findings.push(`/things/${t.id}: it stands on itself through ${[...seen].join(', ')}`); break; }
      const holder = byId.get(parent);
      if (!holder) { findings.push(`/things/${t.id}: no holder named ${parent}`); break; }
      seen.add(parent);
      parent = holder.on ?? '';
    }
  }
  return findings;
}
