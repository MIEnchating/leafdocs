import { expect, test } from "@playwright/test";
import { themeStorageKey } from "../src/lib/themes";

test("keyboard search is immediate and returns focus on Escape", async ({ page }) => {
  await page.goto("/");
  const trigger = page.getByRole("button", { name: /搜索文档/ });
  await expect(trigger).toBeEnabled();
  await trigger.focus();
  await page.keyboard.press("Control+k");
  const search = page.getByRole("dialog", { name: "搜索文档", exact: true });
  await expect(search).toBeVisible();
  await expect(search).toHaveAttribute("data-instant", "true");
  await expect(page.getByRole("textbox", { name: "搜索文档" })).toBeFocused();
  await page.keyboard.press("Escape");
  await expect(search).not.toBeVisible();
  await expect(trigger).toBeFocused();
  await expect.poll(() => page.evaluate(() => document.documentElement.style.overflow)).toBe("");
});

test("search retries in place and opens highlighted results with the keyboard", async ({ page }) => {
  let searches = 0;
  await page.route("**/api/search?*", route => {
    searches++;
    return searches === 1 ? route.fulfill({ status: 503 }) : route.fulfill({
      json: [
        { id: "first", title: "首次 API 请求", slug: "first-request", excerpt: "检查 API 请求" },
        { id: "second", title: "接入 API 渠道", slug: "channels", excerpt: "配置 API 渠道" },
      ],
    });
  });
  await page.goto("/");
  await page.getByRole("button", { name: /搜索文档/ }).click();
  const search = page.getByRole("dialog", { name: "搜索文档" });
  const input = search.getByRole("textbox", { name: "搜索文档" });
  await input.fill("api");
  await search.getByRole("button", { name: "重试" }).click();
  await expect(input).toBeFocused();
  const results = search.getByRole("link");
  await expect(results).toHaveCount(2);
  await expect(results.first().locator("mark").first()).toHaveText("API");
  await input.press("ArrowDown");
  await expect(results.first()).toBeFocused();
  await page.keyboard.press("ArrowUp");
  await expect(input).toBeFocused();
  await input.press("ArrowUp");
  await expect(results.last()).toBeFocused();
  await page.keyboard.press("Enter");
  await expect(page).toHaveURL(/\/docs\/channels$/);
  await expect(search).not.toBeVisible();
  await expect(page.getByRole("main")).toBeFocused();
});

test("dragging from the search field does not dismiss the dialog", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto("/");
  await page.getByRole("button", { name: /搜索文档/ }).click();
  const search = page.getByRole("dialog", { name: "搜索文档" });
  const field = await search.getByRole("textbox").boundingBox();
  await page.mouse.move(field!.x + 5, field!.y + field!.height / 2);
  await page.mouse.down();
  await page.mouse.move(5, 5);
  await page.mouse.up();
  await expect(search).toBeVisible();
  await page.mouse.click(5, 5);
  await expect(search).not.toBeVisible();
});

test("mobile navigation traps focus, closes on navigation and releases the page", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/");
  const trigger = page.getByRole("button", { name: "打开文档目录" });
  await trigger.click();
  const menu = page.getByRole("dialog", { name: "浏览文档目录" });
  await expect(menu).toBeVisible();
  await menu.getByRole("link", { name: "进入文档工作台" }).focus();
  await page.keyboard.press("Tab");
  expect(await page.evaluate(() => document.activeElement?.closest("dialog")?.getAttribute("aria-label"))).toBe("浏览文档目录");
  await menu.locator('a[href^="/docs/"]').first().click();
  await expect(page).toHaveURL(/\/docs\//);
  await expect(menu).not.toBeVisible();
  await expect(trigger).toHaveAttribute("aria-expanded", "false");
  await expect.poll(() => page.evaluate(() => document.documentElement.style.overflow)).toBe("");
});

test("mobile to desktop breakpoint closes the modal", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/");
  await page.getByRole("button", { name: "打开文档目录" }).click();
  await expect(page.getByRole("dialog", { name: "浏览文档目录" })).toBeVisible();
  await page.setViewportSize({ width: 1280, height: 900 });
  await expect(page.getByRole("dialog", { name: "浏览文档目录" })).not.toBeVisible();
  await expect.poll(() => page.evaluate(() => document.documentElement.style.overflow)).toBe("");
});

test("theme dialog survives repeated open and close and honors reduced motion", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto("/");
  const trigger = page.getByRole("button", { name: "切换主题" });
  const panel = page.getByRole("dialog", { name: "主题选择" });
  for (let i = 0; i < 3; i++) {
    await trigger.click();
    await expect(panel).toBeVisible();
    expect(await panel.evaluate(element => getComputedStyle(element).transitionDuration)).toBe("0s");
    await page.keyboard.press("Escape");
    await expect(trigger).toBeFocused();
  }
  await trigger.click();
  const options = panel.getByRole("group", { name: "网站主题" });
  await expect(options.getByRole("button")).toHaveText(["浅色", "深色"]);
  await expect(panel.getByRole("button")).toHaveCount(3);
  await options.getByRole("button", { name: "深色", exact: true }).click();
  await expect(options.getByRole("button", { name: "深色", exact: true })).toHaveAttribute("aria-pressed", "true");
  await expect(page.locator("html")).toHaveAttribute("data-theme", "graphite");
  await page.reload();
  await expect(page.locator("html")).toHaveAttribute("data-theme", "graphite");
  await expect(page.locator(".library-header")).toBeVisible();
});

test("old site themes map to light or dark and code follows the page", async ({ page }) => {
  await page.goto("/docs/first-request");
  await expect(page.getByRole("button", { name: "切换主题" })).toBeEnabled();
  for (const [oldTheme, oldCode, siteTheme, background] of [
    ["pine", "paper", "graphite", "rgb(31, 31, 31)"],
    ["linen", "forest", "paper", "rgb(255, 255, 255)"],
  ]) {
    await page.evaluate(({ key, oldTheme, oldCode }) => {
      localStorage.setItem(key, oldTheme);
      localStorage.setItem("new-api-code-theme", oldCode);
    }, { key: themeStorageKey, oldTheme, oldCode });
    await page.reload();
    await expect(page.locator("html")).toHaveAttribute("data-theme", siteTheme);
    await expect(page.locator(".code-block-modern").first()).toHaveCSS("background-color", background);
    await expect.poll(() => page.evaluate(key => localStorage.getItem(key), themeStorageKey)).toBe(siteTheme);
  }
});

test("landing content and guide links remain available without JavaScript", async ({ browser, baseURL }) => {
  const context = await browser.newContext({ javaScriptEnabled: false });
  const page = await context.newPage();
  await page.goto(baseURL!);
  await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
  const index = page.locator(".library-document");
  const directory = page.locator(".public-sidebar .document-nav .sidebar-link");
  await expect(index.first()).toBeVisible();
  expect(await index.evaluateAll(links => links.map(link => link.getAttribute("href")))).toEqual(
    await directory.evaluateAll(links => links.map(link => link.getAttribute("href"))),
  );
  await index.first().click();
  await expect(page).toHaveURL(/\/docs\//);
  await context.close();
});
