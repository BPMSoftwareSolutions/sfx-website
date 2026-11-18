// The Learning Studio's screens, drawn with the Workbench's own page language (src/views/pages): a kicker, the title and
// a lede in .wb-page-head; .wb-section-h sections; .wb-proj-card links; the run page's tab bar (.wbm-tabs) for the
// lesson's activities; .wb-badge-soon for what is not written yet. Everything works without a script: tabs and cards are
// links, exercises and the capstone checklist are GET forms, source terms open through the URL fragment, and the
// comparison draws both paths whole. learning-studio.js only stands in for the server in this static preview.
export const screens = [
  { id: 'catalog', file: 'workbench.html', title: 'Learning catalog', icon: 'folders', description: 'Choose a learning path or open a practice activity.' },
  { id: 'path', file: 'path.html', title: 'Principal engineering', icon: 'target', description: 'Five stages, seven competencies and the required demonstrations.' },
  { id: 'course', file: 'course.html', title: 'Spring Bootcamp', icon: 'braces', description: 'Nine modules with source and evidence references for all 36 lessons.' },
  { id: 'lesson', file: 'lesson.html', title: 'The approval boundary', tab: 'explore', icon: 'file', description: 'Inspect eight Java and Spring terms in the pinned source.' },
  { id: 'predict', file: 'predict.html', title: 'Predict · The approval boundary', tab: 'predict', icon: 'target', description: 'Predict what a private annotated helper changes, then check it.' },
  { id: 'compare', file: 'compare.html', title: 'Compare · The approval boundary', tab: 'compare', icon: 'walkthrough', description: 'Both paths through approve, step by step, to where they diverge.' },
  { id: 'explain', file: 'explain.html', title: 'Explain · The approval boundary', tab: 'explain', icon: 'pencil', description: 'Explain the commit and the uncertain remote outcome from memory.' },
  { id: 'assessment', file: 'assessment.html', title: 'Check · The approval boundary', tab: 'check', icon: 'checklist', description: 'Defend a review conclusion and name the proof a reviewer needs.' },
  { id: 'incident', file: 'incident.html', title: 'Incident clinic', icon: 'siren', description: 'Use historical cases to reason about impact, rollout and recovery.' },
  { id: 'modernize', file: 'modernize.html', title: 'Modernization lab', icon: 'canvas', description: 'Compare four approaches to a reversible change.' },
  { id: 'review', file: 'review.html', title: 'Capstone review', icon: 'receipt', description: 'Check for missing artifacts across the eight review dimensions.' },
];

/** The lesson's activities, in order: one tab each, as the run page draws its tabs. */
export const lessonTabs = [
  { id: 'explore', screen: 'lesson', label: 'Explore', icon: 'file' },
  { id: 'predict', screen: 'predict', label: 'Predict', icon: 'target' },
  { id: 'compare', screen: 'compare', label: 'Compare', icon: 'walkthrough' },
  { id: 'explain', screen: 'explain', label: 'Explain', icon: 'pencil' },
  { id: 'check', screen: 'assessment', label: 'Check', icon: 'checklist' },
];
export const lesson = { title: 'The approval boundary', icon: 'file', kicker: 'Spring Bootcamp · Lesson 04.2' };

export const destination = (id) => screens.find((screen) => screen.id === id);
export const isLessonTab = (id) => lessonTabs.some((tab) => tab.screen === id);
/** The project's learning entries in the sidebar, and the palette's. */
export const studioNavigation = ['catalog', 'path', 'course', 'incident', 'modernize', 'review'];
export const paletteEntries = ['catalog', 'path', 'course', 'lesson', 'incident', 'modernize', 'review'];
const futureLabels = {
  'gcp-reliability-engineering': 'Google Cloud Reliability Engineering',
  'azure-platform-modernization': 'Azure Platform Modernization',
  'ai-agentic-execution-authority': 'AI and Agentic Execution Authority',
};

