import os
import tempfile

from playwright.sync_api import sync_playwright


BASE_URL = "http://localhost:3000"
ACCESS_PASSWORD = "Test-VoiceLab-2026!"


def assert_no_horizontal_overflow(page) -> None:
    overflow = page.evaluate("document.documentElement.scrollWidth > document.documentElement.clientWidth")
    assert not overflow, "頁面出現水平溢位"


def login(page) -> None:
    page.get_by_label("存取密碼").fill(ACCESS_PASSWORD)
    page.get_by_role("button", name="進入實驗室").click()
    page.get_by_text("安全連線完成，可以開始配音。").wait_for()


def main() -> None:
    with sync_playwright() as playwright:
        browser = playwright.chromium.launch(headless=True)

        desktop = browser.new_context(viewport={"width": 1440, "height": 900})
        page = desktop.new_page()
        page.set_default_timeout(60_000)
        console_errors = []
        page.on(
            "console",
            lambda message: console_errors.append(message.text)
            if message.type == "error" and "status of 401" not in message.text
            else None,
        )
        page.goto(BASE_URL, wait_until="domcontentloaded", timeout=60_000)
        page.wait_for_load_state("networkidle")

        assert page.get_by_role("heading", name="配音實驗室", exact=True).is_visible()
        assert page.get_by_role("button", name="進入實驗室").is_disabled()
        page.get_by_label("存取密碼").fill("wrong-password")
        page.get_by_role("button", name="進入實驗室").click()
        login_error = page.locator(".err[role='alert']")
        login_error.wait_for()
        assert login_error.inner_text().strip()

        login(page)
        assert page.get_by_role("button", name="建立聲音模型").is_visible()
        assert page.get_by_role("button", name="生成語音").is_visible()
        page.get_by_role("button", name="開心 [happy]").click()
        assert "[happy]" in page.locator("textarea").input_value()
        assert_no_horizontal_overflow(page)
        page.screenshot(path=os.path.join(tempfile.gettempdir(), "voicelab-desktop.png"), full_page=True)

        page.get_by_role("button", name="登出").click()
        page.get_by_label("存取密碼").wait_for()
        desktop.close()

        mobile = browser.new_context(viewport={"width": 390, "height": 844})
        mobile_page = mobile.new_page()
        mobile_page.set_default_timeout(60_000)
        mobile_page.goto(BASE_URL, wait_until="domcontentloaded", timeout=60_000)
        mobile_page.wait_for_load_state("networkidle")
        login(mobile_page)
        assert mobile_page.get_by_role("button", name="建立聲音模型").is_visible()
        assert mobile_page.get_by_role("button", name="生成語音").is_visible()
        assert_no_horizontal_overflow(mobile_page)
        mobile_page.screenshot(path=os.path.join(tempfile.gettempdir(), "voicelab-mobile.png"), full_page=True)
        mobile.close()

        browser.close()
        assert not console_errors, f"瀏覽器 Console 錯誤：{console_errors}"


if __name__ == "__main__":
    main()
