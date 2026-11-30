import { expect, test } from "@playwright/test";

test.use({ viewport: { width: 1440, height: 720 }, reducedMotion: "reduce" });

test("outline follows reading position, anchors, bottom and document changes", async ({ page }) => {
  await page.goto("/docs/first-request");
  const outline = page.getByRole("navigation", { name: "本页内容" });
  await expect(page.locator(".public-sidebar .reader-outline")).toHaveCount(0);
  await expect(outline).toHaveCSS("position", "sticky");
  const reader = await page.locator(".reader-article").boundingBox();
  const directory = await outline.boundingBox();
  expect(directory!.x).toBeGreaterThan(reader!.x + reader!.width);
  await expect(outline).toHaveCSS("overflow-x", "hidden");
  expect(await outline.evaluate(element => element.scrollWidth - element.clientWidth)).toBe(0);
  const links = outline.getByRole("link");
  const active = outline.locator('[aria-current="location"]');
  await expect(active).toHaveCount(1);
  await expect(active).toHaveText(await links.first().innerText());
  await expect(page.locator(".page-breadcrumb,.article-header .eyebrow,.site-footer,.sidebar-bottom")).toHaveCount(0);
  await expect(page.getByRole("navigation", { name: "相邻文档" })).toBeVisible();
  await expect(page.getByText(/篇公开文档/)).toHaveCount(0);
  const secondHash = await links.nth(1).getAttribute("href");
  await page.evaluate(hash => {
    const heading = document.getElementById(decodeURIComponent(hash!.slice(1)))!;
    const main = document.querySelector<HTMLElement>(".public-main")!;
    main.scrollTo({ top: main.scrollTop + heading.getBoundingClientRect().top - main.getBoundingClientRect().top - 16, behavior: "instant" });
  }, secondHash);
  await expect(active).toHaveAttribute("href", secondHash!);
  await page.locator(".public-main").evaluate(el => el.scrollTo({ top: el.scrollHeight, behavior: "instant" }));
  await expect(active).toHaveText(await links.last().innerText());
  await links.first().click();
  await expect(active).toHaveText(await links.first().innerText());
  await expect.poll(() => outline.evaluate(element => element.getBoundingClientRect().top)).toBeGreaterThan(80);
  await links.nth(1).click();
  await page.reload();
  await expect(active).toHaveAttribute("href", secondHash!);
  await page.locator('.public-sidebar a[href="/docs/channels"]').click();
  await expect(page).toHaveURL(/\/docs\/channels$/);
  await expect(active).toHaveCount(1);
  await expect(active).toHaveText(await links.first().innerText());
});

test("outline anchors remain usable without JavaScript", async ({ browser, baseURL }) => {
  const context = await browser.newContext({ javaScriptEnabled: false, viewport: { width: 1440, height: 720 } });
  try {
    const page = await context.newPage();
    await page.goto(`${baseURL}/docs/first-request`);
    const link = page.getByRole("navigation", { name: "本页内容" }).getByRole("link").nth(1);
    const hash = await link.getAttribute("href");
    await link.click();
    expect(new URL(page.url()).hash).toBe(hash);
  } finally { await context.close(); }
});

test("the chapter outline uses the available reading width and stays outside mobile navigation", async ({ page }) => {
  await page.setViewportSize({ width: 980, height: 760 });
  await page.goto("/docs/first-request");
  const outline = page.locator(".reader-outline");
  const dropdown = page.locator(".mobile-outline");
  await expect(outline).toBeHidden();
  await expect(dropdown).toBeVisible();

  await page.getByRole("button", { name: "收起文档目录" }).click();
  await expect(outline).toBeVisible();
  await expect(dropdown).toBeHidden();

  await page.setViewportSize({ width: 390, height: 844 });
  await expect(dropdown).toBeVisible();
  await page.getByRole("button", { name: "打开文档目录" }).click();
  const menu = page.getByRole("dialog", { name: "浏览文档目录" });
  await expect(menu).toBeVisible();
  await expect(menu.getByText("本页内容", { exact: true })).toHaveCount(0);
  await menu.getByRole("button", { name: "关闭文档目录" }).click();
  await dropdown.locator("summary").click();
  const chapter = dropdown.getByRole("link").first();
  await expect(chapter).toBeVisible();
  const href = (await chapter.getAttribute("href"))!;
  await chapter.press("Enter");
  await expect(dropdown).not.toHaveAttribute("open", "");
  await expect.poll(() => new URL(page.url()).hash).toBe(href);
  await expect(page.locator(".reader-article [id]").filter({ hasText: "创建访问令牌" }).first()).toBeFocused();
});
