// @ts-check
/**
 * Feature registry: the bespoke visuals a content page can place with
 * { "type": "feature", "name": "<name>", ...props }. Features own markup; every word they show
 * comes from props (content). Each feature's props are a contract:
 * contracts/content/features/<name>.schema.json. The names below become the generated enum
 * contracts/generated/feature-names.json, so content can only reference registered features.
 */
import { thanks } from './thanks.js';
import { changelogList } from './changelog-list.js';
import { getStartedForm, contactForm } from './lead-forms.js';
import { integrationCatalog, codeFigure } from './integrations.js';
import { noteChecklist, rolesList, usecases, compare, agreementsSplit, banner, methodPipeline, principles, receiptSplit } from './company.js';
import { legalDocument } from './legal.js';
import {
  threadMock,
  asksMock,
  triageMock,
  watcherMock,
  contractMock,
  roadmapMock,
  intentMock,
  capabilityMock,
  activityMock,
  scopeMock,
  agentReceiptMock,
  changeMock,
  flowMock,
  digestMock,
} from './mocks.js';
import { stageNav } from './stage-nav.js';
import { flowPipeline, stageCards } from './product.js';
import { dashboardMock, bottleneckMock } from './insights.js';
import { homeHero, stagesStrip, agentsOrbit, evidenceSplit, stats } from './home.js';
import { lensHeader, lensLoop, lensDiscipline, lensFacets, lensRecord, lensGlossary, lensWorksheet, lensFooter } from './lens.js';

/** @typedef {(props: any, env: import('../blocks/index.js').Env) => unknown} Feature */

/** @type {Record<string, Feature>} */
export const features = {
  thanks,
  'changelog-list': changelogList,
  'get-started-form': getStartedForm,
  'contact-form': contactForm,
  'integration-catalog': integrationCatalog,
  'code-figure': codeFigure,
  'note-checklist': noteChecklist,
  'roles-list': rolesList,
  usecases,
  compare,
  'agreements-split': agreementsSplit,
  banner,
  'method-pipeline': methodPipeline,
  principles,
  'receipt-split': receiptSplit,
  'legal-document': legalDocument,
  'thread-mock': threadMock,
  'asks-mock': asksMock,
  'stage-nav': stageNav,
  'flow-pipeline': flowPipeline,
  'stage-cards': stageCards,
  'triage-mock': triageMock,
  'watcher-mock': watcherMock,
  'contract-mock': contractMock,
  'roadmap-mock': roadmapMock,
  'intent-mock': intentMock,
  'capability-mock': capabilityMock,
  'activity-mock': activityMock,
  'scope-mock': scopeMock,
  'agent-receipt-mock': agentReceiptMock,
  'change-mock': changeMock,
  'flow-mock': flowMock,
  'digest-mock': digestMock,
  'dashboard-mock': dashboardMock,
  'bottleneck-mock': bottleneckMock,
  'home-hero': homeHero,
  'stages-strip': stagesStrip,
  'agents-orbit': agentsOrbit,
  'evidence-split': evidenceSplit,
  stats,
  'lens-header': lensHeader,
  'lens-loop': lensLoop,
  'lens-discipline': lensDiscipline,
  'lens-facets': lensFacets,
  'lens-record': lensRecord,
  'lens-glossary': lensGlossary,
  'lens-worksheet': lensWorksheet,
  'lens-footer': lensFooter,
};

export const featureNames = Object.keys(features);
