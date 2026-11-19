#!/usr/bin/env python
"""Observe the Learning Studio draft through its rendered pages and controls.

Everything is measured in a browser, through the rendered pages, links and forms only. Typography is measured against
the Workbench's own pages (projects.html and project.html are the app's page modules): a studio page's kicker, title,
lede and section heading must compute exactly as the Workbench's do.
"""
import argparse
import json
from pathlib import Path
from urllib.parse import unquote, urlparse

from jsonschema import Draft202012Validator
from playwright.sync_api import expect, sync_playwright

DESIGN = Path(__file__).resolve().parents[1]
PREVIEWS = DESIGN / "preview-v0.9"
LESSON_TABS = ["lesson.html", "predict.html", "compare.html", "explain.html", "assessment.html"]
TYPE_PROPS = ["fontFamily", "fontSize", "fontWeight", "lineHeight", "letterSpacing", "color", "textTransform"]


def url(filename):
    return (DESIGN / filename).as_uri()


def styles(page, selector):
    """The computed type of the first element matching selector, or None."""
    return page.evaluate(
        """([selector, props]) => {
          const el = document.querySelector(selector);
          if (!el) return null;
          const cs = getComputedStyle(el);
          return Object.fromEntries(props.map((p) => [p, cs[p]]));
        }""",
        [selector, TYPE_PROPS],
    )


def submit_and_wait(page, button):
    with page.expect_navigation():
        button.click()


def reveal_code(container):
    reveal = container.locator("details.ls-code-reveal").first
    expect(reveal.locator("pre").first).to_be_hidden()
    reveal.locator("summary").press("Enter")
    expect(reveal.locator("pre").first).to_be_visible()
    return reveal


def verify_analysis(page, filename):
    page.goto(url("source/WorkbenchService.java.html") + "#L80")
    page.get_by_role("link", name="Analyze code", exact=True).click()
    expect(page).to_have_url(url(filename))
    page.screenshot(path=PREVIEWS / "analysis-desktop.png")
    nav = page.get_by_role("navigation", name="Analysis views")
    lenses = [text.strip() for text in nav.get_by_role("link").all_inner_texts()]
    nav.get_by_role("link", name="Code smells", exact=True).click()
    concern = page.locator('#smells [data-analysis-item="concern"]')
    expect(concern).to_contain_text("Candidate concern")
    proposed = reveal_code(concern)
    expect(proposed).to_contain_text("Hypothetical refactor")
    nav.get_by_role("link", name="SOLID", exact=True).click()
    principles = page.locator("#solid [data-analysis-item]").count()
    absent = page.locator("#solid").get_by_text("Not applicable at this scope", exact=True).count()
    nav.get_by_role("link", name="Quality", exact=True).click()
    limits = page.locator("#quality").get_by_text("Test source · run not recorded", exact=True).count()
    expect(reveal_code(page.locator("#quality [data-analysis-item]").first)).to_contain_text("Pinned source")
    nav.get_by_role("link", name="Refactor", exact=True).click()
    rows = page.get_by_role("table").locator("tbody tr").count()
    options = page.locator("#refactor [data-analysis-item]").count()
    choice = page.get_by_role("radio", name="Extract a managed collaborator", exact=False)
    choice.check()
    expect(page.get_by_text("Who owns the commit in this version?", exact=False)).to_be_visible()
    draft = page.get_by_label("Your review decision")
    defense = "Require the collaborator to commit the reviewed claim before transport."
    draft.fill(defense)
    alternative = page.locator('#refactor [data-analysis-item="managed-collaborator"]')
    sketch = reveal_code(alternative)
    expect(sketch).to_contain_text("Hypothetical refactor")
    expect(draft).to_have_value(defense)
    sketch.locator("summary").press("Enter")
    page.evaluate("document.querySelector('#refactor').scrollIntoView()")
    page.screenshot(path=PREVIEWS / "analysis-refactor-desktop.png")
    page.get_by_role("link", name="Inspect the tests and proposed fixture").click()
    expect(page.locator("#quality:target")).to_be_in_viewport()
    page.get_by_role("link", name="Back to source", exact=True).click()
    expect(page.locator("#L80:target")).to_be_in_viewport()
    page.goto(url("source/HostGateway.java.html"))
    page.get_by_role("link", name="Analyze code", exact=True).click()
    expect(page.get_by_role("heading", name="Analysis unavailable")).to_be_visible()
    expect(page.get_by_role("region", name="Source code")).to_be_visible()
    return {
        "analysisLenses": lenses,
        "analysisPrinciples": principles,
        "analysisNotApplicable": absent,
        "analysisTestLimits": limits,
        "analysisOptions": options,
        "analysisDimensions": rows,
        "analysisDraftSurvivesReveal": True,
        "analysisSourceRoundTrip": True,
        "analysisUnavailableKeepsSource": True,
    }


