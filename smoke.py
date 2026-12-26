from playwright.sync_api import sync_playwright
import time

with sync_playwright() as pw:
    b = pw.chromium.launch(executable_path=__import__("os").getenv("CHROME"))
    p = b.new_page()
    p.set_default_timeout(10000)
    p.on("pageerror", lambda e: print(e))

    def go(path):
        p.goto(
            __import__("os").getenv("BASE_URL", "http://localhost:3001") + path,
            wait_until="networkidle",
        )

    def click(s):
        p.get_by_text(s, exact=True).first.click()

    def fill(n, v):
        p.locator("[name=" + n + "]").fill(v)

    def upload():
        p.locator("input[type=file]").set_input_files("frontend/public/0.webp")

    go("/")

    for w in [393, 768, 1440]:
        p.set_viewport_size({"width": w, "height": 900})

    click("Join now")
    fill("name", "Oleksii")
    fill("email", str(time.time()) + "@example.com")

    for n in ("password", "repeat"):
        fill(n, "example123")

    click("Create account")
    upload()
    click("Save")
    p.locator("header .compose").click()
    p.wait_for_url("**/create")
    p.locator("main form.composer").wait_for()

    assert not p.locator("dialog[open]").count()

    p.reload()
    p.locator("main form.composer").wait_for()

    for w, h in [(320, 850), (393, 1332), (768, 1147), (1440, 920)]:
        p.set_viewport_size({"width": w, "height": h})
        assert p.evaluate("document.documentElement.scrollWidth<=innerWidth")
        print(
            w,
            [
                list(map(round, p.locator("main " + x).bounding_box().values()))
                for x in [".upload", "input[name=title]", "textarea", ".submit"]
            ],
        )
        if __import__("os").getenv("SHOTS"):
            p.screenshot(path="/tmp/page%d.png" % w, full_page=True)

    fill("title", "Our test story")
    fill("date", "2026-10-12")
    fill("body", "A day by the lake. " * 12)
    upload()
    p.locator(".upload img").wait_for()
    click("Publish Article")
    p.wait_for_url("**/articles/*")
    p.get_by_text("12.10.2026", exact=False).wait_for()
    click("Save")
    click("My Profile")
    click("Saved Articles")
    p.get_by_text("Our test story").wait_for()
    p.get_by_label("Exit").click()
    click("Log out")
    p.wait_for_url("**/login")
    print("flow OK")

    for url in ["/", "/articles", "/articles/1", "/creators", "/register"]:
        go(url)
        for w in [320, 375, 768, 1440]:
            p.set_viewport_size({"width": w, "height": 900})
            assert p.evaluate("document.documentElement.scrollWidth<=innerWidth"), (
                url,
                w,
            )

    print("widths OK")
