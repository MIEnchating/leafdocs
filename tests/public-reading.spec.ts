import { expect, test } from "@playwright/test";
import { themeStorageKey } from "../src/lib/themes";

test.use({ viewport: { width: 1440, height: 900 }, reducedMotion: "reduce", trace: "off", screenshot: "off" });

test("the public library adapts its card grid and keeps an explicit light preference", async ({ page }) => {
  await page.goto("/");
  const root = page.locator("html");
  await expect(root).toHaveAttribute("data-theme", "graphite");
  await expect(page.getByRole("main")).toHaveCSS("background-color", "rgb(8, 9, 10)");
  expect(await page.evaluate(key => localStorage.getItem(key), themeStorageKey)).toBeNull();

  const grid = page.locator(".library-list");
  for (const [width, columns] of [[1440, 4], [1050, 3], [680, 2], [320, 1]]) {
    await page.setViewportSize({ width, height: 800 });
    await expect.poll(() => grid.evaluate(el => getComputedStyle(el).gridTemplateColumns.split(" ").length)).toBe(columns);
    for (const selector of [".site-header", ".public-main"]) {
      expect(await page.locator(selector).evaluate(el => el.scrollWidth - el.clientWidth)).toBe(0);
    }
  }
  await page.getByRole("button", { name: "切换主题" }).click();
  await page.getByRole("button", { name: "浅色", exact: true }).click();
  await expect(root).toHaveAttribute("data-theme", "paper");
  await page.keyboard.press("Escape");
  await page.reload();
  await expect(root).toHaveAttribute("data-theme", "paper");
  await expect(page.getByRole("main")).toHaveCSS("background-color", "rgb(255, 255, 255)");
  await expect(page.getByRole("button", { name: "搜索文档…" })).toBeVisible();
  await page.getByRole("button", { name: "打开文档目录" }).click();
  const drawer = page.getByRole("dialog", { name: "浏览文档目录" });
  await expect(drawer.getByRole("link", { name: "进入文档工作台" })).toBeVisible();
  await drawer.getByRole("link", { name: "最近更新" }).click();
  await expect(drawer).not.toBeVisible();
  await expect(page.locator("#recent-updates")).toBeInViewport();
});

test("cards open the matching article, copy its anchor and navigate back to recent updates", async ({ page }) => {
  await page.addInitScript(() => {
    Object.defineProperty(navigator, "clipboard", {
      configurable: true,
      value: { writeText: async (value: string) => { document.documentElement.dataset.copiedUrl = value; } },
    });
  });
  await page.goto("/");
  await page.locator(".public-sidebar .directory-toggle").first().click();
  const card = page.locator('.library-document[href="/docs/first-request"]');
  const title = await card.getAttribute("aria-label");
  await card.click();
  await expect(page.getByRole("heading", { level: 1 })).toHaveText(title!);
  const breadcrumb = page.getByRole("navigation", { name: "面包屑" });
  await expect(breadcrumb.getByRole("link")).toHaveAttribute("href", "/docs/getting-started");
  await expect(breadcrumb.locator('[aria-current="page"]')).toHaveText(title!);
  await expect(page.locator('.document-nav:visible [aria-current="page"]')).toHaveText(title!);
  await page.getByRole("navigation", { name: "本页内容" }).getByRole("link").first().click();
  await expect(page).toHaveURL(/\/docs\/first-request#.+/);
  await page.setViewportSize({ width: 375, height: 720 });
  const copy = page.getByRole("button", { name: "复制文档链接" });
  await copy.click();
  await expect(copy.getByText("已复制")).toBeVisible();
  await expect(page.locator("html")).toHaveAttribute("data-copied-url", page.url());
  await page.setViewportSize({ width: 1440, height: 800 });
  const recent = page.getByRole("navigation", { name: "快捷导航" }).getByRole("link", { name: "最近更新" });
  await recent.click();
  await expect(page).toHaveURL(/\/#recent-updates$/);
  await expect(page.locator("#recent-updates")).toBeInViewport();
  const main = page.getByRole("main");
  await main.evaluate(el => el.scrollTop = 0);
  await recent.click();
  await expect(page.locator("#recent-updates")).toBeInViewport();
  const overview = page.getByRole("link", { name: "文档概览" });
  await overview.click();
  await expect(page).toHaveURL(/\/$/);
  await expect(page.locator(".library-header")).toBeInViewport();
  await main.evaluate(el => el.scrollTop = el.scrollHeight);
  await overview.click();
  await expect(page.locator(".library-header")).toBeInViewport();
});

test("a scrollable mobile directory reveals the current document and keeps search accessible", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 320 });
  await page.goto("/docs/lottery-center");
  await page.getByRole("button", { name: "打开文档目录" }).click();
  const drawer = page.getByRole("dialog", { name: "浏览文档目录" });
  const current = drawer.locator('.document-nav [aria-current="page"]');
  await expect(current).toHaveAttribute("href", "/docs/lottery-center");
  await expect(current).toBeInViewport({ ratio: 0.95 });
  await expect.poll(() => drawer.locator(".mobile-nav-content").evaluate(el => el.scrollTop)).toBeGreaterThan(0);
  const search = drawer.getByRole("button", { name: "搜索文档…" });
  await expect(search).toBeInViewport({ ratio: 0.95 });
  await search.click();
  await expect(drawer).not.toBeVisible();
  await expect(page.getByRole("textbox", { name: "搜索文档" })).toBeFocused();
  await page.keyboard.press("Escape");
  await expect(page.getByRole("dialog")).not.toBeVisible();
});

