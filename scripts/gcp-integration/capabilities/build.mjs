#!/usr/bin/env node
// @ts-check
/**
 * Offline, deterministic builder for the GCP OpenTofu path. The DEPENDENCY opentofu-cli gains two operations,
 * plan-vault-google and apply-vault-google; each is wired as a mechanic, a PROVIDER with its label, and a runner
 * entry with its overlay; and the capabilities plan-gcp-infrastructure and apply-gcp-infrastructure-plan are
 * declared over them from DSL. Nothing is sent and nothing is read from the estate: every file written is the exact
 * input of one capability call that the owner makes through the installed CLI
 * (`sfx-api capability observe <capability> --input @<file> --json`), in the order manifest.json lists.
 *
 *   node build.mjs check
 *       Self-test: the canonical text rule against estate digests, the reused program fragments against the proven
 *       programs, and the drafted sources (DSL, contracts, operations file) against this file.
 *   node build.mjs sources
 *       Writes opentofu-cli.vault-google.operations.json, the two new DEPENDENCY operations, from this file.
 *   node build.mjs build <dependency-read.out.json> <out dir> [--limit <chars>] [--tag <tag>] [--keep-vocabulary]
 *       <dependency-read.out.json> is the saved output of sql-database-reader with read-dependency.request.json.
 *       Writes the build flights (F1 parts, F2), the compile checks, the first-call flight (F3, as flown: wiring.json
 *       `firstCall`) and manifest.json. --limit defaults to scripts/gcp-integration/limits.json's flightStepsChars.
 *   node build.mjs apply <plan-outcome.json> <out dir> [--run <planRunId>] [--tag <tag>] [--reference <name>]
 *       Writes the apply flight (F4) for exactly the saved plan the infrastructure-plan.v1 outcome names, with the key
 *       under infra/gcp-integration/environment.json's vault reference unless --reference names another, and prints
 *       the plan's resource changes for the owner to read before approving.
 *
 * Contracts (../contracts.mjs; contracts/gcp-integration/ and contracts/external/sfx-estate/): wiring.json and
 * scripts/gcp-integration/limits.json are validated
 * before anything else is read (and environment.json before an apply flight is made); the dependency read and the plan
 * outcome before they are used; the operations before
 * they are written or compared; every flight's promise and plan before they are serialized; every capability input
 * (gcp-integration/estate-call: a plan or apply request is the estate's own request contract, its configuration guard
 * included) and both manifests before any file is written: nothing is written unless everything holds. The estate's
 * request and outcome contracts are read from this repository's catalog by $id, and their declared text is derived
 * from it (identity and annotations removed) and checked against the DSL.
 */
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { fileURLToPath } from 'node:url';
import { contractId, estateSchema, violations } from '../contracts.mjs';
import { readEnvironment, readLimits } from '../config.mjs';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const at = (f) => (path.isAbsolute(f) ? f : path.join(HERE, f));
const read = (f) => fs.readFileSync(at(f), 'utf8').replace(/^﻿/, '');
const readJson = (f) => JSON.parse(read(f));
/** @param {string} m @returns {never} */
const fail = (m) => { console.error(`FAILED: ${m}`); process.exit(1); };
/** The value, when it satisfies the named contract; otherwise the build fails, naming each rule broken (never a value). @template T @param {string} name @param {T} value @param {string} label @returns {T} */
const holds = (name, value, label) => {
  const broken = violations(name, value);
  if (broken.length) fail(`${label} violates ${contractId(name)}:\n  ${broken.join('\n  ')}`);
  return value;
};
const wiring = holds('wiring', readJson('wiring.json'), 'wiring.json');
// The flight size and the estate's DSL limit are scripts/gcp-integration/limits.json's (gcp-integration/limits).
const limits = readLimits('nothing is built or written');
const OWNER = wiring.owner;
const DEP = wiring.dependency;

// ------------------------------------------------------------------ output: validated first, written last
/** Files of this command, by name: nothing is written until every one of them, and the manifest, holds. */
const pending = new Map();
/** A capability input the owner sends, held to what that capability takes (gcp-integration/estate-call). @param {string} file @param {string} capabilityId @param {unknown} input */
const putInput = (file, capabilityId, input) => {
  holds('estate-call', { capabilityId, input }, `${file} (the input of ${capabilityId})`);
  pending.set(file, JSON.stringify(input));
};
/** @param {string} out */
const flush = (out) => {
  fs.mkdirSync(out, { recursive: true });
  for (const [file, text] of pending) fs.writeFileSync(path.join(out, file), text);
};

// ------------------------------------------------------------------ canonical text and digests
// model.put_semantic_definition stores {"address":{"id","kind","namespace"},"format":"sidefx-semantic-definition.v1",
// "semantics":<semantics>} and keys it by the SHA-256 of that UTF-8 text. The semantics arrive as System.Text.Json
// writes them: compact, members in declaration order, and inside strings ", +, ', <, >, &, ` and every character
// outside printable ASCII as \uXXXX (the "u0022 rule"). A profile digest is "sha256:" and the SHA-256 of the profile
// written the same way without its profileDigest member. Verified offline on 2026-11-12 against http-client 49c65b6a,
// sfx-http-vault-exchange-port.v1 457911f7, http-client-vault-exchange 13b90f77 (profile 13b5a245), and
// opentofu-cli-plan b838e1d0 / opentofu-cli-apply 7131c481 (profiles bce92817 / b80d60a2) on DEPENDENCY 081fadab.
const BS = String.fromCharCode(92);
const u4 = (c) => `${BS}u${c.toString(16).toUpperCase().padStart(4, '0')}`;
const str = (s) => {
  let o = '"';
  for (let i = 0; i < s.length; i++) {
    const ch = s[i], c = s.charCodeAt(i);
    if (ch === '"') o += u4(c);
    else if (ch === BS) o += BS + BS;
    else if (ch === '\n') o += `${BS}n`;
    else if (ch === '\r') o += `${BS}r`;
    else if (ch === '\t') o += `${BS}t`;
    else if (ch === '\b') o += `${BS}b`;
    else if (ch === '\f') o += `${BS}f`;
    else if (c < 0x20 || c > 0x7e || "+'<>&`".includes(ch)) o += u4(c);
    else o += ch;
  }
  return `${o}"`;
};
/** @param {any} v @returns {string} */
const canon = (v) => (v === null ? 'null'
  : Array.isArray(v) ? `[${v.map(canon).join(',')}]`
  : typeof v === 'object' ? `{${Object.entries(v).map(([k, x]) => `${str(k)}:${canon(x)}`).join(',')}}`
  : typeof v === 'string' ? str(v) : JSON.stringify(v));
const sha = (s) => crypto.createHash('sha256').update(Buffer.from(s, 'utf8')).digest('hex');
const idRule = /^[a-z0-9][a-z0-9:.\-]*$/;
const envelope = (kind, namespace, id, semantics) => {
  if (![kind.toLowerCase(), namespace, id].every((x) => idRule.test(x))) fail(`identity outside the plain id rule: ${kind} ${namespace} ${id}`);
  return `{"address":{"id":"${id}","kind":"${kind}","namespace":"${namespace}"},"format":"sidefx-semantic-definition.v1","semantics":${canon(semantics)}}`;
};
const definitionDigest = (kind, namespace, id, semantics) => sha(envelope(kind, namespace, id, semantics));
const jsonHash = (v) => sha(JSON.stringify(v));

// ------------------------------------------------------------------ program vocabulary (object-graph.v1, csharp)
const L = (value) => ({ op: 'literal', value });
const P = (p) => ({ op: 'path', from: 'scope', path: p });
const J = (...items) => ({ op: 'join', value: { op: 'array', items }, separator: '' });
const A = (...items) => ({ op: 'array', items });
const JSONOBJ = 'new System.Text.Json.Nodes.JsonObject, System.Text.Json';
const WS = () => J(P('workspaceRoot'), L('/'), P('workspace'));
const IN_WS = (name) => J(P('workspaceRoot'), L('/'), P('workspace'), L(`/${name}`));
const REDACTED = '[GOOGLE_CREDENTIALS]';
const CHILD_PATH = '/usr/local/bin:/usr/bin:/bin';

