import { expect, test } from "@playwright/test";
import { themeStorageKey } from "../src/lib/themes";

test.use({ viewport: { width: 1440, height: 900 }, reducedMotion: "reduce", trace: "off", screenshot: "off" });

test("root and old index bookmarks open the first published article", async ({ page }) => {
  for (const path of ["/", "/?sort=recent#recent-updates"]) {
    await page.goto(path);
    await expect(page).toHaveURL(/\/docs\/getting-started(?:#.*)?$/);
    await expect(page.locator(".reader-header h1")).toHaveText("开始使用 New API");
    await expect(page.locator(".public-sidebar .sidebar-link").first()).toHaveAttribute("aria-current", "page");
    await expect(page.getByText(/文档概览|最近更新/)).toHaveCount(0);
  }
  const root = page.locator("html");
  await expect(root).toHaveAttribute("data-theme", "paper");
  expect(await page.evaluate(key => localStorage.getItem(key), themeStorageKey)).toBeNull();
  await page.getByRole("button", { name: "切换主题" }).click();
  await page.getByRole("button", { name: "深色", exact: true }).click();
  await expect(root).toHaveAttribute("data-theme", "graphite");
  await page.goto("/");
  await expect(root).toHaveAttribute("data-theme", "graphite");
  for (const width of [1440, 1050, 680, 320]) {
    await page.setViewportSize({ width, height: 800 });
    for (const selector of [".site-header", ".public-main"]) {
      expect(await page.locator(selector).evaluate(el => el.scrollWidth - el.clientWidth)).toBe(0);
    }
  }
});

test("articles retain section navigation without a copy link in the header", async ({ page }) => {
  await page.goto("/");
  const card = page.locator('.public-sidebar .sidebar-link[href="/docs/first-request"]');
  const title = await card.getAttribute("title");
  await card.click();
  await expect(page.getByRole("heading", { level: 1 })).toHaveText(title!);
  const breadcrumb = page.getByRole("navigation", { name: "面包屑" });
  await expect(breadcrumb.getByRole("link")).toHaveAttribute("href", "/docs/getting-started");
  await expect(breadcrumb.locator('[aria-current="page"]')).toHaveText(title!);
  await expect(page.locator('.document-nav:visible [aria-current="page"]')).toHaveText(title!);
  await page.getByRole("navigation", { name: "本页内容" }).getByRole("link").first().click();
  await expect(page).toHaveURL(/\/docs\/first-request#.+/);
  const copy = page.locator(".site-header").getByRole("button", { name: /复制.*链接/, includeHidden: true });
  await expect(copy).toHaveCount(0);
  await page.setViewportSize({ width: 375, height: 720 });
  await expect(copy).toHaveCount(0);
  await expect(page.getByRole("button", { name: "打开文档目录" })).toBeVisible();
  await page.setViewportSize({ width: 1440, height: 800 });
  await page.locator(".header-brand .brand").click();
  await expect(page).toHaveURL(/\/docs\/getting-started$/);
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
  await page.waitForURL("/docs/getting-started");
  await page.keyboard.press("Control+k");
  await expect(page.getByRole("textbox", { name: "搜索文档" })).toBeFocused();
});

test("directory and article use only the published snapshot", async ({ page, request, baseURL }) => {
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
    const saved = await request.patch(path, { headers, data: { version: doc.version, content: content("这段公开说明可以在正文中阅读。") } });
    expect(saved.ok()).toBe(true);
    const published = await request.post(path + "/publish", { headers, data: { version: (await saved.json()).version } });
    expect(published.ok()).toBe(true);
    const changed = await request.patch(path, { headers, data: {
      version: (await published.json()).version, title: "仅限草稿的标题", content: content("仅限草稿的内容"),
    } });
    expect(changed.ok()).toBe(true);
    await page.goto("/");
    const card = page.locator(`.public-sidebar .sidebar-link[href="/docs/${doc.slug}"]`);
    await expect(card).toHaveAccessibleName(title);
    await card.click();
    await expect(page.locator(".document-content")).toContainText("这段公开说明可以在正文中阅读。");
    await expect(page.locator("body")).not.toContainText("仅限草稿");
    await page.setViewportSize({ width: 320, height: 640 });
    expect(await page.locator(".public-main").evaluate(el => el.scrollWidth - el.clientWidth)).toBe(0);
    await expect(page.getByRole("heading", { level: 1 })).toHaveText(title);
    expect(await page.locator(".public-main").evaluate(el => el.scrollWidth - el.clientWidth)).toBe(0);
    expect((await request.post(path + "/unpublish", { headers })).ok()).toBe(true);
    await page.goto("/");
    await expect(card).toHaveCount(0);
    await expect(page.locator("body")).not.toContainText("这段公开说明可以在正文中阅读。");
  } finally {
    await request.delete(path, { headers });
  }
});
