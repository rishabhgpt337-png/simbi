"""Optional Chrome smoke test. Run python tests/browser.py against a running local server."""
import datetime
import json
import os
from playwright.sync_api import sync_playwright

with sync_playwright() as pw:
    browser = pw.chromium.launch(channel="chrome")
    page = browser.new_page(viewport={"width":390, "height":844})
    page.goto(os.environ.get("STUDY_URL","http://127.0.0.1:3000"))
    page.wait_for_load_state("networkidle")
    def click(label):
        page.get_by_text(label,exact=True).first.click()

    def fail_model(route):
        route.fulfill(status=400,content_type="application/json",
                      body=json.dumps({"error":"Qwen unavailable for this test."}))

    if page.locator(".slide-label").count():
        click("Continue")
    page.get_by_text("Paste text",exact=True).wait_for()
    page.route("**/api",fail_model)
    click("Paste text")
    page.locator("textarea").fill("Example input about a stationary book on a table. "*4)
    click("Build study kit")
    page.get_by_text("Qwen unavailable for this test.").wait_for()
    assert not page.get_by_text("New practice",exact=True).count()
    page.unroute("**/api")
    click("Open demo chapter")
    click("New practice")
    for expected in ["5 N right","Its velocity stays constant"]:
        click(expected)
        click("Next question")
    click("Weight and support are a third-law pair")
    click("View revision")
    click("Make a study plan")
    exam = datetime.date.today()+datetime.timedelta(days=5)
    page.locator('input[type=date]').fill(str(exam))
    page.get_by_text("Review · Normal force",exact=True).wait_for()
    page.get_by_text("Recheck · Normal force",exact=True).wait_for()
    click("Mark done")
    page.reload()
    if page.locator(".slide-label").count():
        click("Continue")
    page.get_by_text("Flashcards",exact=True).wait_for()
    page.locator("nav button").nth(1).click()
    page.get_by_text("Done",exact=True).wait_for()
    assert page.evaluate("document.documentElement.scrollWidth<=innerWidth")
    click("Try again")
    click("Its weight and the normal force balance")
    click("View revision")
    page.get_by_text("No unresolved mistakes.").wait_for()
    print("Passed: simulated failure, manual backup, deterministic grading, planner, reload, correct retry")
    browser.close()