/** Opening one vault entry inside the call: byte for byte the first 35 steps of http-client exchange-vault (2026-11-02). */
const vaultOpen = () => [
  { bind: 'voEntries', invocation: 'vault.$computed.$read', selector: L('entries') },
  { bind: 'voEntry', invocation: 'voEntries.$computed.$read', selector: P('credentialReference') },
  { bind: 'voNonce', invocation: 'voEntry.$computed.$read', selector: L('nonce') },
  { bind: 'voCiphertext', invocation: 'voEntry.$computed.$read', selector: L('ciphertext') },
  { bind: 'voTag', invocation: 'voEntry.$computed.$read', selector: L('tag') },
  { bind: 'voKeyVersionNode', invocation: 'voEntry.$computed.$read', selector: L('keyVersion') },
  { bind: 'voKeyVersion', invocation: 'voKeyVersionNode.ToJsonString', arguments: [L(null)] },
  { bind: 'voVaultId', invocation: 'vault.$computed.$read', selector: L('vaultId') },
  { bind: 'voHolder', invocation: JSONOBJ, arguments: [L(null)] },
  { invocation: 'voHolder.Add', arguments: [L('associatedData'), J(L('{"keyVersion":'), P('voKeyVersion'), L(',"referenceName":"'), P('credentialReference'), L('","vaultId":"'), P('voVaultId'), L('"}'))] },
  { bind: 'voAssociatedData', invocation: 'voHolder.$computed.$read', selector: L('associatedData') },
  { bind: 'voStart', invocation: 'new System.Diagnostics.ProcessStartInfo, System.Diagnostics.Process' },
  { invocation: 'voStart.FileName.$write', arguments: [L('secret-tool')] },
  { invocation: 'voStart.ArgumentList.Add', arguments: [L('lookup')] },
  { invocation: 'voStart.ArgumentList.Add', arguments: [L('service')] },
  { invocation: 'voStart.ArgumentList.Add', arguments: [P('keyService')] },
  { invocation: 'voStart.ArgumentList.Add', arguments: [L('key')] },
  { invocation: 'voStart.ArgumentList.Add', arguments: [P('keyReference')] },
  { invocation: 'voStart.RedirectStandardOutput.$write', arguments: [L(true)] },
  { invocation: 'voStart.UseShellExecute.$write', arguments: [L(false)] },
  { bind: 'voProcess', invocation: 'new System.Diagnostics.Process, System.Diagnostics.Process', release: { invocation: 'voProcess.Dispose' } },
  { invocation: 'voProcess.StartInfo.$write', arguments: [P('voStart')] },
  { invocation: 'voProcess.Start' },
  { bind: 'voKeyOutput', invocation: 'voProcess.StandardOutput.ReadToEnd' },
  { invocation: 'voProcess.WaitForExit' },
  { bind: 'voKey', invocation: 'voKeyOutput.Trim' },
  { bind: 'voCipher', invocation: 'new System.Security.Cryptography.AesGcm, System.Security.Cryptography', arguments: [P('voKey'), L(16)], release: { invocation: 'voCipher.Dispose' } },
  { bind: 'voCiphertextStream', invocation: 'new System.IO.MemoryStream', arguments: [P('voCiphertext')], release: { invocation: 'voCiphertextStream.Dispose' } },
  { bind: 'voCiphertextBytes', invocation: 'voCiphertextStream.ToArray' },
  { bind: 'voLength', invocation: 'voCiphertextBytes.$computed.$read', selector: L('Length') },
  { bind: 'voPlaintext', invocation: 'new System.Byte[]', arguments: [P('voLength')] },
  { bind: 'voEncoding', invocation: 'new System.Text.UTF8Encoding' },
  { bind: 'voAssociated', invocation: 'voEncoding.GetBytes', arguments: [P('voAssociatedData')] },
  { invocation: 'voCipher.Decrypt', arguments: [P('voNonce'), P('voCiphertextBytes'), P('voTag'), P('voPlaintext'), P('voAssociated')] },
  { bind: 'secret', invocation: 'voEncoding.GetString', arguments: [P('voPlaintext')] },
];

/**
 * One tofu command. The start info's environment is emptied, then holds only TF_IN_AUTOMATION, HOME (the workspace),
 * PATH and GOOGLE_CREDENTIALS (the opened entry), as sfx-api-host-http-request's accept hands a vault secret to its
 * child (Environment.Clear, then Add). Standard output and error come back with every occurrence of the credential
 * replaced. Read order and exit-code handling are those of opentofu-cli-plan and opentofu-cli-apply.
 */
const tofu = (n, args, cwd) => {
  const s = `${n}S`, p = `${n}P`;
  return [
    { bind: s, invocation: 'new System.Diagnostics.ProcessStartInfo, System.Diagnostics.Process' },
    { invocation: `${s}.FileName.$write`, arguments: [P('executable')] },
    ...args.map((a) => ({ invocation: `${s}.ArgumentList.Add`, arguments: [L(a)] })),
    { invocation: `${s}.WorkingDirectory.$write`, arguments: [cwd] },
    { invocation: `${s}.RedirectStandardOutput.$write`, arguments: [L(true)] },
    { invocation: `${s}.RedirectStandardError.$write`, arguments: [L(true)] },
    { invocation: `${s}.UseShellExecute.$write`, arguments: [L(false)] },
    { invocation: `${s}.Environment.Clear` },
    { invocation: `${s}.Environment.Add`, arguments: [L('TF_IN_AUTOMATION'), L('1')] },
    { invocation: `${s}.Environment.Add`, arguments: [L('HOME'), cwd] },
    { invocation: `${s}.Environment.Add`, arguments: [L('PATH'), L(CHILD_PATH)] },
    { invocation: `${s}.Environment.Add`, arguments: [L('GOOGLE_CREDENTIALS'), P('secret')] },
    { bind: p, invocation: 'new System.Diagnostics.Process, System.Diagnostics.Process', release: { invocation: `${p}.Dispose` } },
    { invocation: `${p}.StartInfo.$write`, arguments: [P(s)] },
    { invocation: `${p}.Start` },
    { bind: `${n}OutRaw`, invocation: `${p}.StandardOutput.ReadToEnd` },
    { bind: `${n}ErrRaw`, invocation: `${p}.StandardError.ReadToEnd` },
    { invocation: `${p}.WaitForExit` },
    { bind: `${n}Exit`, invocation: `${p}.$computed.$read`, selector: L('ExitCode') },
    { bind: `${n}Out`, invocation: `${n}OutRaw.Replace`, arguments: [P('secret'), L(REDACTED)] },
    { bind: `${n}Err`, invocation: `${n}ErrRaw.Replace`, arguments: [P('secret'), L(REDACTED)] },
    { bind: `${n}Result`, invocation: JSONOBJ, arguments: [L(null)] },
    { invocation: `${n}Result.Add`, arguments: [L('exitCode'), P(`${n}Exit`)] },
    { invocation: `${n}Result.Add`, arguments: [L('stdout'), P(`${n}Out`)] },
    { invocation: `${n}Result.Add`, arguments: [L('stderr'), P(`${n}Err`)] },
  ];
};

/** opentofu-cli-plan steps 00-06: the workspace directory, the stale saved plan removed, main.tf written. */
const writeWorkspace = () => [
  { bind: 'directory', invocation: 'new System.IO.DirectoryInfo', arguments: [WS()] },
  { invocation: 'directory.Create' },
  { bind: 'stalePlan', invocation: 'new System.IO.FileInfo', arguments: [IN_WS('plan.tfplan')] },
  { invocation: 'stalePlan.Delete' },
  { bind: 'writer', invocation: 'new System.IO.StreamWriter', arguments: [IN_WS('main.tf')] },
  { invocation: 'writer.Write', arguments: [P('configuration')] },
  { invocation: 'writer.Close' },
];

