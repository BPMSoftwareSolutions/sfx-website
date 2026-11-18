import { sourceLine, sourceTerms } from './source-editor.mjs';

// The Learning Studio's screens, drawn with the Workbench's own page language (src/views/pages): a kicker, the title and
// a lede in .wb-page-head; .wb-section-h sections; .wb-proj-card links; the OV3 network's section tabs (a nav of
// .wbm-tab links, src/views/workbench/network-tabs.js) for the lesson's activities; .wb-badge-soon for what is not
// written yet; .wb-field-hint for hints. Everything works without a script: tabs and cards are links, exercises and the
// capstone checklist are GET forms, source terms open through the URL fragment, and the comparison draws both paths
// whole. learning-studio.js only stands in for the server in this static preview. Icons are glyphs no rail destination
// or network tab uses, so a glyph keeps meaning one place.
export const screens = [
  { id: 'catalog', file: 'workbench.html', title: 'Learning catalog', icon: 'catalog', description: 'Choose a learning path or open a practice activity.' },
  { id: 'path', file: 'path.html', title: 'Principal engineering', icon: 'stages', description: 'Five stages, seven competencies and the required demonstrations.' },
  { id: 'course', file: 'course.html', title: 'Spring Bootcamp', icon: 'learning', description: 'Nine modules with source and evidence references for all 36 lessons.' },
  { id: 'lesson', file: 'lesson.html', title: 'The approval boundary', tab: 'explore', icon: 'inspect', description: 'Read the pull request and trace the guarded update against the pinned source.' },
  { id: 'predict', file: 'predict.html', title: 'Predict · The approval boundary', tab: 'predict', icon: 'hypothesis', description: 'Predict what a private annotated helper changes, then check it.' },
  { id: 'compare', file: 'compare.html', title: 'Compare · The approval boundary', tab: 'compare', icon: 'comparison', description: 'Both paths through approve, step by step; the step where they diverge is marked.' },
  { id: 'explain', file: 'explain.html', title: 'Explain · The approval boundary', tab: 'explain', icon: 'explanation', description: 'Explain the commit and the uncertain remote outcome from memory.' },
  { id: 'assessment', file: 'assessment.html', title: 'Check · The approval boundary', tab: 'check', icon: 'question', description: 'Defend a review conclusion and name the proof a reviewer needs.' },
  { id: 'incident', file: 'incident.html', title: 'Incident clinic', icon: 'advisory', description: 'Use historical cases to reason about impact, rollout and recovery.' },
  { id: 'modernize', file: 'modernize.html', title: 'Modernization lab', icon: 'release', description: 'Compare four options for one reversible change.' },
  { id: 'review', file: 'review.html', title: 'Capstone review', icon: 'checklist', description: 'Mark which of the eight review dimensions a proposal covers.' },
];

/** The lesson's activities, in order: one tab each, drawn as the OV3 network draws its section tabs. */
export const lessonTabs = [
  { id: 'explore', screen: 'lesson', label: 'Explore', icon: 'inspect' },
  { id: 'predict', screen: 'predict', label: 'Predict', icon: 'hypothesis' },
  { id: 'compare', screen: 'compare', label: 'Compare', icon: 'comparison' },
  { id: 'explain', screen: 'explain', label: 'Explain', icon: 'explanation' },
  { id: 'check', screen: 'assessment', label: 'Check', icon: 'question' },
];
export const lesson = { title: 'The approval boundary', icon: 'inspect', kicker: 'Spring Bootcamp · Lesson 04.2' };

export const destination = (id) => screens.find((screen) => screen.id === id);
export const isLessonTab = (id) => lessonTabs.some((tab) => tab.screen === id);
/** The project's learning entries in sidebar order. */
export const studioNavigation = ['catalog', 'path', 'course', 'incident', 'modernize', 'review'];
const futureLabels = {
  'gcp-reliability-engineering': 'Google Cloud Reliability Engineering',
  'azure-platform-modernization': 'Azure Platform Modernization',
  'ai-agentic-execution-authority': 'AI and Agentic Execution Authority',
};

