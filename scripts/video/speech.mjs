// Narration measured as it is heard: every line a film speaks held to the production policy's speech rules
// (src/policy/video-production.json speech), so a narrator sounds like a person talking, not a machine reading captions.
//
//   node scripts/video/speech.mjs [<production> ...]   every finding in each production's spoken editions; exits 1 if there is one
//   import { measure, narrationFindings } from './speech.mjs';
//   measure([{ id, say }], rules, heard?)   // [{ k, id, finding }]: heard turns a written line into the line as said (default: as written)
//   narrationFindings(edition, scene)      // the findings on what a spoken edition says: its own lines, or else the scene's
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const sentencesOf = (t) => t.split(/(?<=[.?!])\s+/).filter((x) => x.trim());
const wordsOf = (t) => t.split(/\s+/).filter((w) => /[A-Za-z0-9]/.test(w));
const bare = (w) => w.toLowerCase().replace(/[^a-z0-9']/g, '');

// What one rule finds on one heard line.
function measured(rule, line) {
  const sentences = sentencesOf(line);
  switch (rule.measure) {
    case 'pattern': {
      const re = new RegExp(rule.pattern, 'g' + (rule.flags ?? ''));
      const parts = rule.per === 'line' ? [line] : sentences;
      return parts.flatMap((p) => {
        const m = (p.match(re) ?? []).filter((x) => !(rule.except ?? []).includes(x));
        if (m.length <= rule.max) return [];
        return [rule.finding + ': ' + (rule.per === 'line' ? m.map((x) => JSON.stringify(x)).join(', ') : '"' + p + '"')];
      });
    }
    case 'words':
      return sentences.flatMap((p) => {
        const n = wordsOf(p).length;
        return n < rule.min || n > rule.max ? [rule.finding + ' (' + n + ' words): "' + p + '"'] : [];
      });
    case 'short': {
      let run = [];
      for (const p of sentences) {
        run = wordsOf(p).length < rule.under ? [...run, p] : [];
        if (run.length > rule.most) return [rule.finding + ': ' + run.map((x) => '"' + x + '"').join(' ')];
      }
      return [];
    }
    case 'repeats':
      return sentences.flatMap((p) => {
        const n = new Map();
        for (const w of wordsOf(p).map(bare)) if (!rule.keep.includes(w)) n.set(w, (n.get(w) ?? 0) + 1);
        const over = [...n].filter(([, k]) => k > rule.max);
        return over.length ? [rule.finding + ' (' + over.map(([w, k]) => w + ' ×' + k).join(', ') + '): "' + p + '"'] : [];
      });
    case 'size': {
      const w = wordsOf(line).length;
      return sentences.length > rule.sentences || w > rule.words
        ? [rule.finding + ' (' + sentences.length + ' sentences, ' + w + ' words)']
        : [];
    }
    default:
      return [];
  }
}

// Every finding on a list of lines, in the order they are heard.
export function measure(lines, rules, heard = (s) => s) {
  const found = [];
  const said = lines.map((l) => heard(String(l.say)).trim());
  said.forEach((t, k) => {
    for (const r of rules) for (const f of measured(r, t)) found.push({ k, id: lines[k].id, finding: f });
  });
  for (const r of rules.filter((x) => x.measure === 'opens')) {
    let run = 0;
    said.forEach((t, k) => {
      const first = bare(wordsOf(t)[0] ?? '');
      run = k > 0 && first === bare(wordsOf(said[k - 1])[0] ?? '') ? run + 1 : 1;
      if (run > r.most) found.push({ k, id: lines[k].id, finding: r.finding + ': ' + run + ' in a row open with "' + first + '"' });
    });
  }
  return found.sort((a, b) => a.k - b.k);
}

const here = path.dirname(fileURLToPath(import.meta.url));
const policy = () => JSON.parse(fs.readFileSync(path.resolve(here, '../../src/policy/video-production.json'), 'utf8'));

// What a spoken edition says, in order: its own lines, or else every line its scene says.
export function spokenLines(edition, scene) {
  if (edition.narration?.mode !== 'spoken') return [];
  const lines = edition.narration.lines ?? scene.tracks.filter((t) => t.say);
  return lines.map((l, i) => ({ id: l.start !== undefined ? 'at ' + l.start + ' s' : 'line ' + (i + 1), say: l.say }));
}

export function narrationFindings(edition, scene, rules = policy().speech.rules) {
  return measure(spokenLines(edition, scene), rules).map((f) => f.id + ' · ' + f.finding);
}

if (process.argv[1] && pathToFileURL(path.resolve(process.argv[1])).href === import.meta.url) {
  const productions = path.join(here, 'productions');
  const ids = process.argv.slice(2).length
    ? process.argv.slice(2)
    : fs.readdirSync(productions).filter((f) => f.endsWith('.json')).map((f) => f.slice(0, -5));
  const scenes = path.resolve(here, '../../designs/scene-layer/data/scenes');
  let n = 0;
  for (const id of ids) {
    const production = JSON.parse(fs.readFileSync(path.join(productions, id + '.json'), 'utf8'));
    const scene = JSON.parse(fs.readFileSync(path.join(scenes, production.scene + '.json'), 'utf8'));
    for (const edition of production.editions) {
      const found = narrationFindings(edition, scene);
      if (edition.narration?.mode !== 'spoken') continue;
      n += found.length;
      console.log(id + ' ' + edition.id + ': ' + (found.length ? found.length + ' findings' : 'every line reads as speech'));
      for (const f of found) console.log('  ' + f);
    }
  }
  process.exit(n ? 1 : 0);
}
