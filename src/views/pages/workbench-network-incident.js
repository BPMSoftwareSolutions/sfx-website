// @ts-check
/**
 * The OV3 network's incident operations page workbench-network-incident (docs/incident-operations-plan.md 7.2, 7.8):
 * an incident's page and its sections (screens 5 to 13, 17). The frame is the foundation's (../workbench/operations-frame.js);
 * the body and the crumbs (OV3 network, Incidents, the incident's title as answered: 6.7) are the incident track's
 * (../workbench/incidents.js incidentBody, incidentTop).
 * ctx.data: contracts/workbench/operations-view.schema.json#/$defs/incident.
 */
import { operationsPage } from '../workbench/operations-frame.js';
import { incidentBody, incidentTop } from '../workbench/incidents.js';

/** @param {import('../layout.js').PageContext} ctx */
export default function render(ctx) {
  const d = /** @type {any} */ (ctx.data);
  return operationsPage(ctx, { page: 'network-incident', ownHeading: true, body: incidentBody(d), top: incidentTop(d), ...(d.incident.title ? { title: d.incident.title } : {}) });
}
