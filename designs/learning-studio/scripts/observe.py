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
PREVIEWS = DESIGN / "preview-v0.4"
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


def verify(browser):
    view = json.loads((DESIGN / "studio-view.json").read_text(encoding="utf-8"))
    files = [screen["file"] for screen in view["screens"]]
    errors, remote_calls, failures = [], [], []
    facts = {}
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
                    if href and href.split("#")[0].split("?")[0].endswith(".html"):
                        assert (DESIGN / unquote(urlparse(href).path)).is_file(), href
        facts[device] = {"screensInWorkbench": rendered, "screensWithoutPageOverflow": fits}
        page.close()

    page = watch(browser.new_page(viewport={"width": 1440, "height": 1000}, reduced_motion="reduce"))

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
    page.locator(".ls-project-entry .wb-proj-card").click()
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
      row.querySelector('a[href*="/blob/"]') && row.textContent.includes('Principal pressure') && row.textContent.includes('Evidence'))""")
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
    symbol = page.get_by_role("link", name="Inspect @Transactional", exact=True)
    symbol.press("Enter")
    card = page.locator("#symbol-transactional")
    expect(card).to_be_focused()
    expect(card).to_contain_text("eligible external call")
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
    page.get_by_role("radio", name="No. The self-call bypasses the proxy, so the annotation starts nothing.").check()
    submit_and_wait(page, check)
    expect(page.locator('[data-feedback-for="1"]')).to_be_visible()
    expect(page.locator('[data-feedback-for="1"]')).to_contain_text("bypasses the proxy")
    facts["predictionFeedback"] = page.locator(".ls-feedback .wb-note:visible").count() == 1
    keeps_tab = "tab=predict" in urlparse(page.url).query

    tab("Compare").click()
    steps = page.locator(".ls-step")
    facts["comparisonSteps"] = steps.evaluate_all("(items) => items.filter((step) => step.querySelectorAll('.ls-track').length === 2).length")
    diverges = page.locator(".ls-step-diverges")
    expect(diverges).to_have_count(1)
    facts["divergesAt"] = int(diverges.get_attribute("id").split("-")[1])
    page.screenshot(path=PREVIEWS / "compare-desktop.png", full_page=True)

    tab("Explain").click()
    expect(page.get_by_label("Where does the commit happen, and what if the remote response never arrives?")).to_be_editable()
    expect(page.locator(".ls-page")).to_contain_text("Not kept")

    tab("Check").click()
    page.get_by_role("radio", name="A local rollback reverses the remote effect.").check()
    submit_and_wait(page, page.get_by_role("button", name="Check answer"))
    expect(page.locator('[data-feedback-for="2"]')).to_contain_text("stays uncertain")
    facts["assessmentFeedback"] = True
    facts["exerciseKeepsTab"] = keeps_tab and "tab=check" in urlparse(page.url).query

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
        expect(alternative.get_by_text("Hold condition", exact=True)).to_be_visible()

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
    expect(note).to_contain_text("records nothing and grades nothing")
    submit_and_wait(page, page.get_by_role("button", name="Check coverage"))
    expect(page.get_by_role("checkbox").first).to_be_checked()
    expect(count).to_have_text("All 8 dimensions marked.")
    with page.expect_navigation():
        page.get_by_role("link", name="Clear", exact=True).click()
    expect(page.get_by_role("checkbox").first).not_to_be_checked()
    expect(count).to_have_text("")
    expect(note).to_contain_text("records nothing and grades nothing")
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
    page.locator(".ls-side-tree").get_by_role("link", name="Spring Bootcamp").click()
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
    page.locator(".ls-side-tree").get_by_role("link", name="Spring Bootcamp").click()
    page.get_by_role("link", name="Open lesson 04.2").click()
    page.get_by_role("link", name="Inspect @Transactional", exact=True).click()
    expect(page.locator("#symbol-transactional")).to_be_visible()
    page.locator(".ls-tabs").get_by_role("link", name="Compare", exact=True).click()
    facts["fallbackSteps"] = page.locator(".ls-step:visible").count()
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