/** opentofu-cli-plan steps 72-99: digest the saved plan, select the status by exit code, assemble infrastructure-plan.v1. */
const planOutcome = () => [
  { bind: 'planFile', invocation: 'new System.IO.FileStream', arguments: [IN_WS('plan.tfplan'), L(4)], release: { invocation: 'planFile.Dispose' } },
  { bind: 'planMemory', invocation: 'new System.IO.MemoryStream', release: { invocation: 'planMemory.Dispose' } },
  { invocation: 'planFile.CopyTo', arguments: [P('planMemory')] },
  { bind: 'planBytes', invocation: 'planMemory.ToArray' },
  { bind: 'planHasher', invocation: 'new System.Security.Cryptography.SHA256Managed, System.Security.Cryptography', release: { invocation: 'planHasher.Dispose' } },
  { bind: 'planSha256', invocation: 'planHasher.ComputeHash', arguments: [P('planBytes')] },
  { bind: 'holder', invocation: JSONOBJ, arguments: [L(null)] },
  { invocation: 'holder.Add', arguments: [L('status'), A(L('PLANNED'), L('PLAN_FAILED'))] },
  { bind: 'statusChoices', invocation: 'holder.$computed.$read', selector: L('status') },
  { bind: 'status', invocation: 'statusChoices.$computed.$read', selector: P('planExit') },
  { invocation: 'holder.Add', arguments: [L('planText'), A(P('showOut'), L('null'))] },
  { bind: 'planTextChoices', invocation: 'holder.$computed.$read', selector: L('planText') },
  { bind: 'planText', invocation: 'planTextChoices.$computed.$read', selector: P('showExit') },
  { bind: 'diagnostics', invocation: JSONOBJ, arguments: [L(null)] },
  { invocation: 'diagnostics.Add', arguments: [L('init'), P('initResult')] },
  { invocation: 'diagnostics.Add', arguments: [L('plan'), P('planResult')] },
  { invocation: 'diagnostics.Add', arguments: [L('showExitCode'), P('showExit')] },
  { invocation: 'diagnostics.Add', arguments: [L('showStderr'), P('showErr')] },
  { bind: 'head', invocation: JSONOBJ, arguments: [L(null)] },
  { invocation: 'head.Add', arguments: [L('contractId'), L('infrastructure-plan.v1')] },
  { invocation: 'head.Add', arguments: [L('status'), P('status')] },
  { invocation: 'head.Add', arguments: [L('workspace'), P('workspace')] },
  { invocation: 'head.Add', arguments: [L('planDigest'), P('planSha256')] },
  { invocation: 'head.Add', arguments: [L('diagnostics'), P('diagnostics')] },
  { bind: 'headText', invocation: 'head.ToJsonString', arguments: [L(null)] },
  { bind: 'headTail', invocation: 'headText.Substring', arguments: [L(1)] },
  { invocation: 'holder.Add', arguments: [L('outcome'), J(L('{"plan":'), P('planText'), L(','), P('headTail'))] },
  { bind: 'value', invocation: 'holder.$computed.$read', selector: L('outcome') },
];

/** opentofu-cli-apply steps 00-12: digest the saved plan; a missing plan or a different digest throws before anything else. */
const applyGate = () => [
  { bind: 'planFile', invocation: 'new System.IO.FileStream', arguments: [IN_WS('plan.tfplan'), L(3)], release: { invocation: 'planFile.Dispose' } },
  { bind: 'planMemory', invocation: 'new System.IO.MemoryStream', release: { invocation: 'planMemory.Dispose' } },
  { invocation: 'planFile.CopyTo', arguments: [P('planMemory')] },
  { bind: 'planBytes', invocation: 'planMemory.ToArray' },
  { bind: 'planHasher', invocation: 'new System.Security.Cryptography.SHA256Managed, System.Security.Cryptography', release: { invocation: 'planHasher.Dispose' } },
  { bind: 'planSha256', invocation: 'planHasher.ComputeHash', arguments: [P('planBytes')] },
  { bind: 'digest', invocation: JSONOBJ, arguments: [L(null)] },
  { invocation: 'digest.Add', arguments: [L('planSha256'), P('planSha256')] },
  { bind: 'digestText', invocation: 'digest.$computed.$read', selector: L('planSha256') },
  { bind: 'gate', invocation: JSONOBJ, arguments: [L(null)] },
  { invocation: 'gate.Add', arguments: [P('digestText'), WS()] },
  { bind: 'approved', invocation: 'gate.$computed.$read', selector: P('planDigest') },
  { bind: 'approvedDirectory', invocation: 'new System.IO.DirectoryInfo', arguments: [P('approved')] },
];

/** opentofu-cli-apply steps 56-71, with the applied planDigest added to the outcome (infrastructure-apply.v1 admits it). */
const applyOutcome = () => [
  { bind: 'holder', invocation: JSONOBJ, arguments: [L(null)] },
  { invocation: 'holder.Add', arguments: [L('status'), A(L('APPLIED'), L('APPLY_FAILED'))] },
  { bind: 'statusChoices', invocation: 'holder.$computed.$read', selector: L('status') },
  { bind: 'status', invocation: 'statusChoices.$computed.$read', selector: P('applyExit') },
  { invocation: 'holder.Add', arguments: [L('stateText'), A(P('stateOut'), L('null'))] },
  { bind: 'stateTextChoices', invocation: 'holder.$computed.$read', selector: L('stateText') },
  { bind: 'stateText', invocation: 'stateTextChoices.$computed.$read', selector: P('stateExit') },
  { bind: 'head', invocation: JSONOBJ, arguments: [L(null)] },
  { invocation: 'head.Add', arguments: [L('contractId'), L('infrastructure-apply.v1')] },
  { invocation: 'head.Add', arguments: [L('status'), P('status')] },
  { invocation: 'head.Add', arguments: [L('workspace'), P('workspace')] },
  { invocation: 'head.Add', arguments: [L('planDigest'), P('planDigest')] },
  { invocation: 'head.Add', arguments: [L('apply'), P('applyResult')] },
  { bind: 'headText', invocation: 'head.ToJsonString', arguments: [L(null)] },
  { bind: 'headTail', invocation: 'headText.Substring', arguments: [L(1)] },
  { invocation: 'holder.Add', arguments: [L('outcome'), J(L('{"state":'), P('stateText'), L(','), P('headTail'))] },
  { bind: 'value', invocation: 'holder.$computed.$read', selector: L('outcome') },
];

// The cell before these operations is the vault read sfx-vault-host-read-port.v1, whose result is {keyReference,
// keyService, vault, context: <its whole input>}; the cell before that is acquire, whose result is {executable,
// workspaceRoot, context: <the request>}. So the request sits at context.context.
const referenceParameters = [
  { name: 'vault', source: 'input', path: 'vault' },
  { name: 'keyReference', source: 'input', path: 'keyReference' },
  { name: 'keyService', source: 'input', path: 'keyService' },
  { name: 'executable', source: 'input', path: 'context.executable' },
  { name: 'workspaceRoot', source: 'input', path: 'context.workspaceRoot' },
  { name: 'workspace', source: 'input', path: 'context.context.workspace' },
  { name: 'credentialReference', source: 'input', path: 'context.context.credentialReference' },
];

const operations = () => [
  {
    operationId: 'plan-vault-google',
    meaning: 'Plan with a Google credential held in the vault. The vault document, key reference and key service arrive by reference from the vault read before this call, the executable and workspace root from acquire, and the workspace, configuration and credential reference from the request. The referenced entry is opened inside this call (secret-tool releases the vault key; AES-GCM with the entry\'s associated data) and given to OpenTofu only as GOOGLE_CREDENTIALS, which the google provider and the gcs backend both read, in a process environment emptied of everything else except TF_IN_AUTOMATION, HOME (the workspace directory) and PATH. The configuration is written to main.tf in <workspaceRoot>/<workspace> after the stale saved plan is removed, and tofu init, tofu plan to plan.tfplan and tofu show -json of that plan run there. Standard output and error return with every occurrence of the credential replaced by [GOOGLE_CREDENTIALS]; the credential is never returned, passed as an argument or written to a file. Returns infrastructure-plan.v1: PLANNED or PLAN_FAILED by the plan exit code, the workspace, the SHA-256 of the saved plan (base64), the plan document (or null when show fails) and the diagnostics.',
    parameters: [...referenceParameters, { name: 'configuration', source: 'input', path: 'context.context.configuration' }],
    result: { from: 'value', encoding: 'json-text' },
    programs: { csharp: [...vaultOpen(), ...writeWorkspace(), ...tofu('init', ['init', '-input=false', '-no-color'], WS()), ...tofu('plan', ['plan', '-input=false', '-no-color', '-out=plan.tfplan'], WS()), ...tofu('show', ['show', '-json', '-no-color', 'plan.tfplan'], WS()), ...planOutcome()] },
  },
  {
    operationId: 'apply-vault-google',
    meaning: 'Apply a saved plan with a Google credential held in the vault. The saved plan plan.tfplan of <workspaceRoot>/<workspace> is digested first, and the call goes on only when its SHA-256 (base64) is the requested planDigest: a missing saved plan or a different digest throws before the vault entry is opened or anything runs. The referenced entry is then opened inside this call and given to OpenTofu only as GOOGLE_CREDENTIALS in a process environment emptied of everything else except TF_IN_AUTOMATION, HOME (the workspace directory) and PATH, for tofu apply of the saved plan and tofu show -json of the resulting state. Standard output and error return with every occurrence of the credential replaced by [GOOGLE_CREDENTIALS]; the credential is never returned, passed as an argument or written to a file. Returns infrastructure-apply.v1: APPLIED or APPLY_FAILED by the apply exit code, the workspace, the applied planDigest, the apply diagnostics and the state document (or null when show fails).',
    parameters: [...referenceParameters, { name: 'planDigest', source: 'input', path: 'context.context.planDigest' }],
    result: { from: 'value', encoding: 'json-text' },
    programs: { csharp: [...applyGate(), ...vaultOpen(), ...tofu('apply', ['apply', '-input=false', '-no-color', 'plan.tfplan'], P('approved')), ...tofu('state', ['show', '-json', '-no-color'], P('approved')), ...applyOutcome()] },
  },
];
const OPERATIONS_FILE = 'opentofu-cli.vault-google.operations.json';

