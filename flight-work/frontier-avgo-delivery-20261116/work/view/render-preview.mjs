import fs from 'node:fs/promises';
import crypto from 'node:crypto';
import {validate as validView} from '../../../../src/generated/validators/workbench-outcome-view.js';
import {validate as validModel} from '../../../../src/generated/validators/workbench-outcome-model.js';
import {classifyKept} from '../../../../src/lib/outcome.js';
import {inspectOutcomeView,resolveOutcome} from '../../../../src/lib/outcome-view.js';
import {outcomeCard} from '../../../../src/views/workbench/outcome/index.js';
import {html,raw} from '../../../../src/lib/html.js';
import {workbenchPolicy} from '../../../../src/policy/workbench.js';

const digest = text => `sha256:${crypto.createHash('sha256').update(text).digest('hex')}`;
const root = new URL('../../../../',import.meta.url);

// Local rendering only. Caller supplies the actual retained report and its evidence locator.
// No API calls, publications, store writes, or fabricated run state occur here.
export async function renderReportPreview({report,rootOutcome,evidence,principalId}) {
  if(!report || report.contractId!=='executive-financial-report.v1') throw Error('The actual report outcome is required');
  if(!evidence?.runId || evidence.turn===undefined || !evidence.digest || !rootOutcome?.objectiveFulfillment || !rootOutcome?.pursuitDisposition) throw Error('Actual root status and retained report evidence locator are required');
  const body = report.delivery?.content;
  if(typeof body!=='string') throw Error('This retained report has no inline Markdown body');
  const bodyBytes=Buffer.byteLength(body,'utf8');
  const bodyDigest=digest(body);
  if(bodyDigest!==report.report?.contentDigest || bodyBytes!==report.report?.byteLength) throw Error('Report body does not match retained artifact digest and byte length');
  if(report.delivery?.readbackDigest && bodyDigest!==report.delivery.readbackDigest) throw Error('Report body does not match delivery readback digest');

  const views=new Map();
  for(const id of ['executive-financial-report.v1','objective-pursuit.v1']) {
    const view=JSON.parse(await fs.readFile(new URL(`./${id}.json`,import.meta.url),'utf8'));
    if(!validView(view)) throw Error(JSON.stringify(validView.errors));
    views.set(id,view);
  }
  const context={bounds:{...workbenchPolicy.outcomes,replyMaxChars:workbenchPolicy.retained.replyMaxChars},principalId,views:id=>views.get(id)};
  const reportView=views.get(report.contractId);
  const checks=inspectOutcomeView(reportView,[report],context);
  if(checks.blocking.length || checks.unaccounted.length) throw Error(JSON.stringify({blocking:checks.blocking,unaccounted:checks.unaccounted}));
  const model=resolveOutcome(classifyKept(JSON.stringify(report),context.bounds),context);
  if(model.kind!=='view' || !validModel(model)) throw Error('The retained report did not resolve through the candidate view');
  if(!model.blocks.some(block=>block.primitive==='markdown'&&block.value.text===body)) throw Error('The candidate did not display the actual inline report body');
  const rootChecks=inspectOutcomeView(views.get('objective-pursuit.v1'),[rootOutcome],context);
  if(rootChecks.blocking.length || rootChecks.unaccounted.length) throw Error(JSON.stringify({blocking:rootChecks.blocking,unaccounted:rootChecks.unaccounted}));
  const rootModel=resolveOutcome(classifyKept(JSON.stringify(rootOutcome),context.bounds),context);
  if(rootModel.kind!=='view' || !validModel(rootModel)) throw Error('The retained root did not resolve through the candidate view');
  const styles=(await Promise.all(['public/css/site.css','public/css/workbench.css'].map(path=>fs.readFile(new URL(path,root),'utf8')))).join('\n');
  const page=html`<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${report.ticker} report outcome preview</title><style>${raw(styles)}</style><style>body.wb-body{height:auto;min-height:100vh;overflow:auto}.preview{max-width:1000px}.preview h1{font-size:26px}.preview-source{overflow-wrap:anywhere}.preview>details>summary{cursor:pointer;padding:16px 0;color:var(--muted)}</style></head><body class="wb-body"><main class="wb-thread preview"><header><p class="wb-out-label">Local outcome-view preview · unpublished</p><h1>${report.companyName ?? report.ticker}</h1><p class="preview-source">Actual retained report from run ${evidence.runId}, turn ${evidence.turn}. Root objective: ${rootOutcome.objectiveFulfillment} · ${rootOutcome.pursuitDisposition}.</p><p class="wb-muted">The report below is an earlier retained result. It is not the root run's final selected child.</p></header>${outcomeCard(model,{id:'report-preview',preview:true})}<details><summary>Current root outcome through its proposed view</summary>${outcomeCard(rootModel,{id:'root-preview',preview:true})}</details></main></body></html>`;
  return {html:String(page),htmlDigest:digest(String(page)),bodyDigest,bodyBytes,evidence,reportChecks:checks,rootChecks,rootModelKind:rootModel.kind,reportView:reportView.name,reportTrial:report.trial===true};
}
