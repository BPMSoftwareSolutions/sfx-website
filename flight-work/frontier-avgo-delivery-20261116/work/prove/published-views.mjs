// Read-only use of the existing production content-store boundary. No publication.
import { createBlobContentStore, blobBearerAuth } from '../../../../src/store/content/blob.js';
import { azureCliTokenSource, cachedTokenProvider } from '../../../../src/store/azure-auth.js';
import { createOutcomeViews } from '../../../../src/server/workbench/views.js';
import { workbenchPolicy } from '../../../../src/policy/workbench.js';
import { canonicalJson } from '../../../../src/lib/composition.js';
import { requireProof, sha256 } from './read-proof.mjs';

export async function readPublishedViews(config, expected) {
  requireProof(config?.blobEndpoint && config.contentContainer && expected?.length === 2,
    'PUBLISHED_VIEW_PREREQUISITES_REQUIRED');
  const logger = { debug() {}, info() {}, warn() {}, error() {} };
  const backing = createBlobContentStore({ endpoint: config.blobEndpoint, container: config.contentContainer,
    auth: blobBearerAuth(cachedTokenProvider(azureCliTokenSource())), logger });
  const rows = [], captures = new Map();
  const store = { async get(collection, id) {
    requireProof(['views', 'view-revisions'].includes(collection), 'VIEW_READ_OUTSIDE_DECLARED_COLLECTION');
    const row = await backing.get(collection, id);
    if (row) captures.set(`${collection}/${id}`, { collection, id, etag: row.etag, doc: row.doc,
      canonicalDocumentDigest: sha256(canonicalJson(row.doc)) });
    return row;
  } };
  const lifecycle = createOutcomeViews({ store, policy: workbenchPolicy.outcomes, now: Date.now, logger });
  for (const pin of expected) {
    requireProof(['executive-financial-report.v1', 'objective-pursuit.v1'].includes(pin.contractId)
      && Number.isInteger(pin.revision) && /^sha256:[a-f0-9]{64}$/.test(pin.canonicalViewDigest), 'PUBLISHED_VIEW_PIN_INVALID');
    const head = await lifecycle.current(pin.contractId);
    const view = await lifecycle.published(pin.contractId);
    requireProof(head && view?.state === 'published' && view.revision === pin.revision
      && sha256(canonicalJson(view)) === pin.canonicalViewDigest
      && (!pin.headEtag || head.etag === pin.headEtag), 'PUBLISHED_VIEW_CHANGED_OR_UNAVAILABLE');
    rows.push({ contractId: pin.contractId, revision: view.revision,
      canonicalViewDigest: sha256(canonicalJson(view)), headEtag: head.etag, view });
  }
  requireProof(new Set(rows.map(row => row.contractId)).size === 2, 'PUBLISHED_VIEW_COVERAGE_INCOMPLETE');
  return { store: { blobEndpoint: config.blobEndpoint, contentContainer: config.contentContainer }, rows,
    captures: [...captures.values()] };
}