// ------------------------------------------------------------------ declarations
const mechanicSemantics = (w) => ({ projectionTarget: 'csharp', status: 'DECLARED', implementationRef: `sidefx:dependencies/${DEP.id}`, authority: { mode: 'capability', name: w.mechanicId, userStory: w.userStory } });

/** The PROVIDER catalog, runner entry and overlay, in the shape that reproduces opentofu-cli-plan b838e1d0 and opentofu-cli-apply 7131c481. */
function provider(w, op, depDigest) {
  const cref = `sidefx:capabilities/${w.conformanceCapability}`, source = `sha256:${depDigest}`, impl = `sidefx:dependencies/${DEP.id}`;
  const core = { profileType: 'sda-provider-profile.v2', profileId: w.providerId, providerId: w.providerId, mechanicIds: [w.mechanicId], implementationRef: impl, sourceAuthorityDigest: source, effectClassification: w.effectClassification, determinism: 'testimony-governed', conformanceRefs: [cref], physicalPrimitiveProfiles: [] };
  const profileDigest = `sha256:${sha(canon(core))}`;
  const profile = { profileType: core.profileType, profileId: core.profileId, profileDigest, providerId: core.providerId, mechanicIds: core.mechanicIds, implementationRef: impl, sourceAuthorityDigest: source, effectClassification: core.effectClassification, determinism: core.determinism, conformanceRefs: core.conformanceRefs, physicalPrimitiveProfiles: [] };
  const lang = { operationId: op.operationId, parameters: op.parameters, result: op.result, program: op.programs.csharp };
  const catalog = {
    providerId: w.providerId, name: w.label, declarationProfile: 'sda-platform-capability-catalog.v1', effectClassification: w.effectClassification, profile,
    dependency: { objectKind: 'DEPENDENCY', namespace: DEP.namespace, id: DEP.id, definitionDigest: source, operationId: op.operationId },
    providerProfiles: [{ providerProfileId: w.providerId, language: 'csharp', providerModule: w.type, providerAssembly: w.assembly, providerExport: '.ctor', factory: true, effectClassification: w.effectClassification, operations: [lang] }],
    capabilities: [{ capabilityId: w.mechanicId, kind: 'graph-profile', projectionTarget: 'csharp', status: 'DECLARED', implementationRef: `${impl}#operations/${op.operationId}/programs/csharp`, conformanceRef: cref }],
  };
  const digest = definitionDigest('PROVIDER', 'sidefx:providers', w.providerId, catalog);
  const entry = { providerProfileId: w.providerId, language: 'csharp', type: w.type, method: '.ctor', assembly: w.assembly, factory: true, effectClassification: w.effectClassification, operations: [lang], sourceProviderDefinitionDigest: `sha256:${digest}` };
  const overlay = { mechanicId: w.mechanicId, providerProfileId: w.providerId, providerProfileDigest: profileDigest, implementationRef: impl };
  return { catalog, digest, profileDigest: profileDigest.slice(7), entry, overlay };
}

/** A read of the runner's configuration: how many of the given entries and overlays are bound at the given digests. */
function runnerRead(ours, generic) {
  const entries = (l) => l.map((x) => `(JSON_VALUE(p.value,'$.providerProfileId')=N'${x.providerId}' AND JSON_VALUE(p.value,'$.language')=N'csharp' AND JSON_VALUE(p.value,'$.sourceProviderDefinitionDigest')=N'sha256:${x.digest}')`).join(' OR ');
  const overlays = (l) => l.map((x) => `(JSON_VALUE(b.value,'$.mechanicId')=N'${x.mechanicId}' AND JSON_VALUE(b.value,'$.providerProfileId')=N'${x.providerId}' AND JSON_VALUE(b.value,'$.providerProfileDigest')=N'sha256:${x.profileDigest}')`).join(' OR ');
  const count = (l) => `(SELECT COUNT(*) FROM OPENJSON(@c,'$.providers') p WHERE ${entries(l)})+(SELECT COUNT(*) FROM OPENJSON(@c,'$.overlayBindings') b WHERE ${overlays(l)})`;
  const statement = `SET NOCOUNT ON; DECLARE @c nvarchar(max)=(SELECT TOP (1) JSON_QUERY(d.definition_json,'$.semantics.configuration') FROM analysis.v_selected_semantic_definition d WHERE d.estate_model_pk=(SELECT estate_model_pk FROM source.current_model WHERE singleton_id=1) AND d.object_kind=N'PORT' AND d.namespace_id=N'${wiring.runner.namespace_id}' AND d.declared_id=N'${wiring.runner.port_id}'); SELECT (SELECT ${count(ours)} AS bound,${count(generic)} AS genericBound,(SELECT COUNT(*) FROM OPENJSON(@c,'$.providers')) AS providerCount,(SELECT COUNT(*) FROM OPENJSON(@c,'$.overlayBindings')) AS overlayCount FOR JSON PATH,WITHOUT_ARRAY_WRAPPER) AS value;`;
  return { dataSource: 'sfx-estate-database', statement, resultColumn: 'value', input: {} };
}

// ------------------------------------------------------------------ DSL and contracts
// A contract the estate declares lives in this repository's catalog (contracts/external/sfx-estate/) with a versioned
// $id and annotations; its declared text is the schema without them, every validation keyword in its order, written
// compactly. Only schema positions are walked, so a value (a const, an enum) is never touched.
const ANNOTATIONS = new Set(['title', 'description', '$comment', 'examples']);
const SCHEMA_MAPS = new Set(['properties', 'patternProperties', '$defs', 'definitions', 'dependentSchemas']);
const SCHEMA_VALUES = new Set(['items', 'additionalItems', 'contains', 'not', 'if', 'then', 'else', 'additionalProperties', 'unevaluatedProperties', 'unevaluatedItems', 'propertyNames', 'contentSchema']);
const SCHEMA_ARRAYS = new Set(['allOf', 'anyOf', 'oneOf', 'prefixItems']);
/** @param {any} schema @returns {any} */
const declaredSchema = (schema) => {
  if (!schema || typeof schema !== 'object' || Array.isArray(schema)) return schema;
  /** @type {Record<string, unknown>} */
  const out = {};
  for (const [k, v] of Object.entries(schema)) {
    if (ANNOTATIONS.has(k)) continue;
    if (SCHEMA_MAPS.has(k) && v && typeof v === 'object') out[k] = Object.fromEntries(Object.entries(v).map(([n, x]) => [n, declaredSchema(x)]));
    else if (SCHEMA_VALUES.has(k)) out[k] = Array.isArray(v) ? v.map(declaredSchema) : declaredSchema(v);
    else if (SCHEMA_ARRAYS.has(k) && Array.isArray(v)) out[k] = v.map(declaredSchema);
    else out[k] = v;
  }
  return out;
};
/** The text the estate declares for a contract of the catalog. @param {string} id */
const declaredText = (id) => {
  const { $schema: _schema, $id: _id, ...rest } = estateSchema(id);
  return JSON.stringify(declaredSchema(rest));
};

function capabilitySources() {
  return wiring.capabilities.map((c) => {
    const source = read(c.dsl).replace(/\r\n/g, '\n');
    if (/[^\x00-\x7F]/.test(source)) fail(`${c.dsl} is not ASCII`);
    if (source.length > limits.dslMaxChars) fail(`${c.dsl} exceeds compile-capability-dsl's ${limits.dslMaxChars} characters`);
    const lines = source.split('\n');
    const contractLine = (kind, id) => {
      const line = lines.find((l) => l.startsWith(`${kind} contract ${id} `));
      if (!line) fail(`${c.dsl}: no ${kind} contract ${id}`);
      return line.slice(`${kind} contract ${id} `.length);
    };
    const input = contractLine('input', c.inputContract.id), output = contractLine('output', c.outputContract.id);
    if (input !== declaredText(c.inputContract.schema)) fail(`${c.dsl}: the input contract differs from ${c.inputContract.schema}`);
    if (output !== declaredText(c.outputContract.schema)) fail(`${c.dsl}: the output contract differs from ${c.outputContract.schema}`);
    if (sha(output) !== c.outputContract.knownSchemaDigest) fail(`${c.dsl}: ${c.outputContract.id} would not be the reused schema ${c.outputContract.knownSchemaDigest}`);
    JSON.parse(input);
    for (const port of c.operationPorts) if (!lines.includes(`platform bind ${port}`)) fail(`${c.dsl}: no platform bind ${port}`);
    for (const w of wiring.operations) if (w.conformanceCapability === c.capabilityId && !source.includes(`"providerId":"${w.providerId}"`)) fail(`${c.dsl}: does not bind ${w.providerId}`);
    return { ...c, source };
  });
}

