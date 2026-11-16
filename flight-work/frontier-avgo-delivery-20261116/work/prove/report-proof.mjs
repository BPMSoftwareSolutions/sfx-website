// Observe this report's actual artifact and the deterministic evidence ledger.
// Ledger labels and delivery paths are pinned from the report/provider sources.
import { requireProof, sha256 } from './read-proof.mjs';

const at = (value, path) => path.split('.').reduce((found, key) => found?.[key], value);
export async function verifyReport(output, { ticker, modules, principalId, artifactBytes, ledgerPolicy }) {
  const report = output?.report;
  requireProof(output?.contractId === 'executive-financial-report.v1' && output.status === 'GENERATED'
    && output.ticker === ticker && output.trial === false, 'REPORT_GENERATION_NOT_ESTABLISHED');
  requireProof(output.retentionDisposition === 'COMMITTED' && output.deliveryDisposition === 'DELIVERED'
    && output.delivery?.contractId === 'artifact-delivery-receipt.v1' && output.delivery.disposition === 'DELIVERED',
    'REPORT_RETENTION_OR_DELIVERY_NOT_ESTABLISHED');
  requireProof(report && /^sha256:[a-f0-9]{64}$/.test(report.contentDigest) && Number.isSafeInteger(report.byteLength)
    && report.byteLength > 0 && typeof report.artifactId === 'string' && report.artifactId.length > 0
    && report.ownerPrincipalId === principalId && report.mediaType === 'text/markdown', 'REPORT_ARTIFACT_IDENTITY_MISMATCH');
  requireProof(at(output.delivery, ledgerPolicy.deliveryContentDigestPath) === report.contentDigest
    && at(output.delivery, ledgerPolicy.deliveryReadbackDigestPath) === report.contentDigest
    && output.delivery.byteLength === report.byteLength,
    'REPORT_DELIVERY_DIGEST_MISMATCH');
  const bytes = await artifactBytes({ digest: report.contentDigest, byteLength: report.byteLength });
  const markdown = bytes.toString('utf8');
  requireProof(sha256(bytes) === report.contentDigest, 'REPORT_ARTIFACT_DIGEST_MISMATCH');
  requireProof(typeof output.delivery.content === 'string' && sha256(Buffer.from(output.delivery.content, 'utf8')) === report.contentDigest,
    'INLINE_REPORT_BODY_DIGEST_MISMATCH');
  const sources = new Map(ledgerPolicy.modules.map(row => [row.source, row.module]));
  const ledger = [];
  for (const line of markdown.split(/\r?\n/)) {
    if (!line.startsWith('|') || !line.endsWith('|')) continue;
    const cells = line.slice(1, -1).split('|').map(cell => cell.trim());
    if (!sources.has(cells[0])) continue;
    requireProof(cells.length === 5 && cells[1] === 'FETCHED' && /^2[0-9]{2}$/.test(cells[2]), 'REPORT_FINANCE_LEDGER_NOT_FETCHED');
    requireProof(cells[3] === `${ledgerPolicy.bindingId}, endpoint \`${ledgerPolicy.endpointAuthorityDigest}\``
      && /^`sha256:[a-f0-9]{64}`$/.test(cells[4]), 'REPORT_FINANCE_LEDGER_PROVENANCE_MISMATCH');
    ledger.push({ source: cells[0], module: sources.get(cells[0]), ticker, status: cells[1], httpStatus: Number(cells[2]),
      bindingId: ledgerPolicy.bindingId, endpointAuthorityDigest: ledgerPolicy.endpointAuthorityDigest,
      responseBodyHash: cells[4].slice(1, -1) });
  }
  requireProof(ledger.length === modules.length && modules.every(module => ledger.filter(row => row.module === module).length === 1),
    'REPORT_FINANCE_LEDGER_COVERAGE_MISMATCH');
  requireProof(ledger.every((row, index) => row.module === ledgerPolicy.modules[index].module), 'REPORT_FINANCE_LEDGER_ORDER_MISMATCH');
  return { ticker, status: output.status, artifactId: report.artifactId, contentDigest: report.contentDigest,
    byteLength: report.byteLength, name: report.name, retentionDisposition: output.retentionDisposition,
    deliveryDisposition: output.deliveryDisposition, readbackDigest: at(output.delivery, ledgerPolicy.deliveryReadbackDigestPath),
    independentBytesVerified: true, financeLedger: ledger };
}