export function screenViews({ html, raw, icon, path, course, cases, assignment, sourceLabels, activities, material, reader, lessonCode, revealCode }) {
  const { alternatives, assessment, caseExercises, divergesAt, gates, prediction, sourcePath, sourceSections, steps, symbols } = activities;
  const { investigations, lab, practice, references } = material;
  const lessonCount = course.modules.reduce((sum, module) => sum + module.lessons.length, 0);
  const crosswalk = new Map(path.springCrosswalk.map((record) => [record.lessonId, record]));
  const excerpt = reader.get(sourcePath);
  const terms = sourceTerms(symbols);

  /* ---------------------------------------------------------------- the page language */
  const kicker = (glyph, label) => html`<p class="wb-kicker">${icon(glyph, 'wb-i-xs')}${label}</p>`;
  const head = (glyph, label, title, lede, actions) => html`<div class="wb-page-head"><div>${kicker(glyph, label)}<h1>${title}</h1><p class="wb-lede">${lede}</p></div>${actions && html`<div class="wb-row">${actions}</div>`}</div>`;
  const section = (title, body, note) => html`<section><div class="wb-section-h"><h2>${title}</h2>${note && html`<span class="wb-muted">${note}</span>`}</div>${body}</section>`;
  const link = (id, text, primary = false) => html`<a class="wb-btn ${primary ? 'wb-btn-primary' : 'wb-btn-ghost'}" href="${destination(id).file}">${text ?? destination(id).title}${primary && icon('arrow-right', 'wb-i-sm')}</a>`;
  const links = (back, forward) => html`<nav class="wb-row ls-actions" aria-label="Continue learning">${back}${forward}</nav>`;
  // An outside link: its arrow is spaced by the icon's margin, so the underline ends at the last letter.
  const outLink = (href, text) => html`<a class="ls-text-link" href="${href}">${text}${icon('arrow-right', 'wb-i-xs')}</a>`;
  const disclosure = (title, body, { group, open, meta, heading } = {}) => html`<details class="ls-details"${group && html` name="${group}"`}${open && raw(' open')}>
    <summary>${icon('chev-right', 'wb-i-xs')}${heading ? html`<h3 class="ls-summary-h">${title}</h3>` : html`<span>${title}</span>`}${meta && html`<small>${meta}</small>`}</summary><div class="ls-detail-body">${body}</div>
  </details>`;
  const pairs = (items) => html`<dl class="ls-pairs">${items.map(([key, value]) => html`<div><dt>${key}</dt><dd>${value}</dd></div>`)}</dl>`;
  const pill = (label, status = 'quiet') => html`<span class="wb-pill wb-pill-${status}">${label}</span>`;
  const card = (id) => {
    const item = destination(id);
    return html`<a class="wb-proj-card wb-pc-indigo" href="${item.file}"><span class="wb-pc-ico">${icon(item.icon)}</span><div><b>${item.title}</b><span>${item.description}</span></div>${icon('arrow-right', 'wb-i-sm')}</a>`;
  };
  const note = (text, tone = 'quiet', glyph = 'info') => html`<p class="wb-note wb-note-${tone}">${icon(glyph, 'wb-i-sm')}<span>${text}</span></p>`;
  const reasoning = (label, body) => html`<details class="ls-rationale"><summary>${icon('chev-right', 'wb-i-xs')}<span>${label}</span></summary>${body}</details>`;
  const scenario = (paragraphs) => html`<div class="ls-panel ls-stack">${paragraphs.map((paragraph) => html`<p>${paragraph}</p>`)}</div>`;

  /* ---------------------------------------------------------------- exercises: GET forms */
  // In the app the server draws the feedback for the answer in the query (?<exercise>=<choice>). A lesson's tab is part
  // of its route (?tab=), and a GET form replaces the action's query, so a tab's form carries the tab as a field. Every
  // answer's feedback is drawn here, hidden, so this static preview's script can stand in for the server without
  // building markup.
  function exercise(id, { prompt, answers, rationale }, file, tab, evidence) {
    return html`<form class="ls-panel ls-exercise" method="get" action="${file}#${id}" id="${id}" data-exercise="${id}">
      ${tab && html`<input type="hidden" name="tab" value="${tab}">`}
      <fieldset class="ls-fieldset">
        <legend>${prompt}</legend>
        ${answers.map(([choice], index) => html`<label class="ls-option"><input type="radio" name="${id}" value="${index}" required><span>${choice}</span></label>`)}
      </fieldset>
      <div class="wb-row ls-exercise-actions"><button class="wb-btn wb-btn-primary" type="submit">Check answer</button></div>
      <div class="ls-feedback"${!evidence && raw(' role="status"')}>${answers.map(([, feedback], index) => {
        const right = feedback.startsWith('Correct');
        const tone = right ? 'ls-note-ok' : 'wb-note-warn';
        const message = html`${icon(right ? 'check-circle' : 'info', 'wb-i-sm')}<span>${feedback}</span>`;
        if (!evidence) return html`<p class="wb-note ${tone}" data-feedback-for="${index}" hidden>${message}</p>`;
        return html`<div data-feedback-for="${index}" hidden>
          <p role="status" class="wb-note ${tone}">${message}</p>
          ${revealCode(evidence.answers[index], 'this answer')}
        </div>`;
      })}</div>
      ${reasoning('Read the reasoning', html`<p>${rationale}</p>${evidence && revealCode(evidence.rationale, 'the reasoning')}`)}
    </form>`;
  }

  function displaySourceLine(number, line) {
    const tokens = excerpt.lines[number - 1];
    if (!tokens || tokens.map(({ text }) => text).join('') !== line) {
      throw new Error('Lesson source differs from the pinned file at line ' + number);
    }
    return sourceLine(number, tokens, excerpt.language, terms);
  }

  /* ---------------------------------------------------------------- the lesson's frame */
  // The OV3 network's section tabs: a nav of links, the open one current. Each is a Tab stop with or without a script.
  const tabBar = (current) => html`<nav class="wbm-tabs ls-tabs" aria-label="Lesson activities">${lessonTabs.map((tab) => html`<a class="wbm-tab" href="${destination(tab.screen).file}"${tab.id === current && raw(' aria-current="page"')}>${icon(tab.icon, 'wb-i-sm')}<span>${tab.label}</span></a>`)}</nav>`;
  const lessonHead = (current) => html`${head('learning', lesson.kicker, lesson.title, 'Trace how Spring secures the approval and commits a local claim, and how the service preserves uncertainty across a remote effect.')}${tabBar(current)}`;
  const tabLink = (id, text, primary = false) => link(lessonTabs.find((item) => item.id === id).screen, text, primary);

  /* ---------------------------------------------------------------- screens */
  const catalog = () => html`
    ${head('folder', 'Learning Studio', 'Learning catalog', 'Practice engineering judgment using source code and production cases.')}
    <section class="wb-soon-hero ls-feature" aria-labelledby="featured-path">
      <div class="wb-soon-copy">
        <h2 id="featured-path">Principal engineering</h2>
        <p>Practice designing boundaries that protect customers when things fail, so product teams solve each problem once.</p>
        <div class="wb-row">${link('path', 'Explore the path', true)}${link('lesson', 'Open lesson 04.2')}</div>
      </div>
      <ol class="ls-feature-stages" aria-label="Progression stages">
        ${path.stages.map((stage) => html`<li>${stage.label}</li>`)}
      </ol>
    </section>
    ${section('Course', html`<div class="wb-proj-cards">${card('course')}</div>`)}
    ${section('Practice', html`<div class="wb-proj-cards">${['incident', 'modernize', 'review'].map(card)}</div>`)}
    ${section('Planned paths', html`<ul class="ls-list">${path.futureLearningPaths.map((id) => html`<li><span>${futureLabels[id]}</span><span class="wb-badge-soon">Soon</span></li>`)}</ul>`, 'No lessons written yet')}
  `;

  const pathView = () => html`
    ${head('stages', 'Learning path', 'Principal engineering', 'Design dependable boundaries, modernize incrementally and help product teams deliver with less coordination.')}
    ${section('Progression', html`<div class="ls-stack">
      ${path.stages.map((stage, index) => disclosure(stage.label, pairs([
        ['Outcome', stage.outcome], ['Evidence', stage.evidence], ['Review guardrail', stage.guardrail],
      ]), { group: 'progression', open: index === 0, meta: 'Stage ' + (index + 1) }))}
    </div>`)}
    ${section('Competencies', html`<div class="ls-stack">
      ${path.competencies.map((competency) => disclosure(competency.title, html`<p>${competency.question}</p><p class="wb-muted">${competency.antiPattern}</p>`, { group: 'competency', meta: competency.id }))}
    </div>`)}
    ${section('Required demonstrations', html`<div class="ls-stack">
      ${path.demonstrations.map((demo) => disclosure(demo.title, pairs([
        ['Outcome', demo.expectedOutcome], ['Proof required', demo.proofRequired], ['Competencies', demo.competencies.join(', ')],
      ]), { group: 'demonstration', meta: demo.id }))}
    </div>`, 'None recorded yet')}
    ${links(link('catalog', 'Back to the catalog'), link('course', 'Open Spring Bootcamp', true))}
  `;

  const courseView = () => html`
    ${head('learning', 'Course', 'Spring Bootcamp', 'Build, secure and verify enterprise applications by tracing a shared Spring service from request to retained outcome.')}
    <div class="ls-course-intro">
      <section class="ls-panel" aria-label="Course overview">${pairs([
        ['Audience', course.audience], ['Prerequisites', course.prerequisites.join(' · ')], ['Outcome', course.courseOutcome],
      ])}</section>
      <section class="ls-panel ls-context">
        <h2>Code review lab</h2><p>A private transactional helper passes in the default JDBC pool. Decide whether the refactor preserves the approval guarantee.</p>
        ${link('lesson', 'Open lesson 04.2', true)}
      </section>
    </div>
    ${section('Course outline', html`<div class="ls-stack">${course.modules.map((module) => disclosure(module.title, html`
        <p class="ls-module-outcome">${module.outcome}</p>
        ${module.lessons.map((item) => {
          const mapping = crosswalk.get(item.id);
          const [setup, task, evidence] = investigations[item.id];
          return html`<article class="ls-lesson-row" data-investigation="${item.id}">
            <h3><code>${item.id}</code> ${item.title}</h3>
            ${item.id === '04.2' && link('lesson', 'Open the interactive lesson')}
            <p>${setup}</p>
            ${pairs([
              ['Investigate', task], ['Evidence to bring', evidence],
              ['Principal pressure', mapping.principalPressure], ['Competencies', mapping.competencies.join(', ')],
            ])}
            <ul class="ls-sources">${item.sourcePaths.map((source) => html`<li><a href="${reader.href(source)}">${reader.get(source).name}</a></li>`)}</ul>
          </article>`;
        })}
      `, { group: 'modules', open: module.id === '04', meta: 'Module ' + module.id }))}</div>`, course.modules.length + ' modules · ' + lessonCount + ' investigations')}
    ${links(link('path', 'Principal engineering path'), link('lesson', 'Start lesson 04.2', true))}
  `;

  const explore = () => html`
    ${lessonHead('explore')}
    ${section('The pull request', scenario(lab.case), 'Code review exercise')}
    <section id="explore" aria-labelledby="explore-heading">
      <div class="wb-section-h"><h2 id="explore-heading">Inspect the source</h2>${outLink(reader.href(sourcePath, '#L' + sourceSections[0].excerpts[0].firstLine), 'Read full source')}</div>
      <div class="ls-source-layout">
        <div class="ls-panel ls-code-panel">
          <div class="ls-code-head">${icon('file', 'wb-i-sm')}<b>WorkbenchService.java</b><code>${course.source.revision.slice(0, 7)}</code></div>
          <div class="ls-code-body">${sourceSections.map(({ title, excerpts }) => html`<section>
            <h3>${title}</h3>
            <pre tabindex="0" aria-label="${title} excerpt" data-language="${excerpt.language.id}"><code>${excerpts.map(({ firstLine, lines }, index) => {
              const previous = excerpts[index - 1];
              const gap = previous && previous.firstLine + previous.lines.length < firstLine;
              return html`${gap && html`<span class="ls-code-gap"><span aria-hidden="true">…</span><span class="visually-hidden">Lines omitted</span></span>`}${lines.map((line, offset) => displaySourceLine(firstLine + offset, line))}`;
            })}</code></pre>
          </section>`)}</div>
          <p class="ls-code-caption">Selected lines from the pinned revision. Gaps mark omitted lines.</p>
        </div>
        <aside class="ls-panel ls-inspector" aria-label="Source inspector">
          <div class="ls-inspector-head"><h3>${icon('panel-right', 'wb-i-sm')}Source inspector</h3><a class="wb-icon-btn wb-sm" href="#explore" data-clear-symbol aria-label="Clear the selected term" title="Clear the selected term">${icon('x', 'wb-i-xs')}</a></div>
          <p class="ls-inspector-empty wb-muted">Select an underlined term to see how it works in this service.</p>
          ${symbols.map(([id, label, kind, meaning]) => html`<article class="ls-symbol-card" id="symbol-${id}" tabindex="-1"><p class="ls-meta">${kind}</p><h4><code>${label}</code></h4><p>${meaning}</p></article>`)}
          ${reasoning('Browse source terms', html`<ul class="ls-sources">${symbols.map(([id, label]) => html`<li><a href="#symbol-${id}" data-symbol="${id}">${label}</a></li>`)}</ul>`)}
        </aside>
      </div>
    </section>
    ${section('Technical references', html`<ul class="ls-sources">${references.map(({ title, url }) => html`<li>${outLink(url, title)}</li>`)}</ul>`)}
    ${links(link('course', 'Course outline'), tabLink('predict', 'Next: Predict', true))}
  `;

  const predictView = () => html`
    ${lessonHead('predict')}
    ${section('Setup', scenario(lab.case))}
    ${section('Predict the refactor', exercise('prediction', prediction, 'predict.html', 'predict', lessonCode.prediction), 'Feedback only · nothing is kept')}
    ${links(tabLink('explore', 'Back: Explore'), tabLink('compare', 'Next: Compare', true))}
  `;

  const compare = () => html`
    ${lessonHead('compare')}
    ${section('What must hold', scenario([lab.invariant]))}
    ${section('Two paths through approve', html`
      <div class="ls-two ls-compare-key">
        <p><span class="ls-meta">As written</span> <span>Explicit <code>TransactionTemplate</code> transaction</span></p>
        <p><span class="ls-meta">Hypothetical</span> <span>Private <code>@Transactional</code> helper, called through <code>this</code></span></p>
      </div>
      <ol class="ls-steps">${steps.map(([title, explanation, actual, hypothetical], index) => {
        const number = index + 1;
        const diverges = number === divergesAt;
        return html`<li class="ls-step${diverges ? ' ls-step-diverges' : ''}" id="step-${number}">
          <div class="ls-step-h"><span class="ls-step-n" aria-hidden="true">${number}</span><h3><span class="visually-hidden">Step ${number}: </span>${title}</h3>${diverges && pill('Diverges here', 'warn')}</div>
          <div class="ls-two">
            <div class="ls-track"><p class="ls-meta">As written</p><p>${actual}</p>
              ${revealCode(lessonCode.comparison[index].actual, title + ', as written')}</div>
            <div class="ls-track"><p class="ls-meta">Hypothetical</p><p>${hypothetical}</p>
              ${revealCode(lessonCode.comparison[index].hypothetical, title + ', hypothetical')}</div>
          </div>
          <p class="ls-step-why">${explanation}</p>
        </li>`;
      })}</ol>`, 'Reasoned from source and Spring’s documented behavior · not a run')}
    ${section('Connection settings change what this test proves', html`<div class="ls-panel">${pairs(lab.profiles)}
      ${revealCode(lessonCode.profiles, 'connection settings')}</div>`, 'Four predicted outcomes')}
    ${section('Race and failure schedules', html`<div class="ls-stack">${lab.windows.map(([title, outcome, observation], index) =>
      disclosure(title, html`${pairs([['Expected result', outcome], ['Evidence to capture', observation]])}
        ${revealCode(lessonCode.schedules[index], title)}`,
        { group: 'failure-window', open: index === 0 }))}</div>`)}
    ${links(tabLink('predict', 'Back: Predict'), tabLink('explain', 'Next: Explain', true))}
  `;

  const explainView = () => html`
    ${lessonHead('explain')}
    ${section('Explain from memory', html`<div class="ls-panel ls-stack">
      <label class="ls-question" for="recall-notes">Reconstruct both callers’ reads and writes, the first commit, the Host arrival and the final write. What does the next reader see if only the claim survives?</label>
      <textarea id="recall-notes" rows="5" placeholder="Write your explanation"></textarea>
      <p class="wb-field-hint">Not kept: your words stay on this page until you leave it.</p>
      ${disclosure('Review criteria', html`<p>Show where proxy advice stops, when another database connection can see v8, why the losing caller cannot send, and why v8 alone cannot say whether the Host accepted.</p>
        ${revealCode(lessonCode.explanation, 'the review criteria')}`)}
    </div>`)}
    ${links(tabLink('compare', 'Back: Compare'), tabLink('check', 'Next: Check', true))}
  `;

  const assessmentView = () => html`
    ${lessonHead('check')}
    ${section('Defend a review conclusion', exercise('assessment', assessment, 'assessment.html', 'check', lessonCode.assessment), 'Feedback only · nothing is graded or kept')}
    ${section('What the existing tests establish', html`<div class="ls-panel ls-stack">
      <ul class="ls-bullets">${lab.limits.map((limit) => html`<li>${limit}</li>`)}</ul>
      <div class="ls-sources">
        ${reader.testReferences.map(({ href, label }) => outLink(href, label))}
      </div>
      ${revealCode(lessonCode.testLimits, 'the existing tests')}
    </div>`)}
    ${section('Review the implementation choices', html`<div class="ls-panel">${pairs(lab.alternatives)}</div>`)}
    ${section('What evidence would settle it?', html`<div class="ls-panel ls-stack"><p>${lab.review}</p>
      <label class="ls-field-label" for="assessment-notes">Your evidence plan</label><textarea id="assessment-notes" rows="4" placeholder="Write your plan"></textarea>
      <p class="wb-field-hint">Not kept: checking an answer or leaving the page clears your plan.</p>
      ${revealCode(lessonCode.evidencePlan, 'the evidence plan')}
    </div>`)}
    ${links(tabLink('explain', 'Back: Explain'), link('incident', 'Practice with incident cases', true))}
  `;

  const incident = () => html`
    ${head('advisory', 'Practice', 'Incident clinic', 'Use each case brief to identify the customer promise, the limits of the source and the evidence a proposed safeguard needs.')}
    ${section('Cases', html`<div class="ls-stack">${cases.filter((item) => item.type !== 'hypothetical-composite').map((item, index) =>
      disclosure(item.title, html`<div class="ls-two">
        <div class="ls-panel ls-stack">
          <h4>Case brief</h4>${pairs([['What was reported', item.fact], ['Uncertainty', item.uncertainty], ['Customer promise', item.businessExperience]])}
          <p class="ls-meta">Sources from the brief</p><ul class="ls-sources">${item.sources.map((url) => html`<li>${outLink(url, sourceLabels.get(url) ?? new URL(url).hostname)}</li>`)}</ul>
        </div>
        <div class="ls-panel ls-stack">
          <h4>Design question</h4><p>${item.prompt}</p><p class="ls-meta">Evidence to bring</p><ul class="ls-bullets">${item.requiredEvidence.map((entry) => html`<li>${entry}</li>`)}</ul>
        </div>
      </div>
      <div class="ls-primary-panel">${scenario(practice.cases[item.id])}</div>
      <div class="ls-primary-panel">${exercise(item.id, caseExercises[item.id], 'incident.html')}</div>`,
      { group: 'case', open: index === 0, meta: item.date, heading: true }))}
    </div>`, 'Feedback only · nothing is kept')}
    ${links(link('catalog', 'Back to the catalog'), link('modernize', 'Open the modernization lab', true))}
  `;

  const modernize = () => html`
    ${head('release', 'Practice', 'Modernization lab', 'Compare four options for changing one account-history read without changing authorization or what customers see.')}
    <div class="ls-primary-panel">${note('Hypothetical exercise · A legacy PHP portal and a Spring consumer share this read.')}</div>
    ${section('Customer promise and ownership', html`<div class="ls-two">
      <div class="ls-panel"><h3>Account history remains correct</h3><p>Through a reversible change, the customer sees the same authorized records and failure states.</p></div>
      <div class="ls-panel"><h3>Versioned read boundary</h3><p>The domain owner defines meaning and access policy. Both providers qualify against the same contract.</p></div>
    </div>`)}
    ${section('Options', html`<div class="ls-stack">${alternatives.map(([title, benefit, risk, evidence, hold]) => disclosure(title,
      pairs([['Potential benefit', benefit], ['Cost and risk', risk], ['Required evidence', evidence], ['Hold condition', hold]]), { group: 'alternative' }))}</div>`)}
    ${section('Qualification gates', html`<div class="ls-stack">${gates.map(([title, text], index) =>
      disclosure(title, html`<p>${text}</p>`, { group: 'gate', meta: 'Gate ' + (index + 1), open: index === 0 }))}</div>`)}
    ${section('Try to disprove parity', html`<div class="ls-panel">${pairs(practice.modernization)}</div>`)}
    ${links(link('incident', 'Back to the incident clinic'), link('review', 'Review the proposal', true))}
  `;

  const review = () => html`
    ${head('checklist', 'Practice', 'Capstone review', 'Mark which of the eight review dimensions a proposal covers, before an independent reviewer weighs the evidence.')}
    <div class="ls-primary-panel">${disclosure('Read the capstone assignment', html`
      <p>Propose one bounded, reversible modernization for the shared customer operations estate. Preserve the customer promise and show which recurring engineering decisions the change removes for product teams.</p>
      <ol class="ls-assignment">${assignment.map(([title, description]) => html`<li><b>${title}</b><p>${description}</p></li>`)}</ol>
    `, { meta: assignment.length + ' required artifacts' })}</div>
    ${section('Challenge the evidence', scenario([practice.capstone]))}
    <form class="ls-primary-panel ls-stack ls-coverage" method="get" action="review.html#coverage" id="coverage" aria-labelledby="coverage-heading" data-review>
      <div class="ls-panel ls-review-head">
        <div><h2 id="coverage-heading">Review material</h2><p class="wb-muted">Mark the dimensions the proposed evidence covers.</p></div>
        <p class="wb-note wb-note-quiet ls-review-status" role="status">${icon('info', 'wb-i-sm')}<span>Coverage only: marking a dimension records nothing and grades nothing. <span data-review-status></span></span></p>
      </div>
      ${path.rubric.dimensions.map((dimension) => html`<label class="ls-option ls-review-item">
        <input type="checkbox" name="covered" value="${dimension.id}">
        <span><b>${dimension.name}</b><span>${dimension.required}</span></span>
        <code>${dimension.id}</code>
      </label>`)}
      <div class="wb-row"><button class="wb-btn wb-btn-primary" type="submit">Check coverage</button><a class="wb-btn wb-btn-quiet" href="review.html#coverage">Clear</a></div>
    </form>
    ${section('Independent review', html`<div class="ls-panel"><p>Reviewers inspect the artifacts, record counterevidence and apply the rubric. Each critical dimension, R1 to R6, needs supporting evidence and a score of at least 2. No outcome is recorded as demonstrated while a safety contradiction is open.</p></div>`)}
    ${links(link('modernize', 'Back to the modernization lab'), link('path', 'See the learning path', true))}
  `;

  const outside = () => html`
    ${head('home', 'Design preview', 'Not part of this preview', 'This link leads outside the preview. The preview holds Projects, the Learning Studio project and its learning screens.')}
    <div class="wb-row ls-actions"><a class="wb-btn wb-btn-primary" href="projects.html">${icon('folders', 'wb-i-sm')}Open Projects</a><a class="wb-btn wb-btn-ghost" href="index.html">Design review</a></div>
  `;

  return { outside, catalog, path: pathView, course: courseView, lesson: explore, predict: predictView, compare, explain: explainView, assessment: assessmentView, incident, modernize, review };
}