// ------------------------------------------------------------------ flights
const verify = (kind) => ({ verificationCapabilityId: 'read-harness-authoring-state', preflight: { input: { changeKind: kind, includeDefinitions: true }, expected: { disposition: 'terminated' } }, route: { resolvedDisposition: 'terminated' } });
const step = (stepId, capabilityId, historicalBasis, input, obligationIds, path_, equals) => ({ stepId, capabilityId, historicalBasis, input, obligationIds, expect: { path: path_, equals } });
const BASIS = {
  dependency: 'plan 387 (flight 8d6f5bca, 2026-10-28) declared DEPENDENCY opentofu-cli 081fadab through model-declare-semantic-object; sfx-api revised DEPENDENCY sfx-api-ingress the same way (run dcd49b97, 2026-10-31) and left its untouched PROVIDER citing the earlier definition',
  proveDefinition: 'plans 341, 387 and 365 proved revisions with analysis-read-selected-definition; this digest is the canonical text (u0022 rule) that reproduces opentofu-cli-plan b838e1d0 and opentofu-cli-apply 7131c481 offline',
  mechanic: 'flight 4a (plan 342, 2026-10-27) declared opentofu-plan-port.v1 and opentofu-apply-port.v1 through model-declare-platform-capability; sfx-api declared sfx-api-run-trace-encode-port.v1 the same way (run d52680e6)',
  provider: 'plans 388 and 389 (2026-10-28) declared PROVIDERs opentofu-cli-plan b838e1d0 and opentofu-cli-apply 7131c481 at their computed digests in this catalog shape; sfx-api-run-trace-encode was declared new without expected_digest (run d6b9ef21)',
  label: 'flight 4b labelled each new opentofu PROVIDER with model-set-definition-label; sfx-api runs e833fd52 and bcbaabda',
  binding: 'plans 390 and 391 (2026-10-28) upserted the opentofu entries and overlays on run-declared-graph-execute (bound 10); sfx-api runner bindings 4b9349de and 010bc1ee upserted only their two elements',
  bindingRead: 'flight 4b prove-bindings-opentofu read the runner configuration with sql-database-reader on sfx-estate-database',
  declare: 'the 2026-11-10 composition build flew capability-from-dsl through apply-declared-change with read-harness-authoring-state verification; plans 390 and 391 declared plan-infrastructure and apply-infrastructure-plan acquire-then-operate; store-credential and open-api-session bind sfx-vault-host-read-port.v1 with config {providerId, dependency}',
  variants: 'flight 4b declare-*-variants: model-reconcile-scenario-variants with PLANNED/PLAN_FAILED and APPLIED/APPLY_FAILED',
  document: 'plan.mjs (2026-11-09) proved each declared capability with read-declared-capability-document',
  conformance: 'flight 4b prove-*-conformant: read-topology-conformance; plan-infrastructure and apply-infrastructure-plan read CONFORMANT on 2026-11-12',
  firstCall: 'discovery: the first call of plan-gcp-infrastructure; plan-infrastructure ran PLANNED (74c5c697) with the same workspace, init, plan, show and digest steps, and run 90f09442 (2026-11-12) reached tofu init for this workspace without a credential',
  apply: 'proven: apply-gcp-infrastructure-plan ran APPLIED for the network (6cc6a21a) and the cluster (b5a75e56) through owner-approved flights; apply-infrastructure-plan refused a wrong digest before anything ran (670bfa51) with the same gate steps',
};

function flightFiles(code, f) {
  const header = { stepId: 'plan-header', contractId: 'estate-flight-plan.v1', promiseId: f.promiseId, flightType: 'execution', workClass: 'capability-build', unknowns: f.unknowns ?? [] };
  if (f.promiseId.length > 60) fail(`promise id over 60 characters: ${f.promiseId}`);
  holds('flight-plan', { header, steps: f.steps }, `${code}'s plan`);
  const stepsJson = JSON.stringify([header, ...f.steps]);
  const promise = holds('flight-promise', { contractId: 'flight-promise.v1', promiseId: f.promiseId, workClass: 'capability-build', statement: f.statement, obligations: f.obligations }, `${code}'s promise`);
  const files = [
    [`${code}-1-promise.json`, 'apply-declared-change', { contractId: 'declared-change.v1', changeKind: 'content-artifact-change', payload: { contractId: 'content-artifact-change.v1', artifactKind: `flight-promise:${f.promiseId}`, text: JSON.stringify(promise), ...verify('content-artifact-change') } }, '$.disposition = COMMITTED'],
    [`${code}-2-record.json`, 'record-flight-plan', { principalId: OWNER, agentId: f.agentId, objective: f.objective, stepsJson }, '$.status = RECORDED; keep planRevision and planDigest'],
    [`${code}-3-review.json`, 'review-flight-plan', { principalId: OWNER, agentId: f.agentId, promiseId: f.promiseId }, '$.verdict = CONFORMANT, findingCount 0'],
    [`${code}-4-report.json`, 'generate-flight-plan-report-md', { principalId: OWNER, agentId: f.agentId }, 'the report; the owner reads it before approving'],
    [`${code}-5-approve.template.json`, 'approve-flight-plan', { principalId: OWNER, agentId: f.agentId, planDigest: '<planDigest from the record output>', ownerStatement: '<the owner\'s own words>' }, '$.clearanceStatus = CLEARED'],
    [`${code}-6-fly.template.json`, 'fly-flight-plan', { principalId: OWNER, agentId: f.agentId, promiseId: f.promiseId, planRevision: '<planRevision from the record output>' }, `$.status = COMPLETE, ${f.steps.length} of ${f.steps.length} steps PASSED`],
    [`${code}-7-closure.json`, 'read-flight-closure', { promiseId: f.promiseId }, '$.verdict = PROMISE_CLOSED'],
  ];
  for (const [name, capability, input] of files) putInput(name, capability, input);
  return { code, agentId: f.agentId, promiseId: f.promiseId, steps: f.steps.map((s) => s.stepId), stepsJsonChars: stepsJson.length, files: files.map(([file, capability, , expect]) => ({ file, capability, expect })) };
}

/** Packs consecutive groups into flights under the size limit; a single step over the limit is run directly by the owner. */
function pack(groups, limit) {
  const parts = [], direct = [];
  let cur = [];
  const size = (gs) => JSON.stringify(gs.flatMap((g) => g.steps)).length + 600;
  for (const g of groups) {
    const big = g.steps.filter((s) => JSON.stringify(s).length + 600 > limit);
    if (big.length) { direct.push(...big); g.steps = g.steps.filter((s) => !big.includes(s)); }
    if (cur.length && size([...cur, g]) > limit) { parts.push(cur); cur = []; }
    cur.push(g);
  }
  if (cur.length) parts.push(cur);
  return { parts, direct };
}