def verify_code_hints(page, analysis_file):
    hint = page.get_by_role("tooltip")
    page.goto(url("lesson.html"))
    service = page.locator('[data-code-hint="lesson:service"]')
    service.hover()
    expect(hint).to_contain_text("Spring discovers this class")
    expect(service).to_have_attribute("aria-describedby", "ls-code-hint")
    expect(page.locator(".ls-inspector-empty")).to_be_visible()
    page.screenshot(path=PREVIEWS / "tooltip-desktop.png")
    box = hint.bounding_box()
    page.mouse.move(box["x"] + 4, box["y"] + 4)
    expect(hint).to_be_visible()
    page.keyboard.press("Escape")
    expect(hint).to_be_hidden()

    editor = service.locator("xpath=ancestor::pre")
    editor.focus()
    editor.press("F2")
    expect(service).to_be_focused()
    expect(hint).to_contain_text("@Service")
    service.press("ArrowRight")
    authorize = page.locator('[data-code-hint="lesson:authorize"]')
    expect(authorize).to_be_focused()
    expect(hint).to_contain_text("@PreAuthorize")
    authorize.press("Escape")
    expect(editor).to_be_focused()
    expect(hint).to_be_hidden()
    expect(page.locator('[data-code-hint] .ls-syntax-comment, [data-code-hint] .ls-syntax-string')).to_have_count(0)

    page.goto(url("source/WorkbenchService.java.html") + "#L46")
    page.locator('#L46 [data-code-hint="lesson:final"]').hover()
    expect(hint).to_contain_text("configures the template in the constructor")
    page.locator('[data-code-hint="role:type"]').first.hover()
    expect(hint).to_contain_text("Check its declaration or import")

    for file, container, opener in [
        ("predict.html", "#prediction > details[open]", "Read the reasoning"),
        ("compare.html", "#step-4 .ls-track:first-child", None),
        ("explain.html", ".ls-details[open]", "Review criteria"),
        ("assessment.html", "#assessment > details[open]", "Read the reasoning"),
        (analysis_file, '#refactor [data-analysis-item="managed-collaborator"]', None),
    ]:
        page.goto(url(file))
        if opener:
            page.get_by_text(opener, exact=True).click()
        code = reveal_code(page.locator(container).first)
        word = code.locator('[data-code-hint]:visible').first
        word.click()
        expect(hint.locator("[data-hint-token]")).to_have_text(word.inner_text())

    page.goto(url("source/README.md.html"))
    page.locator('pre[data-language="powershell"] [data-code-hint="powershell:$env:sfx_host_base_url"]').hover()
    expect(hint).to_contain_text("PowerShell process")

    page.goto(url("source/examples.html"))
    examples = {
        "java": ("java:record", "data carrier"),
        "python": ("python:@dataclass", "standard library decorator"),
        "javascript": ("javascript:export", "ES modules"),
        "typescript": ("typescript:interface", "shape of a value"),
        "go": ("go:struct", "named fields"),
        "csharp": ("csharp:System.Serializable", "serializers that honor"),
    }
    for language, (key, copy) in examples.items():
        page.locator(f'#sample-{language} [data-code-hint="{key}"]').click()
        expect(hint).to_contain_text(copy)
    return list(examples)


def syntax_terms_have_hints(page):
    return page.locator("pre :is(.ls-syntax-keyword, .ls-syntax-branch, .ls-syntax-annotation)").evaluate_all(
        "(terms) => terms.every((term) => !term.textContent.trim() || term.closest('[data-code-hint]'))")


