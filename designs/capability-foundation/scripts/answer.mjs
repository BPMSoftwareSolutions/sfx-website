// Resolve the cited answer in its owners' files. Only the reference and digest persist.
import fs from 'node:fs';
import { sha256 } from '../../api-catalogue-maintenance/js/sha256.js';
const read = (p) => JSON.parse(fs.readFileSync(new URL('../../' + p, import.meta.url)));
export function answerOf(ref, request) {
  const reply = read('coding-agent/data/conversations/' + ref.conversation + '.json').replies.find(
    (x) => x.id === ref.reply,
  );
  if (reply?.example !== request.promise) throw Error('The answer belongs to another question');
  const claims = read('run-analysis/data/claims.json');
  const paragraphs = reply.entries
    .filter((x) => x.kind === 'say')
    .map((entry) => {
      const citations = entry.object.cites.map(({ from, word }) => {
        const [owner, ...keys] = from.split('/'),
          passage = keys.reduce((v, k) => v?.[k], claims);
        if (owner !== 'claims#' || typeof passage !== 'string') throw Error('Missing passage ' + from);
        return { from, word, passage };
      });
      if (!citations.length) throw Error('Missing citation ' + entry.id);
      return { text: entry.text, citations };
    });
  if (!paragraphs.length) throw Error('No answer');
  return {
    paragraphs,
    digest: 'sha256:' + sha256(JSON.stringify({ conversation: ref.conversation, turn: ref.turn, paragraphs })),
  };
}