// ------------------------------------------------------------------ commands
function check() {
  const v1 = { projectionTarget: 'csharp', status: 'DECLARED', implementationRef: 'sidefx:dependencies/http-client', authority: { mode: 'capability', name: 'sfx-http-vault-exchange-port.v1', userStory: { actor: 'a capability author', intent: 'exchange one HTTP request whose credential is held in the host vault', outcome: 'the DEPENDENCY http-client opens the referenced vault entry inside its exchange-vault call, sends the request with the credential header and returns the status, the response headers and the body text' } } };
  const v2 = { profileType: 'sda-provider-profile.v2', profileId: 'http-client-vault-exchange', providerId: 'http-client-vault-exchange', mechanicIds: ['sfx-http-vault-exchange-port.v1'], implementationRef: 'sidefx:dependencies/http-client', sourceAuthorityDigest: 'sha256:49c65b6a6af3db939982431ffdf0cdb7f1b859699588825c47939b2403c194b1', effectClassification: 'observation', determinism: 'testimony-governed', conformanceRefs: ['sidefx:capabilities/http-exchange'], physicalPrimitiveProfiles: [] };
  const [plan, apply] = operations(), pp = plan.programs.csharp, ap = apply.programs.csharp;
  const results = [
    ['mechanic definition digest (estate 457911f7)', definitionDigest('CAPABILITY', 'sidefx:platform-capabilities', 'sfx-http-vault-exchange-port.v1', v1) === '457911f79ef7576dde457a6fd92b2125cf394f6126f3a962a943dd3d53a7c617'],
    ['profile digest rule (estate 13b5a245)', sha(canon(v2)) === '13b5a245c3efa28f2c8e24379049452d82328a9be95856c0d21b75c474db0170'],
    ['u0022 rule', canon({ a: '{"x":+1}' }) === `{"a":"{${BS}u0022x${BS}u0022:${BS}u002B1}"}`],
    ['vault open = exchange-vault steps 00-34', jsonHash(vaultOpen()) === '53000895dc2f2cbcd320c778661a5d2f6ec1ab2879caf32d150685b746412132'],
    ['workspace write = opentofu-cli-plan steps 00-06', jsonHash(writeWorkspace()) === 'a7d2791886882b74b6513358e626f60b8646aa24828ab932e775ed7d2fa94462'],
    ['plan outcome = opentofu-cli-plan steps 72-99', jsonHash(planOutcome()) === 'dcb3a4d256d80bd69fe4226777ae4e518c61da009601ec2546d10f2631ad449b'],
    ['apply gate = opentofu-cli-apply steps 00-12', jsonHash(applyGate()) === 'f6a9d0105e3e1197cf781107ea2044da00c1f0196f5ab7d87a79afe271cd495e'],
    ['plan program opens the vault before any process', pp.findIndex((s) => s.bind === 'secret') < pp.findIndex((s) => s.bind === 'initS')],
    ['apply program gates before the vault opens', ap.findIndex((s) => s.bind === 'approvedDirectory') < ap.findIndex((s) => s.bind === 'voEntries')],
    ['the secret only reaches Environment.Add and Replace', [...pp, ...ap].every((s) => !JSON.stringify(s.arguments ?? []).includes('"path":"secret"') || /\.Environment\.Add$|\.Replace$/.test(s.invocation))],
    ['no outcome member is built from the secret or unredacted output', [...pp, ...ap].filter((s) => /^(head|holder|diagnostics|\w+Result)\.Add$/.test(s.invocation)).every((s) => !JSON.stringify(s.arguments).includes('"secret"') && !/OutRaw|ErrRaw/.test(JSON.stringify(s.arguments)))],
    [`the operations satisfy ${contractId('dependency-operations')}`, violations('dependency-operations', operations()).length === 0],
    [`${OPERATIONS_FILE} equals this file`, fs.existsSync(at(OPERATIONS_FILE)) && read(OPERATIONS_FILE).trim() === JSON.stringify(operations(), null, 1)],
  ];
  capabilitySources();
  results.push(['DSL contracts (as the catalog declares them), ports and providers', true]);
  for (const [name, ok] of results) console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}`);
  if (results.some(([, ok]) => !ok)) process.exit(1);
}

function sources() {
  fs.writeFileSync(at(OPERATIONS_FILE), `${JSON.stringify(holds('dependency-operations', operations(), OPERATIONS_FILE), null, 1)}\n`);
  console.log(`wrote ${OPERATIONS_FILE}`);
}

function readDependency(file) {
  let doc = JSON.parse(fs.readFileSync(file, 'utf8').replace(/^﻿/, ''));
  if (typeof doc.value === 'string') doc.value = JSON.parse(doc.value);
  const row = doc.value?.semantics ? doc.value : doc.semantics ? doc : null;
  if (!row || typeof row.definitionDigest !== 'string') fail('the dependency read has no {definitionDigest, semantics}: save the output of sql-database-reader with read-dependency.request.json');
  holds('dependency-read', row, `the dependency read in ${file}`);
  const computed = definitionDigest('DEPENDENCY', DEP.namespace, DEP.id, row.semantics);
  if (computed !== row.definitionDigest) fail(`the canonical text of the read semantics digests to ${computed}, not ${row.definitionDigest}; do not build`);
  return row;
}

function reviseDependency(current, keepVocabulary) {
  const s = structuredClone(current), changes = [];
  if (!keepVocabulary) {
    const { from, to } = DEP.vocabularyCorrection;
    const fix = (where, t) => { if (typeof t === 'string' && t.includes(from)) { changes.push(`vocabulary: ${where}`); return t.split(from).join(to); } return t; };
    s.meaning = fix('meaning', s.meaning);
    for (const o of s.operations) o.meaning = fix(`operation ${o.operationId}`, o.meaning);
  }
  if (typeof s.meaning === 'string' && !s.meaning.includes(DEP.meaningAddition.trim())) { s.meaning += DEP.meaningAddition; changes.push('meaning names the new operations'); }
  const ids = s.operations.map((o) => o.operationId);
  for (const id of DEP.existingOperations) if (!ids.includes(id)) fail(`the DEPENDENCY has no operation ${id}; read it again`);
  for (const op of operations()) {
    const i = ids.indexOf(op.operationId);
    if (i < 0) { s.operations.push(op); changes.push(`operation ${op.operationId} added`); }
    else if (canon(s.operations[i]) !== canon(op)) fail(`the DEPENDENCY already has a different ${op.operationId}`);
  }
  for (const id of DEP.existingOperations) {
    const before = current.operations.find((o) => o.operationId === id), after = s.operations.find((o) => o.operationId === id);
    if (canon({ ...before, meaning: null }) !== canon({ ...after, meaning: null })) fail(`operation ${id} would change beyond its meaning`);
  }
  return { semantics: s, changes };
}

function build(depFile, out, opts) {
  const tag = opts.tag ?? 'r1', limit = Number(opts.limit ?? limits.flightStepsChars);
  const current = readDependency(depFile);
  if (current.definitionDigest !== DEP.knownDefinitionDigest) console.warn(`note: the DEPENDENCY is ${current.definitionDigest}, not the known ${DEP.knownDefinitionDigest}; building on the read definition`);
  const { semantics, changes } = reviseDependency(current.semantics, opts.keepVocabulary);
  const depDigest = definitionDigest('DEPENDENCY', DEP.namespace, DEP.id, semantics);
  const ops = operations();
  const wired = wiring.operations.map((w) => {
    const op = ops.find((o) => o.operationId === w.operationId);
    const mech = mechanicSemantics(w);
    return { w, op, mech, mechDigest: definitionDigest('CAPABILITY', 'sidefx:platform-capabilities', w.mechanicId, mech), ...provider(w, op, depDigest) };
  });
  const ours = wired.map((x) => ({ providerId: x.w.providerId, digest: x.digest, mechanicId: x.w.mechanicId, profileDigest: x.profileDigest }));
  const generic = Object.entries(wiring.untouched.providers).map(([providerId, g]) => ({ providerId, digest: g.definitionDigest, mechanicId: g.mechanicId, profileDigest: g.profileDigest }));
  const runner = runnerRead(ours, generic);
  const caps = capabilitySources();

  // F1: DEPENDENCY, mechanics, PROVIDERs with labels, runner bindings, and proof that the generic pair is untouched.
  const groups = [
    { obligation: { obligationId: 'O1', statement: `DEPENDENCY opentofu-cli is revised from ${current.definitionDigest} to ${depDigest}: its five operations unchanged but for meaning text, plus plan-vault-google and apply-vault-google.`, evidence: `COMMITTED; definition digest ${depDigest}` },
      steps: [step('declare-dependency-opentofu-cli', 'model-declare-semantic-object', BASIS.dependency, { object_kind: 'DEPENDENCY', namespace_id: DEP.namespace, declared_id: DEP.id, semantics_json: semantics }, ['O1'], '$.status', 'COMMITTED'),
        step('prove-dependency-opentofu-cli', 'analysis-read-selected-definition', BASIS.proveDefinition, { namespace_id: DEP.namespace, declared_id: DEP.id }, ['O1'], '$.rows[0].definition_digest', depDigest)] },
    { obligation: { obligationId: 'O2', statement: `The mechanics ${wired.map((x) => `${x.w.mechanicId} (${x.mechDigest})`).join(' and ')} are declared on the DEPENDENCY.`, evidence: 'COMMITTED; definition digests' },
      steps: wired.flatMap((x) => [step(`declare-mechanic-${x.w.operationId}`, 'model-declare-platform-capability', BASIS.mechanic, { capability_id: x.w.mechanicId, semantics_json: x.mech }, ['O2'], '$.status', 'COMMITTED'),
        step(`prove-mechanic-${x.w.operationId}`, 'analysis-read-selected-definition', BASIS.proveDefinition, { namespace_id: 'sidefx:platform-capabilities', declared_id: x.w.mechanicId }, ['O2'], '$.rows[0].definition_digest', x.mechDigest)]) },
    ...wired.map((x, i) => ({ obligation: { obligationId: `O${3 + i}`, statement: `PROVIDER ${x.w.providerId} is declared at ${x.digest} (profile ${x.profileDigest}) on DEPENDENCY ${depDigest} and labelled.`, evidence: 'COMMITTED; definition digest; label COMMITTED' },
      steps: [step(`declare-provider-${x.w.providerId}`, 'model-declare-provider-identity', BASIS.provider, { provider_id: x.w.providerId, catalog_json: x.catalog }, [`O${3 + i}`], '$.status', 'COMMITTED'),
        step(`prove-provider-${x.w.providerId}`, 'analysis-read-selected-definition', BASIS.proveDefinition, { namespace_id: 'sidefx:providers', declared_id: x.w.providerId }, [`O${3 + i}`], '$.rows[0].definition_digest', x.digest),
        step(`label-provider-${x.w.providerId}`, 'model-set-definition-label', BASIS.label, { namespace_id: 'sidefx:providers', declared_id: x.w.providerId, version_label: x.w.label, object_kind: 'PROVIDER' }, [`O${3 + i}`], '$.status', 'COMMITTED')] })),
    { obligation: { obligationId: 'O5', statement: 'The runner run-declared-graph-execute carries both new entries at their PROVIDER digests and both overlays at their profile digests.', evidence: 'COMMITTED x2; bound 4' },
      steps: [...wired.map((x) => step(`bind-${x.w.providerId}`, 'model-declare-port-provider-binding', BASIS.binding, { namespace_id: wiring.runner.namespace_id, port_id: wiring.runner.port_id, provider_entry_json: x.entry, overlay_binding_json: x.overlay }, ['O5'], '$.status', 'COMMITTED')),
        step('prove-bindings-vault-google', 'sql-database-reader', BASIS.bindingRead, runner, ['O5'], '$.value.bound', 4)] },
    { obligation: { obligationId: 'O6', statement: 'The generic pair is untouched: PROVIDERs opentofu-cli-plan and opentofu-cli-apply keep their definitions, and their runner entries and overlays keep their digests.', evidence: 'definition digests b838e1d0 and 7131c481; genericBound 4' },
      steps: [...Object.entries(wiring.untouched.providers).map(([id, g]) => step(`prove-untouched-${id}`, 'analysis-read-selected-definition', BASIS.proveDefinition, { namespace_id: 'sidefx:providers', declared_id: id }, ['O6'], '$.rows[0].definition_digest', g.definitionDigest)),
        step('prove-untouched-generic-bindings', 'sql-database-reader', BASIS.bindingRead, runner, ['O6'], '$.value.genericBound', 4)] },
  ];
  const { parts, direct } = pack(groups, limit);
  direct.forEach((s, i) => {
    const g = groups.find((x) => x.obligation.obligationId === s.obligationIds[0]);
    if (g) g.obligation.evidence += `; ${s.stepId} run directly by the owner (D${i + 1}), proven here`;
  });
  const manifest = { generatedAt: new Date().toISOString(), tag, limit, dependency: { before: current.definitionDigest, after: depDigest, changes, semanticsChars: canon(semantics).length },
    declarations: wired.map((x) => ({ operationId: x.w.operationId, mechanicId: x.w.mechanicId, mechanicDigest: x.mechDigest, providerId: x.w.providerId, providerDigest: x.digest, profileDigest: x.profileDigest, programSteps: x.op.programs.csharp.length })),
    order: [] };
  const say = (file, capability, expect, note) => manifest.order.push({ file, capability, expect, ...(note ? { note } : {}) });
  say('B0 read-dependency.request.json (already run)', 'sql-database-reader', `value.definitionDigest = ${current.definitionDigest}`);
  putInput('B1-runner-before.json', 'sql-database-reader', runner);
  say('B1-runner-before.json', 'sql-database-reader', '$.value.bound = 0 and $.value.genericBound = 4 (before the build)');
  direct.forEach((s, i) => {
    const file = `D${i + 1}-direct-${s.stepId}.json`;
    putInput(file, s.capabilityId, s.input);
    say(file, s.capabilityId, `${s.expect.path} = ${s.expect.equals}`, `over the ${limit}-character flight limit: run directly as the owner before F1a; its prove step stays in the flight`);
  });
  const flights = [];
  parts.forEach((gs, i) => {
    const code = `F1${String.fromCharCode(97 + i)}`;
    const f = flightFiles(code, {
      agentId: `gcp-opentofu-build-${tag}-${code.toLowerCase()}`, promiseId: `gcp-opentofu-build-${tag}-${code.toLowerCase()}`,
      objective: `GCP OpenTofu path, build ${code}: ${gs.map((g) => g.obligation.obligationId).join(', ')} of the DEPENDENCY opentofu-cli revision with plan-vault-google and apply-vault-google, their mechanics, PROVIDERs and runner bindings.`,
      statement: `GCP OpenTofu path, build part ${code}: ${gs.map((g) => g.obligation.statement).join(' ')}`,
      obligations: gs.map((g) => g.obligation), steps: gs.flatMap((g) => g.steps),
      // Settled 2026-11-12: F1a's plan with the DEPENDENCY inside (84,775 bytes) was recorded and stored whole (run
      // 1668d1e8, digest = SHA-256(objective + NUL + stepsJson)). An execution flight declares no unknowns.
      unknowns: [] });
    flights.push(f);
    for (const x of f.files) say(x.file, x.capability, x.expect);
  });

  // C: compile checks after F1 (DSL_PROVIDER_UNKNOWN needs the mechanics declared).
  caps.forEach((c) => { const file = `C-compile-${c.capabilityId}.json`; putInput(file, 'compile-capability-dsl', { source: c.source }); say(file, 'compile-capability-dsl', 'COMPILED with no diagnostics (read only; after F1)'); });

  // F2: the capabilities.
  const capSteps = caps.flatMap((c, i) => {
    const o = `O${i + 1}`;
    return [step(`declare-${c.capabilityId}`, 'apply-declared-change', BASIS.declare, { contractId: 'declared-change.v1', changeKind: 'capability-from-dsl', payload: { contractId: 'capability-from-dsl-change.v1', source: c.source, isMcpTooling: c.isMcpTooling, ...verify('capability-from-dsl') } }, [o], '$.disposition', 'COMMITTED'),
      step(`variants-${c.capabilityId}`, 'model-reconcile-scenario-variants', BASIS.variants, { capability_id: c.capabilityId, scenario: c.capabilityId, variants: JSON.stringify(c.variants) }, [o], '$.status', 'COMMITTED'),
      step(`prove-${c.capabilityId}-declared`, 'read-declared-capability-document', BASIS.document, { capabilityId: c.capabilityId }, [o], '$.document.scenarios[0].operations[2].portId', c.operationPorts[2]),
      step(`prove-${c.capabilityId}-conformant`, 'read-topology-conformance', BASIS.conformance, { capabilityId: c.capabilityId }, [o], '$.capabilities[0].conformanceStatus', 'CONFORMANT')];
  });
  const untouchedCaps = wiring.untouched.capabilities.map((id) => step(`prove-untouched-${id}-conformant`, 'read-topology-conformance', BASIS.conformance, { capabilityId: id }, ['O3'], '$.capabilities[0].conformanceStatus', 'CONFORMANT'));
  const f2 = flightFiles('F2', {
    agentId: `gcp-opentofu-capabilities-${tag}`, promiseId: `gcp-opentofu-capabilities-${tag}`,
    objective: 'GCP OpenTofu path, build F2: declare plan-gcp-infrastructure and apply-gcp-infrastructure-plan from DSL over acquire, the vault read and the vault-google operations.',
    statement: 'GCP OpenTofu path, build part F2: plan-gcp-infrastructure and apply-gcp-infrastructure-plan are declared from DSL with their variants, read back and CONFORMANT, reusing infrastructure-plan.v1 and infrastructure-apply.v1 unchanged; plan-infrastructure and apply-infrastructure-plan stay CONFORMANT.',
    obligations: [...caps.map((c, i) => ({ obligationId: `O${i + 1}`, statement: `${c.capabilityId} is declared from ${c.dsl}, its variants reconciled, its document read back and CONFORMANT.`, evidence: 'COMMITTED x2; portId; CONFORMANT' })),
      { obligationId: 'O3', statement: 'plan-infrastructure and apply-infrastructure-plan remain CONFORMANT.', evidence: 'CONFORMANT x2' }],
    steps: [...capSteps, ...untouchedCaps],
    // The declaration does not depend on it. The configuration guard (the request contract's not-pattern) is a second
    // layer: configurations are authored, and the outcome never carries one. The estate's admission does not enforce it
    // (qualification Q3, 2026-11-12), so this repository refuses such a configuration before anything is written or sent.
    unknowns: [] });
  flights.push(f2);
  for (const x of f2.files) say(x.file, x.capability, x.expect);

  // Q: non-disclosure and refusal qualification (qualify-non-disclosure.mjs), then F3: the first call.
  say('qualify-non-disclosure.mjs', 'store-credential, plan-gcp-infrastructure, apply-gcp-infrastructure-plan', 'Q1 CREDENTIAL_STORED; Q2 PLAN_FAILED and the sentinel in no outcome or retained evidence; Q3 refused before it is sent (this repository checks the not-pattern admission does not enforce); Q4 refused before apply');
  const fc = wiring.firstCall;
  const configuration = read(path.join(HERE, fc.configuration)).replace(/\r\n/g, '\n');
  // The plan request, held to the estate's own contract before it is written anywhere: a configuration with a line that
  // sets credentials or access_token is refused here, because the estate's admission does not refuse it.
  const firstCall = holds('sfx-estate/gcp-infrastructure-plan-request', { workspace: fc.workspace, configuration, credentialReference: fc.credentialReference }, `the first call's plan request (${fc.configuration})`);
  putInput('first-call.request.json', 'plan-gcp-infrastructure', firstCall);
  const f3 = flightFiles('F3', {
    agentId: `gcp-opentofu-first-call-${tag}`, promiseId: `gcp-opentofu-first-call-${tag}`,
    objective: `GCP OpenTofu path, first call: plan environment profile revision 1a in workspace ${fc.workspace} through plan-gcp-infrastructure with the vault reference ${fc.credentialReference}. Nothing is applied.`,
    statement: `GCP OpenTofu path, first call: plan-gcp-infrastructure plans ${fc.configuration} for workspace ${fc.workspace} with the key under ${fc.credentialReference}: PLANNED with a saved-plan digest. Nothing is applied.`,
    obligations: [{ obligationId: 'O1', statement: 'plan-gcp-infrastructure returns infrastructure-plan.v1 PLANNED for environment profile revision 1a.', evidence: 'PLANNED; planDigest' }],
    steps: [step('first-call-plan-gcp-infrastructure', 'plan-gcp-infrastructure', BASIS.firstCall, firstCall, ['O1'], '$.status', 'PLANNED')],
    // Settled by qualification Q2 (run a87ee041, 2026-11-12): in the emptied environment tofu init installed
    // hashicorp/google v6.50.0 from registry.opentofu.org (signed), and the vault value reached the provider as
    // GOOGLE_CREDENTIALS (it failed to parse the non-secret marker as a key, without echoing it). The gcs backend
    // reads the same variable; that, and the plan itself, are what this first call verifies.
    unknowns: [] });
  flights.push(f3);
  for (const x of f3.files) say(x.file, x.capability, x.expect);
  say('first-call.request.json', 'plan-gcp-infrastructure', 'PLANNED: the review plan, run directly when the F3 outcome cannot be read whole; its planDigest is the one to approve');
  manifest.flights = flights.map(({ files, ...f }) => f);
  pending.set('manifest.json', `${JSON.stringify(holds('build-manifest', manifest, 'manifest.json'), null, 2)}\n`);
  flush(out);
  console.log(`DEPENDENCY ${current.definitionDigest} -> ${depDigest} (${changes.join('; ')})`);
  for (const d of manifest.declarations) console.log(`  ${d.operationId}: mechanic ${d.mechanicDigest.slice(0, 12)} provider ${d.providerDigest.slice(0, 12)} profile ${d.profileDigest.slice(0, 12)} (${d.programSteps} steps)`);
  for (const f of manifest.flights) console.log(`  ${f.code}: ${f.steps.length} steps, stepsJson ${f.stepsJsonChars} characters`);
  if (direct.length) console.log(`  direct (over ${limit}): ${direct.map((s) => s.stepId).join(', ')}`);
  console.log(`wrote ${out}`);
}