def verify(browser):
    view = json.loads((DESIGN / "studio-view.json").read_text(encoding="utf-8"))
    files = [screen["file"] for screen in view["screens"]]
    errors, remote_calls, failures = [], [], []
    facts = {}
    analysis_file = view["analysis"]["file"]
    analysis_widths = 0
    widths = {"desktop": 1440, "tablet": 900, "phone": 390, "smallPhone": 320}

    def watch(page):
        page.on("pageerror", lambda error: errors.append(str(error)))
        page.on("requestfailed", lambda request: failures.append(request.url))
        page.on("request", lambda request: remote_calls.append(request.url) if not request.url.startswith("file:") else None)
        return page

    for device, width in widths.items():
        page = watch(browser.new_page(viewport={"width": width, "height": 960}, reduced_motion="reduce"))
        rendered = 0
        fits = 0
        for filename in files:
            page.goto(url(filename))
            rendered += page.locator(".wb-rail .wb-rail-brand use, .ls-page h1").count() == 2
            fits += page.locator("#wb-view").evaluate("(el) => el.scrollWidth === el.clientWidth")
            if device == "desktop":
                for href in page.locator("a[href]").evaluate_all("(links) => links.map((link) => link.getAttribute('href'))"):
                    link = urlparse(href)
                    if not link.scheme and not link.netloc and link.path.endswith(".html"):
                        assert (DESIGN / unquote(link.path)).is_file(), href
        facts[device] = {"screensInWorkbench": rendered, "screensWithoutPageOverflow": fits}
        page.goto(url(analysis_file))
        analysis_widths += page.locator("#wb-view").evaluate("(el) => el.scrollWidth === el.clientWidth")
        page.close()
    facts["analysisWidthsWithoutPageOverflow"] = analysis_widths

    page = watch(browser.new_page(viewport={"width": 1440, "height": 1000}, reduced_motion="reduce"))
    facts.update(verify_analysis(page, analysis_file))
    facts["tooltipLanguages"] = verify_code_hints(page, analysis_file)
    facts["tooltipCodeSurfaces"] = True
    facts["tooltipKeyboard"] = True
    facts["tooltipHover"] = True
    facts["tooltipTokenCoverage"] = syntax_terms_have_hints(page)
    for filename in [*LESSON_TABS, analysis_file]:
        page.goto(url(filename))
        facts["tooltipTokenCoverage"] &= syntax_terms_have_hints(page)

    phone = watch(browser.new_page(viewport={"width": 320, "height": 740}, has_touch=True, is_mobile=True, reduced_motion="reduce"))
    phone.goto(url("source/WorkbenchService.java.html") + "#L80")
    touched = phone.locator('#L80 [data-code-hint="lesson:transactional"]')
    touched.tap()
    touch_hint = phone.get_by_role("tooltip")
    expect(touch_hint).to_contain_text("bypasses the proxy")
    assert touch_hint.evaluate("""(el) => {
      const r = el.getBoundingClientRect();
      const word = document.querySelector('.ls-code-hint-target').getBoundingClientRect();
      return r.left >= 0 && r.right <= innerWidth && r.top >= 0 && r.bottom <= innerHeight
        && (r.top >= word.bottom || r.bottom <= word.top);
    }""")
    phone.evaluate("() => new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve)))")
    phone.screenshot(path=PREVIEWS / "tooltip-mobile.png")
    phone.touchscreen.tap(7, 380)
    expect(touch_hint).to_be_hidden()
    facts["tooltipTouch"] = True
    phone.close()

    # The Workbench's own type, from its own page modules.
    page.goto(url("projects.html"))
    app = {
        "kicker": styles(page, ".wb-page-head .wb-kicker"),
        "title": styles(page, ".wb-page-head h1"),
        "lede": styles(page, ".wb-page-head .wb-lede"),
    }
    page.locator(".wb-proj-card").filter(has_text="Learning Studio").click()
    expect(page.locator(".wb-composer")).to_be_visible()
    expect(page.locator(".wb-composer .wb-send")).to_be_disabled()
    app["section"] = page.evaluate(
        """(props) => {
          const h = [...document.querySelectorAll('.wb-section-h h2')].find((el) => el.textContent.trim() === 'Conversations');
          const cs = getComputedStyle(h);
          return Object.fromEntries(props.map((p) => [p, cs[p]]));
        }""",
        TYPE_PROPS,
    )
    assert all(app.values()), app
    page.locator('.wb-proj-card[href="workbench.html"]').click()
    facts["entryFromProjects"] = page.url == url("workbench.html")
    facts["siteTypography"] = page.locator("body").evaluate("""body => {
        const font = getComputedStyle(body).fontFamily;
        const tokens = getComputedStyle(document.documentElement);
        return font.includes("Segoe UI") && getComputedStyle(body).fontSize === "14px" &&
          font === getComputedStyle(body.querySelector(".ls-page h1")).fontFamily &&
          tokens.getPropertyValue("--mono").includes("Consolas");
    }""")
    facts["soonBadges"] = page.locator(".ls-list .wb-badge-soon").count()
    page.screenshot(path=PREVIEWS / "catalog-desktop.png")

    # Every studio page's head computes exactly as the Workbench's.
    same = 0
    for filename in files:
        page.goto(url(filename))
        ours = {
            "kicker": styles(page, ".ls-page > .wb-page-head .wb-kicker"),
            "title": styles(page, ".ls-page > .wb-page-head h1"),
            "lede": styles(page, ".ls-page > .wb-page-head .wb-lede"),
            "section": styles(page, ".ls-page .wb-section-h h2"),
        }
        same += all(ours[key] == app[key] for key in ("kicker", "title", "lede")) and ours["section"] in (None, app["section"])
    facts["appTypeScale"] = same

    page.goto(url("workbench.html"))
    page.keyboard.press("Control+k")
    search = page.get_by_role("combobox")
    expect(search).to_be_focused()
    # The studio's entries come after the Workbench's Actions and Go to: New objective stays the first entry.
    facts["paletteActionsFirst"] = "New objective" in page.locator("#wb-pal-list .wb-pal-item").first.inner_text()
    search.fill("principal engineering")
    page.keyboard.press("ArrowDown")
    page.keyboard.press("Enter")
    expect(page).to_have_url(url("path.html"))
    facts["paletteNavigation"] = page.url == url("path.html")
    facts["progressionStages"] = page.locator('details[name="progression"]').count()
    facts["competencies"] = page.locator('details[name="competency"]').count()
    facts["demonstrations"] = page.locator('details[name="demonstration"]').count()
    stage = page.locator('details[name="progression"]').last
    stage.locator("summary").press("Enter")
    expect(stage).to_have_attribute("open", "")
    expect(page.locator('details[name="progression"][open]')).to_have_count(1)

    page.locator(".ls-page").get_by_role("link", name="Open Spring Bootcamp").click()
    facts["modules"] = page.locator('details[name="modules"]').count()
    facts["lessonOutlines"] = page.locator(".ls-lesson-row").count()
    facts["lessonSourceAndEvidence"] = page.locator(".ls-lesson-row").evaluate_all("""rows => rows.every(row =>
      row.querySelector('a[href^="source/"]') && row.textContent.includes('Why this matters') && row.textContent.includes('What to bring'))""")
    facts["sourceInvestigations"] = page.locator(".ls-lesson-row[data-investigation]").evaluate_all("""rows => rows.filter(row => {
      const labels = [...row.querySelectorAll('dt')].map(term => term.textContent);
      return labels.includes('Investigate') && labels.includes('What to bring') && row.querySelector('a[href^="source/"]');
    }).length""")
    source_links = page.locator('.ls-lesson-row a[href^="source/"]').evaluate_all(
        "(links) => [...new Set(links.map(link => link.getAttribute('href')))]")
    for source_link in source_links:
        page.goto(url(source_link))
        facts["tooltipTokenCoverage"] &= syntax_terms_have_hints(page)
        expect(page.locator("[data-source-reader]")).to_be_visible()
        expect(page.locator(".ls-file-editor, .ls-source-document").first).to_be_visible()
        expect(page.locator(".wb-ls-side [aria-current=location]")).to_have_text("Spring Bootcamp")
        expect(page.locator('a[href^="https://github.com/"]')).to_have_count(0)
    facts["localCourseSources"] = len(source_links)
    page.goto(url("source/README.md.html"))
    expect(page.locator(".ls-source-document h2").first).to_be_visible()
    facts["markdownSource"] = True
    page.goto(url("source/examples.html"))
    facts["editorLanguages"] = page.locator(".ls-file-editor pre[data-language]").evaluate_all(
        """(blocks) => blocks.filter(block =>
            block.querySelector('.ls-syntax-branch') && block.querySelector('.ls-syntax-string')
            && block.querySelector('.ls-syntax-function')).map(block => block.dataset.language)""")
    page.goto(url("course.html"))
    page.locator(".ls-page").get_by_role("link", name="Open lesson 04.2").click()
    expect(page).to_have_url(url("lesson.html"))

    # The lesson's tabs: every tab of the lesson draws the same bar, with exactly its own tab current.
    tab_screens = 0
    labels = None
    for filename in LESSON_TABS:
        page.goto(url(filename))
        tabs = page.locator(".ls-tabs .wbm-tab")
        names = [text.strip() for text in tabs.all_inner_texts()]
        labels = labels or names
        current = page.locator('.ls-tabs .wbm-tab[aria-current="page"]')
        tab_screens += names == labels and current.count() == 1 and current.get_attribute("href") == filename
    facts["lessonTabs"] = labels
    facts["lessonTabScreens"] = tab_screens
    tab = lambda name: page.locator(".ls-tabs").get_by_role("link", name=name, exact=True)

    page.goto(url("lesson.html"))
    facts["javaEditorPalette"] = page.locator('[data-language="java"]').evaluate_all("""(blocks) => {
        const roles = ['keyword', 'branch', 'type', 'function', 'annotation', 'string', 'comment'];
        const block = blocks[0].closest('.ls-code-panel');
        const colors = roles.map(role => block.querySelector('.ls-syntax-' + role)).filter(Boolean)
            .map(token => getComputedStyle(token).color);
        return colors.length === roles.length && new Set(colors).size >= 6;
    }""")
    page.get_by_role("link", name="Read full source").click()
    expect(page).to_have_url(url("source/WorkbenchService.java.html") + "#L34")
    expect(page.locator("#L34:target")).to_be_in_viewport()
    page.screenshot(path=PREVIEWS / "source-desktop.png")
    page.get_by_role("link", name="Back to lesson").click()
    expect(page).to_have_url(url("lesson.html"))
    facts["sourceRoundTrip"] = True
    symbol = page.get_by_role("link", name="Inspect @Transactional", exact=True)
    symbol.press("Enter")
    card = page.locator("#symbol-transactional")
    expect(card).to_be_focused()
    expect(card).to_contain_text("goes through Spring’s proxy")
    page.screenshot(path=PREVIEWS / "lesson-desktop.png")
    page.get_by_role("link", name="Clear the selected term").click()
    expect(symbol).to_be_focused()
    expect(card).to_be_hidden()
    facts["keyboardInspector"] = True
    facts["sourceSymbols"] = page.locator(".ls-symbol-card").count()

    # Predict: a GET form; nothing chosen, nothing is submitted; the chosen answer's feedback is drawn after it, and the
    # submitted query keeps the lesson's tab, as the app's route needs.
    tab("Predict").click()
    expect(page).to_have_url(url("predict.html"))
    check = page.get_by_role("button", name="Check answer")
    check.click()
    expect(page).to_have_url(url("predict.html"))
    page.locator('#prediction input[type="radio"][value="1"]').check()
    submit_and_wait(page, check)
    expect(page.locator('[data-feedback-for="1"]')).to_be_visible()
    expect(page.locator('[data-feedback-for="1"]')).to_contain_text("bypasses the proxy")
    facts["predictionFeedback"] = page.locator(".ls-feedback .wb-note:visible").count() == 1
    keeps_tab = "tab=predict" in urlparse(page.url).query
    prediction_code = reveal_code(page.locator('[data-feedback-for="1"]'))
    expect(prediction_code).to_contain_text("Proposed test fragment")
    expect(prediction_code.get_by_role("link", name="WorkbenchService.java · 91–96")).to_be_visible()
    page.screenshot(path=PREVIEWS / "predict-code-desktop.png")

    tab("Compare").click()
    steps = page.locator(".ls-step")
    facts["comparisonSteps"] = steps.evaluate_all("(items) => items.filter((step) => step.querySelectorAll('.ls-track').length === 2).length")
    diverges = page.locator(".ls-step-diverges")
    expect(diverges).to_have_count(1)
    facts["divergesAt"] = int(diverges.get_attribute("id").split("-")[1])
    opened_lanes = 0
    for lane in page.locator(".ls-step .ls-track").all():
        reveal = reveal_code(lane)
        expect(reveal.locator("figure[data-code-evidence]").first).to_be_visible()
        opened_lanes += 1
        reveal.locator("summary").press("Enter")
    facts["compareCodeLanes"] = opened_lanes
    actual = reveal_code(diverges.locator(".ls-track").first)
    proposed = reveal_code(diverges.locator(".ls-track").last)
    expect(actual).to_contain_text("Pinned source")
    expect(proposed).to_contain_text("Hypothetical refactor")
    expect(proposed.locator("pre")).to_contain_text("this.claimSubmission")
    expect(proposed.get_by_role("link")).to_have_count(0)
    facts["separateComparisonProvenance"] = True
    profiles = page.locator("section").filter(has=page.get_by_role("heading", name="Connection settings change what this test proves", exact=True))
    facts["connectionProfiles"] = profiles.locator("dt").count()
    schedules = page.locator('details[name="failure-window"]')
    facts["failureSchedules"] = schedules.count()
    schedules.last.locator(":scope > summary").click()
    expect(schedules.last.get_by_text("What to record", exact=True)).to_be_visible()
    reveal_code(schedules.last)
    diverges.scroll_into_view_if_needed()
    page.screenshot(path=PREVIEWS / "compare-desktop.png", full_page=True)

    tab("Explain").click()
    draft = page.locator("#recall-notes")
    expect(draft).to_be_editable()
    draft.fill("The second caller observes the committed claim.")
    page.get_by_text("Review criteria", exact=True).click()
    reveal_code(page.locator("section").filter(has=page.get_by_role("heading", name="Explain from memory")))
    expect(draft).to_have_value("The second caller observes the committed claim.")
    expect(page).to_have_url(url("explain.html"))
    facts["codeRevealPreservesDraft"] = True
    expect(page.locator(".ls-page")).to_contain_text("Your draft stays on this page until you leave.")

    tab("Check").click()
    page.locator('#assessment input[type="radio"][value="2"]').check()
    submit_and_wait(page, page.get_by_role("button", name="Check answer"))
    expect(page.locator('[data-feedback-for="2"]')).to_contain_text("stays uncertain")
    facts["assessmentFeedback"] = True
    facts["exerciseKeepsTab"] = keeps_tab and "tab=check" in urlparse(page.url).query
    evidence = page.locator("section").filter(has=page.get_by_role("heading", name="What do the existing tests cover?", exact=True))
    citations = evidence.locator('.ls-sources a[href^="source/"][href*=".java.html#L"]')
    facts["pinnedTestLimits"] = citations.count()
    citations.filter(has_text="ConsumerPersistenceTest").click()
    expect(page).to_have_url(url("source/ConsumerPersistenceTest.java.html") + "#L140")
    expect(page.locator("#L140:target")).to_be_in_viewport()
    page.get_by_role("link", name="Back to Check").click()
    expect(page).to_have_url(url("assessment.html"))
    facts["pinnedTestLine"] = True

    revealed_answers = 0
    for filename, form_id in [("predict.html", "prediction"), ("assessment.html", "assessment")]:
        page.goto(url(filename))
        form = page.locator(f"#{form_id}")
        for choice in ("0", "1", "2"):
            form.locator(f'input[type="radio"][value="{choice}"]').check()
            submit_and_wait(page, form.get_by_role("button", name="Check answer"))
            selected = form.locator(f'[data-feedback-for="{choice}"]')
            code = reveal_code(selected)
            expect(form.locator("[data-feedback-for]:visible")).to_have_count(1)
            if form_id == "assessment" and choice == "2":
                test_link = code.get_by_role("link", name="HostGatewayTest.java · 60–69")
                test_link.click()
                expect(page.locator("#L60:target")).to_be_in_viewport()
                page.go_back()
                expect(selected).to_be_visible()
                facts["revealedCodeStaysInStudio"] = True
            revealed_answers += 1
    facts["answerCodeReveals"] = revealed_answers

    page.get_by_role("link", name="Practice with incident cases").click()
    cases = page.locator('details[name="case"]')
    facts["incidentCases"] = cases.count()
    for index in range(facts["incidentCases"]):
        case = page.locator('details[name="case"]').nth(index)
        if case.get_attribute("open") is None:
            case.locator(":scope > summary").click()
        expect(case.locator("a[href^='https://']").first).to_be_visible()
        case.get_by_role("radio").nth(index).check()
        submit_and_wait(page, case.get_by_role("button", name="Check answer"))
        answered = page.locator('details[name="case"]').nth(index)
        expect(answered).to_have_attribute("open", "")
        expect(answered.locator(".ls-feedback .wb-note:visible")).to_contain_text("Correct.")
    facts["distinctIncidentFeedback"] = True

    page.get_by_role("link", name="Open the modernization lab").click()
    facts["modernizationOptions"] = page.locator('details[name="alternative"]').count()
    facts["qualificationGates"] = page.locator('details[name="gate"]').count()
    for alternative in page.locator('details[name="alternative"]').all():
        alternative.locator("summary").click()
        expect(alternative.get_by_text("When to pause", exact=True)).to_be_visible()

    page.get_by_role("link", name="Review the proposal").click()
    page.get_by_text("Read the capstone assignment", exact=True).click()
    facts["capstoneArtifacts"] = page.locator(".ls-assignment > li:visible").count()
    page.get_by_text("Read the capstone assignment", exact=True).click()
    checks = page.get_by_role("checkbox")
    facts["reviewDimensions"] = checks.count()
    for box in checks.all():
        box.check()
    # The count sits beside the coverage-only note and never replaces it; all marked is only all marked.
    note = page.locator(".ls-review-status")
    count = page.locator("[data-review-status]")
    expect(count).to_have_text("All 8 dimensions marked.")
    expect(note).to_contain_text("doesn’t save or grade your selections")
    submit_and_wait(page, page.get_by_role("button", name="Check coverage"))
    expect(page.get_by_role("checkbox").first).to_be_checked()
    expect(count).to_have_text("All 8 dimensions marked.")
    with page.expect_navigation():
        page.get_by_role("link", name="Clear", exact=True).click()
    expect(page.get_by_role("checkbox").first).not_to_be_checked()
    expect(count).to_have_text("")
    expect(note).to_contain_text("doesn’t save or grade your selections")
    facts["reviewCoverageOnly"] = "ready" not in note.inner_text().lower()

    # Forms that work without a script: GET, with a visible submit button.
    forms = 0
    for filename in files:
        page.goto(url(filename))
        forms += page.locator('form[method="get"]').evaluate_all(
            "(all) => all.filter((form) => form.querySelector('button[type=submit]:not([hidden])')).length")
    facts["formsWithoutScript"] = forms
    page.close()

    page = watch(browser.new_page(viewport={"width": 390, "height": 844}, reduced_motion="reduce"))
    page.goto(url("workbench.html"))
    page.screenshot(path=PREVIEWS / "catalog-mobile.png")
    page.get_by_role("link", name="Open navigation").click()
    expect(page.get_by_role("link", name="Close navigation")).to_be_visible()
    page.locator(".wb-ls-side").get_by_role("link", name="Spring Bootcamp").click()
    expect(page).to_have_url(url("course.html"))
    facts["mobileDrawer"] = True
    page.get_by_role("link", name="Open lesson 04.2").click()
    term = page.get_by_role("link", name="Inspect @Transactional", exact=True)
    term.scroll_into_view_if_needed()
    term.click()
    expect(page.locator("#symbol-transactional")).to_be_in_viewport()
    facts["mobileInspector"] = True
    # The card stays at the bottom of the view and the line the learner tapped is still in front of them: in the
    # viewport and not under the card (what the browser draws at the term's centre is the term).
    facts["mobileInspectorKeepsLine"] = term.evaluate("""(el) => {
      const r = el.getBoundingClientRect();
      const hit = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2);
      return r.top >= 0 && r.bottom <= innerHeight && (hit === el || el.contains(hit));
    }""")
    page.screenshot(path=PREVIEWS / "lesson-mobile.png")
    page.goto(url("compare.html"))
    page.screenshot(path=PREVIEWS / "compare-mobile.png")
    page.close()

    page = watch(browser.new_page(java_script_enabled=False, viewport={"width": 390, "height": 844}, reduced_motion="reduce"))
    styled = 0
    for filename in files:
        page.goto(url(filename))
        styled += page.locator("[style]").count() == 0
    facts["noInlineStyles"] = styled
    # Without a script every lesson tab is its own Tab stop: Tab from the open tab reaches the next one.
    page.goto(url("lesson.html"))
    page.locator(".ls-tabs .wbm-tab").first.focus()
    reached = 1
    for _ in range(len(LESSON_TABS) - 1):
        page.keyboard.press("Tab")
        reached += page.evaluate("() => document.activeElement.matches('.ls-tabs .wbm-tab')")
    facts["lessonTabsReachable"] = reached
    page.goto(url("workbench.html"))
    page.get_by_role("link", name="Open navigation").click()
    page.locator(".wb-ls-side").get_by_role("link", name="Spring Bootcamp").click()
    page.get_by_role("link", name="Open lesson 04.2").click()
    page.get_by_role("link", name="Read full source").click()
    expect(page.locator("#L34:target")).to_be_in_viewport()
    facts["sourceWithoutJavaScript"] = page.locator("#wb-view").evaluate("(el) => el.scrollWidth === el.clientWidth")
    page.screenshot(path=PREVIEWS / "source-mobile.png")
    page.get_by_role("link", name="Back to lesson").click()
    page.get_by_role("link", name="Inspect @Transactional", exact=True).click()
    expect(page.locator("#symbol-transactional")).to_be_visible()
    page.locator(".ls-tabs").get_by_role("link", name="Compare", exact=True).click()
    facts["fallbackSteps"] = page.locator(".ls-step:visible").count()
    opened = 0
    for filename, parent in [
        ("compare.html", None),
        ("predict.html", "Read the reasoning"),
        ("explain.html", "Review criteria"),
        ("assessment.html", "Read the reasoning"),
    ]:
        page.goto(url(filename))
        if parent:
            page.get_by_text(parent, exact=True).click()
        target = page.locator(".ls-code-reveal:visible").first
        target.locator("summary").press("Enter")
        expect(target.locator("pre").first).to_be_visible()
        assert page.locator("#wb-view").evaluate("(el) => el.scrollWidth === el.clientWidth")
        opened += 1
    facts["codeRevealsWithoutJavaScript"] = opened
    page.goto(url("source/WorkbenchService.java.html") + "#L80")
    page.get_by_role("link", name="Analyze code", exact=True).click()
    page.get_by_role("navigation", name="Analysis views").get_by_role("link", name="Refactor").press("Enter")
    expect(page.locator("#refactor:target")).to_be_visible()
    reveal_code(page.locator('#refactor [data-analysis-item="private-helper"]'))
    assert page.locator("#wb-view").evaluate("(el) => el.scrollWidth === el.clientWidth")
    page.screenshot(path=PREVIEWS / "analysis-mobile.png")
    facts["analysisWithoutJavaScript"] = True
    facts["withoutJavaScript"] = True
    page.close()

    facts.update(browserErrors=errors, failedRequests=failures, automaticRemoteRequests=remote_calls)
    return facts


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--browser", help="Path to a Chromium browser executable")
    args = parser.parse_args()
    PREVIEWS.mkdir(exist_ok=True)
    with sync_playwright() as playwright:
        browser = playwright.chromium.launch(executable_path=args.browser)
        result = verify(browser)
        browser.close()
    output = PREVIEWS / "observed.json"
    output.write_text(json.dumps(result, indent=2) + "\n", encoding="utf-8")
    schema = json.loads((DESIGN / "contracts" / "studio-observed.draft.schema.json").read_text(encoding="utf-8"))
    Draft202012Validator(schema).validate(result)
    print(output)