export function screenViews({ html, raw, icon, path, course, cases, assignment, sourceLabels, activities }) {
  const { alternatives, assessment, caseExercises, divergesAt, gates, prediction, sourcePath, sourceSections, steps, symbols } = activities;
  const lessonCount = course.modules.reduce((sum, module) => sum + module.lessons.length, 0);
  const crosswalk = new Map(path.springCrosswalk.map((record) => [record.lessonId, record]));
  const repo = 'https://github.com/' + course.source.repository + '/blob/' + course.source.revision;
  const excerptLines = sourceSections.flatMap(({ excerpts }) => excerpts.flatMap(({ firstLine, lines }) => [firstLine, firstLine + lines.length - 1]));
  const sourceRange = '#L' + Math.min(...excerptLines) + '-L' + Math.max(...excerptLines);

  /* ---------------------------------------------------------------- the page language */
  const kicker = (glyph, label) => html`<p class="wb-kicker">${icon(glyph, 'wb-i-xs')}${label}</p>`;
  const head = (glyph, label, title, lede, actions) => html`<div class="wb-page-head"><div>${kicker(glyph, label)}<h1>${title}</h1><p class="wb-lede">${lede}</p></div>${actions && html`<div class="wb-row">${actions}</div>`}</div>`;
  const section = (title, body, note) => html`<section><div class="wb-section-h"><h2>${title}</h2>${note && html`<span class="wb-muted">${note}</span>`}</div>${body}</section>`;
  const link = (id, text, primary = false) => html`<a class="wb-btn ${primary ? 'wb-btn-primary' : 'wb-btn-ghost'}" href="${destination(id).file}">${text ?? destination(id).title}${primary && icon('arrow-right', 'wb-i-sm')}</a>`;
  const links = (back, forward) => html`<nav class="wb-row ls-actions" aria-label="Continue learning">${back}${forward}</nav>`;
  const disclosure = (title, body, { group, open, meta } = {}) => html`<details class="ls-details"${group && html` name="${group}"`}${open && raw(' open')}>
    <summary>${icon('chev-right', 'wb-i-xs')}<span>${title}</span>${meta && html`<small>${meta}</small>`}</summary><div class="ls-detail-body">${body}</div>
  </details>`;
  const pairs = (items) => html`<dl class="ls-pairs">${items.map(([key, value]) => html`<div><dt>${key}</dt><dd>${value}</dd></div>`)}</dl>`;
  const pill = (label, status = 'quiet') => html`<span class="wb-pill wb-pill-${status}">${label}</span>`;
  const card = (id) => {
    const item = destination(id);
    return html`<a class="wb-proj-card wb-pc-indigo" href="${item.file}"><span class="wb-pc-ico">${icon(item.icon)}</span><div><b>${item.title}</b><span>${item.description}</span></div>${icon('arrow-right', 'wb-i-sm')}</a>`;
  };
  const note = (text, tone = 'quiet', glyph = 'info') => html`<p class="wb-note wb-note-${tone}">${icon(glyph, 'wb-i-sm')}<span>${text}</span></p>`;

  /* ---------------------------------------------------------------- exercises: GET forms */
  // In the app the server draws the feedback for the answer in the query (?<exercise>=<choice>). Every answer's feedback is
  // drawn here, hidden, so this static preview's script can stand in for the server without building markup.
  function exercise(id, { prompt, answers, rationale }, file) {
    return html`<form class="ls-panel ls-exercise" method="get" action="${file}#${id}" id="${id}" data-exercise="${id}">
      <fieldset class="ls-fieldset">
        <legend>${prompt}</legend>
        ${answers.map(([choice], index) => html`<label class="ls-option"><input type="radio" name="${id}" value="${index}" required><span>${choice}</span></label>`)}
      </fieldset>
      <div class="wb-row ls-exercise-actions"><button class="wb-btn wb-btn-primary" type="submit">Check answer</button></div>
      <div class="ls-feedback" role="status">${answers.map(([, feedback], index) => {
        const right = feedback.startsWith('Correct');
        return html`<p class="wb-note ${right ? 'wb-note-quiet ls-note-ok' : 'wb-note-warn'}" data-feedback-for="${index}" hidden>${icon(right ? 'check-circle' : 'info', 'wb-i-sm')}<span>${feedback}</span></p>`;
      })}</div>
      <details class="ls-rationale"><summary>Read the reasoning</summary><p>${rationale}</p></details>
    </form>`;
  }

  /* ---------------------------------------------------------------- source terms */
  const symbolIds = new Map(symbols.map(([id, label]) => [label, id]));
  const symbolPattern = [...symbolIds.keys()]
    .sort((left, right) => right.length - left.length)
    .map((term) => term.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')).join('|');
  const highlight = new RegExp('((?<![\\w$])(?:' + symbolPattern + ')(?![\\w$]))', 'g');

  // A long line wraps where Java reads naturally (after a dot, an opening parenthesis or a comma) and its continuation
  // hangs under its own indentation (ls-in-N: the line's leading spaces; a class, as the CSP allows no inline style).
  const breakable = (text) => text.split(/(?<=[.(,])/).map((piece) => (/[.(,]$/.test(piece) ? html`${piece}<wbr>` : piece));
  function displaySourceLine(number, line) {
    const indent = Math.min(24, line.match(/^ */)[0].length - (line.match(/^ */)[0].length % 2));
    return html`<span class="ls-code-line"><span class="ls-line-number" aria-hidden="true">${number}</span><span class="ls-source-text ls-in-${indent}">${line.split(highlight).map((part) => {
      const id = symbolIds.get(part);
      return id ? html`<a class="ls-symbol" href="#symbol-${id}" data-symbol="${id}" aria-label="Inspect ${part}">${part}</a>` : breakable(part);
    })}</span></span>`;
  }

  /* ---------------------------------------------------------------- the lesson's frame */
  const tabBar = (current) => html`<div class="wbm-tabs" role="tablist" aria-label="Lesson activities" data-wb-ops-tabs>${lessonTabs.map((tab) => {
    const on = tab.id === current;
    return html`<a class="wbm-tab" role="tab" href="${destination(tab.screen).file}" aria-selected="${on ? 'true' : 'false'}"${on && raw(' aria-current="page"')} tabindex="${on ? '0' : '-1'}">${icon(tab.icon, 'wb-i-sm')}<span>${tab.label}</span></a>`;
  })}</div>`;
  const lessonHead = (current) => html`${head('braces', lesson.kicker, lesson.title, 'Trace how Spring secures the approval and commits a local claim, and how the service preserves uncertainty across a remote effect.')}${tabBar(current)}`;
  const tabLink = (id, primary = false) => {
    const tab = lessonTabs.find((item) => item.id === id);
    return link(tab.screen, tab.label, primary);
  };

  /* ---------------------------------------------------------------- screens */
  const catalog = () => html`
    ${head('folder', 'Learning Studio', 'Learning catalog', 'Practice engineering judgment using source code and production cases.',
      html`<a class="wb-btn wb-btn-ghost" href="project.html#wb-objective">${icon('chat', 'wb-i-sm')}Project conversations</a>`)}
    <section class="wb-soon-hero ls-feature" aria-labelledby="featured-path">
      <div class="wb-soon-copy">
        <h2 id="featured-path">Principal software engineering</h2>
        <p>Practice designing boundaries that protect customers through failure and give product teams fewer problems to solve twice.</p>
        <div class="wb-row">${link('path', 'Explore the path', true)}${link('lesson', 'Open the Spring lesson')}</div>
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
    ${head('target', 'Learning path', 'Principal software engineering', 'Design dependable boundaries, modernize incrementally and help product teams deliver with less coordination.')}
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
    </div>`)}
    ${links(link('catalog', 'Back to the catalog'), link('course', 'Open Spring Bootcamp', true))}
  `;

  const courseView = () => html`
    ${head('braces', 'Course', 'Spring Bootcamp', 'Build, secure and verify enterprise applications by tracing a shared Spring service from request to retained outcome.')}
    <div class="ls-course-intro">
      <section class="ls-panel" aria-label="Course overview">${pairs([
        ['Audience', course.audience], ['Prerequisites', course.prerequisites.join(' · ')], ['Outcome', course.courseOutcome],
      ])}</section>
      <section class="ls-panel ls-context">
        <h2>Interactive lesson</h2><p>Trace the local commit and the remote effect in lesson 04.2.</p>
        ${link('lesson', 'Open lesson 04.2', true)}
      </section>
    </div>
    ${section('Course outline', html`<div class="ls-stack">${course.modules.map((module) => disclosure(module.title, html`
        <p class="ls-module-outcome">${module.outcome}</p>
        ${module.lessons.map((item) => {
          const mapping = crosswalk.get(item.id);
          return html`<article class="ls-lesson-row">
            <h3><code>${item.id}</code> ${item.title}</h3>
            ${item.id === '04.2' && link('lesson', 'Open the interactive lesson')}
            <p>${item.scenario}</p>
            ${pairs([['Principal pressure', mapping.principalPressure], ['Competencies', mapping.competencies.join(', ')], ['Evidence', item.evidenceRequirement]])}
            <ul class="ls-sources">${item.sourcePaths.map((source) => html`<li><a href="${repo}/${source}">${source.split('/').at(-1)}</a></li>`)}</ul>
          </article>`;
        })}
      `, { group: 'modules', open: module.id === '04', meta: 'Module ' + module.id }))}</div>`, course.modules.length + ' modules · ' + lessonCount + ' lessons · 1 interactive')}
    ${links(link('path', 'Principal engineering path'), link('lesson', 'Start lesson 04.2', true))}
  `;

  const explore = () => html`
    ${lessonHead('explore')}
    <section id="explore" aria-labelledby="explore-heading">
      <div class="wb-section-h"><h2 id="explore-heading">Inspect the source</h2><a class="ls-text-link" href="${repo}/${sourcePath}${sourceRange}">Pinned source ${icon('arrow-right', 'wb-i-xs')}</a></div>
      <div class="ls-source-layout">
        <div class="ls-panel ls-code-panel">
          <div class="ls-code-head">${icon('braces', 'wb-i-sm')}<b>WorkbenchService.java</b><code>${course.source.revision.slice(0, 7)}</code></div>
          <div class="ls-code-body">${sourceSections.map(({ title, excerpts }) => html`<section>
            <h3>${title}</h3>
            <pre tabindex="0" aria-label="${title} excerpt"><code>${excerpts.map(({ firstLine, lines }, index) => html`${index > 0 && html`<span class="ls-code-gap" aria-label="Lines omitted">…</span>`}${lines.map((line, offset) => displaySourceLine(firstLine + offset, line))}`)}</code></pre>
          </section>`)}</div>
          <p class="ls-code-caption">Selected lines from the pinned revision. Gaps mark omitted lines.</p>
        </div>
        <aside class="ls-panel ls-inspector" aria-label="Source inspector">
          <div class="ls-inspector-head"><h3>${icon('sidebar', 'wb-i-sm')}Source inspector</h3><a class="wb-icon-btn wb-sm" href="#explore" data-clear-symbol aria-label="Clear the selected term" title="Clear the selected term">${icon('x', 'wb-i-xs')}</a></div>
          <p class="ls-inspector-empty wb-muted">Select an underlined term to see how it works in this service.</p>
          ${symbols.map(([id, label, kind, meaning]) => html`<article class="ls-symbol-card" id="symbol-${id}" tabindex="-1"><p class="ls-meta">${kind}</p><h4><code>${label}</code></h4><p>${meaning}</p></article>`)}
          <details class="ls-rationale"><summary>Browse source terms</summary><ul class="ls-sources">${symbols.map(([id, label]) => html`<li><a href="#symbol-${id}" data-symbol="${id}">${label}</a></li>`)}</ul></details>
        </aside>
      </div>
    </section>
    ${links(link('course', 'Course outline'), tabLink('predict', true))}
  `;

  const predictView = () => html`
    ${lessonHead('predict')}
    ${section('Predict the refactor', exercise('prediction', prediction, 'predict.html'), 'Feedback only · nothing is kept')}
    ${links(tabLink('explore'), tabLink('compare', true))}
  `;

  const compare = () => html`
    ${lessonHead('compare')}
    ${section('Two paths through approve', html`
      <div class="ls-two ls-compare-key" aria-hidden="true">
        <p>${pill('As written')} Explicit <code>TransactionTemplate</code> transaction</p>
        <p>${pill('Hypothetical', 'warn')} Private <code>@Transactional</code> helper, called through <code>this</code></p>
      </div>
      <ol class="ls-steps">${steps.map(([title, explanation, actual, hypothetical], index) => {
        const number = index + 1;
        const diverges = number === divergesAt;
        return html`<li class="ls-step${diverges ? ' ls-step-diverges' : ''}" id="step-${number}">
          <div class="ls-step-h"><span class="ls-step-n" aria-hidden="true">${number}</span><h3><span class="visually-hidden">Step ${number}: </span>${title}</h3>${diverges && pill('Diverges here', 'warn')}</div>
          <div class="ls-two">
            <section class="ls-track" aria-label="As written"><p class="ls-meta">As written</p><p>${actual}</p></section>
            <section class="ls-track" aria-label="Hypothetical refactor"><p class="ls-meta">Hypothetical</p><p>${hypothetical}</p></section>
          </div>
          <p class="ls-step-why">${explanation}</p>
        </li>`;
      })}</ol>`, 'Reasoned from source and Spring’s documented behavior · not a run')}
    ${links(tabLink('predict'), tabLink('explain', true))}
  `;

  const explainView = () => html`
    ${lessonHead('explain')}
    ${section('Explain from memory', html`<div class="ls-panel ls-stack">
      <label for="recall-notes">Where does the commit happen, and what if the remote response never arrives?</label>
      <textarea id="recall-notes" rows="5" placeholder="Write your explanation"></textarea>
      <p class="ls-meta">Not kept: your words stay on this page until you leave it.</p>
      ${disclosure('Review criteria', html`<p>Identify the external proxy call, the private self-call, the independent local transaction and the uncertain remote outcome.</p>`)}
    </div>`)}
    ${links(tabLink('compare'), tabLink('check', true))}
  `;

  const assessmentView = () => html`
    ${lessonHead('check')}
    ${section('Defend a review conclusion', exercise('assessment', assessment, 'assessment.html'), 'Feedback only · nothing is graded or kept')}
    ${section('What evidence would settle it?', html`<div class="ls-panel ls-stack"><p>Describe a fixture that fails unless a transaction the code opens commits the claim before the remote call. With the pool’s default auto-commit a plain UPDATE also commits first, so a test that only finds a committed row cannot tell the two apart. Then interrupt the response and state the disposition the caller should see.</p>
      <label for="assessment-notes">Your evidence plan</label><textarea id="assessment-notes" rows="4" placeholder="Write your plan"></textarea>
      <p class="ls-meta">Not kept: your plan stays on this page until you leave it.</p>
      <a class="ls-text-link" href="${repo}/src/test/java/com/sidefx/consumer/workbench/ConsumerPersistenceTest.java#L140-L180">Inspect the repository’s uncertainty and concurrency tests ${icon('arrow-right', 'wb-i-xs')}</a>
    </div>`)}
    ${links(tabLink('explain'), link('incident', 'Practice with incident cases', true))}
  `;

  const incident = () => html`
    ${head('siren', 'Practice', 'Incident clinic', 'Use each case brief to identify the customer promise, the limits of the source and the evidence a proposed safeguard needs.')}
    <div class="ls-stack ls-primary-panel">${cases.filter((item) => item.type !== 'hypothetical-composite').map((item, index) =>
      disclosure(item.title, html`<div class="ls-two">
        <section class="ls-panel ls-stack">
          <h2>Case brief</h2>${pairs([['Reported impact', item.fact], ['Uncertainty', item.uncertainty], ['Customer promise', item.businessExperience]])}
          <h3>Sources from the brief</h3><ul class="ls-sources">${item.sources.map((url) => html`<li><a href="${url}">${sourceLabels.get(url) ?? new URL(url).hostname} ${icon('arrow-right', 'wb-i-xs')}</a></li>`)}</ul>
        </section>
        <section class="ls-panel ls-stack">
          <h2>Design question</h2><p>${item.prompt}</p><h3>Evidence to bring</h3><ul class="ls-bullets">${item.requiredEvidence.map((entry) => html`<li>${entry}</li>`)}</ul>
        </section>
      </div>
      <div class="ls-primary-panel">${exercise(item.id, caseExercises[item.id], 'incident.html')}</div>`,
      { group: 'case', open: index === 0, meta: item.date }))}
    </div>
    ${links(link('catalog', 'Back to the catalog'), link('modernize', 'Open the modernization lab', true))}
  `;

  const modernize = () => {
    const scenario = cases.find((item) => item.type === 'hypothetical-composite');
    return html`
      ${head('canvas', 'Practice', 'Modernization lab', 'Compare four approaches to changing one account-history read while preserving authorization and customer-visible behavior.')}
      <div class="ls-primary-panel">${note('Hypothetical exercise · A legacy PHP portal and a Spring consumer share this read.')}</div>
      ${section('Customer promise and ownership', html`<div class="ls-two">
        <section class="ls-panel"><h3>Account history remains correct</h3><p>${scenario.businessExperience} The customer sees the same authorized records and failure states.</p></section>
        <section class="ls-panel"><h3>Versioned read boundary</h3><p>The domain owner defines meaning and access policy. Both providers qualify against the same contract.</p></section>
      </div>`)}
      ${section('Decision options', html`<div class="ls-stack">${alternatives.map(([title, benefit, risk, evidence, hold]) => disclosure(title,
        pairs([['Potential benefit', benefit], ['Cost and risk', risk], ['Required evidence', evidence], ['Hold condition', hold]]), { group: 'alternative' }))}</div>`)}
      ${section('Qualification gates', html`<div class="ls-stack">${gates.map(([title, text], index) =>
        disclosure(title, html`<p>${text}</p>`, { group: 'gate', meta: 'Gate ' + (index + 1), open: index === 0 }))}</div>`)}
      ${links(link('incident', 'Back to the incident clinic'), link('review', 'Review the proposal', true))}
    `;
  };

  const review = () => html`
    ${head('receipt', 'Practice', 'Capstone review', 'Check which artifacts a proposal includes before an independent reviewer evaluates the underlying evidence.')}
    <div class="ls-primary-panel">${disclosure('Read the capstone assignment', html`
      <p>Propose one bounded, reversible modernization for the shared customer operations estate. Preserve the customer promise and show which recurring engineering decisions the change removes for product teams.</p>
      <ol class="ls-assignment">${assignment.map(([title, description]) => html`<li><b>${title}</b><p>${description}</p></li>`)}</ol>
    `, { meta: assignment.length + ' required artifacts' })}</div>
    <form class="ls-primary-panel ls-stack" method="get" action="review.html#coverage" id="coverage" aria-labelledby="coverage-heading" data-review>
      <div class="ls-panel ls-review-head">
        <div><h2 id="coverage-heading">Review material</h2><p class="wb-muted">Mark the categories present in the proposed evidence bundle.</p></div>
        <p class="wb-note wb-note-quiet ls-review-status" role="status">${icon('info', 'wb-i-sm')}<span data-review-status>Coverage only: marking a category records nothing and grades nothing.</span></p>
      </div>
      ${path.rubric.dimensions.map((dimension) => html`<label class="ls-option ls-review-item">
        <input type="checkbox" name="covered" value="${dimension.id}">
        <span><b>${dimension.name}</b><span>${dimension.required}</span></span>
        <code>${dimension.id}</code>
      </label>`)}
      <div class="wb-row"><button class="wb-btn wb-btn-primary" type="submit">Check coverage</button><a class="wb-btn wb-btn-quiet" href="review.html#coverage">Clear</a></div>
    </form>
    ${section('Independent review', html`<div class="ls-panel"><p>Reviewers inspect the artifacts, record counterevidence and apply the rubric. Each of the six critical dimensions requires supporting evidence and a score of at least 2. Resolve outstanding safety contradictions before recording a demonstrated outcome.</p></div>`)}
    ${links(link('modernize', 'Back to the modernization lab'), link('path', 'See the learning path', true))}
  `;

  const outside = () => html`
    ${head('home', 'Design preview', 'Not part of this preview', 'This link leads outside the Learning Studio preview. Projects, the Learning Studio project and its learning screens are here.')}
    <div class="wb-row ls-actions"><a class="wb-btn wb-btn-primary" href="projects.html">${icon('folders', 'wb-i-sm')}Open Projects</a><a class="wb-btn wb-btn-ghost" href="index.html">Design review</a></div>
  `;

  return { outside, catalog, path: pathView, course: courseView, lesson: explore, predict: predictView, compare, explain: explainView, assessment: assessmentView, incident, modernize, review };
}