function findOutcome(v) {
  if (v && typeof v === 'object') {
    if (v.contractId === 'infrastructure-plan.v1') return v;
    for (const x of Object.values(v)) { const r = findOutcome(typeof x === 'string' && x.startsWith('{') ? (() => { try { return JSON.parse(x); } catch { return null; } })() : x); if (r) return r; }
  }
  return null;
}

function applyFlight(planFile, out, opts) {
  const outcome = findOutcome(JSON.parse(fs.readFileSync(planFile, 'utf8').replace(/^﻿/, '')));
  if (!outcome) fail('no infrastructure-plan.v1 outcome in that file');
  holds('sfx-estate/infrastructure-plan', outcome, `the plan outcome in ${planFile}`);
  if (outcome.status !== 'PLANNED') fail(`the plan is ${outcome.status}; only a PLANNED saved plan is applied`);
  if (!/^[A-Za-z0-9+/]{43}=$/.test(outcome.planDigest ?? '')) fail('the outcome has no base64 SHA-256 planDigest');
  const changes = (outcome.plan?.resource_changes ?? []).map((r) => `${r.change?.actions?.join('+') ?? '?'} ${r.address}`);
  const counts = changes.reduce((m, c) => { const a = c.split(' ')[0]; m[a] = (m[a] ?? 0) + 1; return m; }, {});
  console.log(`saved plan ${outcome.planDigest} of workspace ${outcome.workspace}${opts.run ? ` (plan run ${opts.run})` : ''}`);
  for (const c of changes) console.log(`  ${c}`);
  console.log(`  ${JSON.stringify(counts)}`);
  const short = sha(outcome.planDigest).slice(0, 12), tag = opts.tag ?? 'r1';
  const request = holds('sfx-estate/gcp-infrastructure-apply-request', { workspace: outcome.workspace, planDigest: outcome.planDigest, credentialReference: opts.reference ?? readEnvironment('no apply flight is written').credentialReference }, 'the apply request');
  const f4 = flightFiles('F4', {
    agentId: `gcp-opentofu-apply-${tag}-${short}`, promiseId: `gcp-opentofu-apply-${tag}-${short}`,
    objective: `GCP OpenTofu path: apply exactly saved plan ${outcome.planDigest} of workspace ${outcome.workspace}${opts.run ? ` (plan run ${opts.run})` : ''}: ${JSON.stringify(counts)}.`,
    statement: `Apply exactly the saved plan ${outcome.planDigest} of workspace ${outcome.workspace}${opts.run ? `, planned by run ${opts.run}` : ''}, with the key under ${request.credentialReference}; any other saved plan is refused before anything is applied.`,
    obligations: [{ obligationId: 'O1', statement: `apply-gcp-infrastructure-plan returns infrastructure-apply.v1 APPLIED for saved plan ${outcome.planDigest}.`, evidence: 'APPLIED; planDigest' }],
    steps: [step('apply-approved-saved-plan', 'apply-gcp-infrastructure-plan', BASIS.apply, request, ['O1'], '$.status', 'APPLIED')] });
  const applyManifest = holds('apply-manifest', { planDigest: outcome.planDigest, workspace: outcome.workspace, planRun: opts.run ?? null, changes, flight: (({ files, ...f }) => f)(f4), files: f4.files }, 'F4-manifest.json');
  pending.set('F4-manifest.json', `${JSON.stringify(applyManifest, null, 2)}\n`);
  flush(out);
  console.log(`wrote ${out}: F4 binds saved plan ${outcome.planDigest}; the owner's statement should name it`);
}

const [cmd, ...rest] = process.argv.slice(2);
const valued = new Set(['--limit', '--tag', '--run', '--reference']), flags = {}, positional = [];
for (let i = 0; i < rest.length; i++) {
  if (valued.has(rest[i])) flags[rest[i].slice(2)] = rest[++i];
  else if (rest[i].startsWith('--')) flags[rest[i].slice(2)] = true;
  else positional.push(rest[i]);
}
if (cmd === 'check') check();
else if (cmd === 'sources') sources();
else if (cmd === 'build' && positional.length === 2) build(positional[0], positional[1], { limit: flags.limit, tag: flags.tag, keepVocabulary: flags['keep-vocabulary'] === true });
else if (cmd === 'apply' && positional.length === 2) applyFlight(positional[0], positional[1], { run: flags.run, tag: flags.tag, reference: flags.reference });
else fail('usage: node build.mjs check | sources | build <dependency-read.out.json> <out dir> [--limit n] [--tag t] [--keep-vocabulary] | apply <plan-outcome.json> <out dir> [--run id] [--tag t] [--reference name]');
