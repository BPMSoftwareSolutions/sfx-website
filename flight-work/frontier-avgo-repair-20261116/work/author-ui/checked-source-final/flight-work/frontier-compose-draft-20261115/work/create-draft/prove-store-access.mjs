// Flight frontier-compose-draft-20261115, step prove-store-access: the executor's access to the live consumer content
// store, proven by listing the principal's compositions through src/store/content (Azure CLI authentication).
//   node prove-store-access.mjs '{"blobEndpoint":"…","container":"…","principalKey":"…"}'   (the foundation's Frontier invocation)
// Prints one JSON document: {listing: 'ok', compositions: <count>}; a refused listing exits non-zero with its error.
import { createContentStore } from '../../../../src/store/content/index.js';

const input = JSON.parse(process.argv[2]);
const store = createContentStore({ storage: { blobEndpoint: input.blobEndpoint, contentContainer: input.container }, identity: {} });
const rows = await store.list('compositions', { prefix: `${input.principalKey}.` });
console.log(JSON.stringify({ listing: 'ok', compositions: rows.length }));