test("a missing document links home and keyboard search works as soon as the route changes", async ({ page }) => {
  await page.goto("/docs/unpublished-navigation-fixture");
  const breadcrumb = page.getByRole("navigation", { name: "面包屑" });
  await expect(breadcrumb.getByRole("link", { name: "首页" })).toHaveAttribute("href", "/");
  await expect(breadcrumb.locator('[aria-current="page"]')).toHaveCount(0);
  await page.getByRole("link", { name: "回到文档首页" }).click();
  await page.waitForURL("/");
  await page.keyboard.press("Control+k");
  await expect(page.getByRole("textbox", { name: "搜索文档" })).toBeFocused();
});

test("home cards and descriptions use only the published snapshot", async ({ page, request, baseURL }) => {
  const headers = { Origin: baseURL! };
  const login = await request.post("/api/auth/login", { headers, data: { email: process.env.ADMIN_EMAIL, password: process.env.ADMIN_PASSWORD } });
  expect(login.ok()).toBe(true);
  const title = "发布快照 " + "LongTitle".repeat(16);
  const created = await request.post("/api/documents", { headers, data: { title } });
  expect(created.status()).toBe(201);
  const doc = await created.json();
  const path = `/api/documents/${doc.id}`;
  const content = (value: string) => [{ type: "paragraph", content: [{ type: "text", text: value }] }];
  try {
    const saved = await request.patch(path, { headers, data: { version: doc.version, content: content("这段公开说明可以在首页卡片中阅读。") } });
    expect(saved.ok()).toBe(true);
    const published = await request.post(path + "/publish", { headers, data: { version: (await saved.json()).version } });
    expect(published.ok()).toBe(true);
    const changed = await request.patch(path, { headers, data: {
      version: (await published.json()).version, title: "仅限草稿的标题", content: content("仅限草稿的内容"),
    } });
    expect(changed.ok()).toBe(true);
    await page.goto("/");
    const card = page.locator(`.library-document[href="/docs/${doc.slug}"]`);
    await expect(card).toHaveAccessibleName(title);
    await expect(card).toContainText("这段公开说明可以在首页卡片中阅读。");
    await expect(page.locator("body")).not.toContainText("仅限草稿");
    await page.setViewportSize({ width: 320, height: 640 });
    expect(await page.locator(".public-main").evaluate(el => el.scrollWidth - el.clientWidth)).toBe(0);
    await card.click();
    await expect(page.getByRole("heading", { level: 1 })).toHaveText(title);
    expect(await page.locator(".public-main").evaluate(el => el.scrollWidth - el.clientWidth)).toBe(0);
    expect((await request.post(path + "/unpublish", { headers })).ok()).toBe(true);
    await page.goto("/");
    await expect(card).toHaveCount(0);
    await expect(page.locator("body")).not.toContainText("这段公开说明可以在首页卡片中阅读。");
  } finally {
    await request.delete(path, { headers });
  }
});
