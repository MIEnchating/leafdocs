import { expect, test } from "@playwright/test";

test.use({ trace: "off", screenshot: "off", video: "off", reducedMotion: "no-preference" });

test("reading transitions preserve content and stop when reduced motion is enabled", async ({ page }) => {
  await page.addInitScript(() => {
    const animate = Element.prototype.animate;
    Element.prototype.animate = function (...args) {
      const result = animate.apply(this, args);
      if (this.hasAttribute("data-motion-region")) {
        this.setAttribute("data-motion-count", String(Number(this.getAttribute("data-motion-count")) + 1));
        const frames = result.effect instanceof KeyframeEffect ? result.effect.getKeyframes() : [];
        this.setAttribute("data-motion-start-opacity", String(frames?.[0]?.opacity));
        this.setAttribute("data-motion-duration", String(result.effect?.getTiming().duration));
        result.addEventListener("finish", () => this.setAttribute("data-motion-finished", "true"));
      }
      return result;
    };
  });
  await page.goto("/docs/getting-started");
  const region = page.locator("[data-motion-region]");
  await expect(page.getByRole("button", { name: "切换主题" })).toBeEnabled();
  await expect(region).not.toHaveAttribute("data-motion-count", /.+/);
  await page.locator(".public-sidebar a[href='/docs/channels']").click();
  await expect(page).toHaveURL(/\/docs\/channels$/);
  await expect(region).toHaveAttribute("data-motion-count", "1");
  await expect(region).toHaveAttribute("data-motion-start-opacity", "0.86");
  await expect(region).toHaveAttribute("data-motion-duration", "150");
  await expect(region).toHaveAttribute("data-motion-finished", "true");
  await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
  await expect(page.locator(".public-sidebar .sidebar-link.active")).toHaveCSS("box-shadow", "none");
  await page.emulateMedia({ reducedMotion: "reduce" });
  await expect.poll(() => region.evaluate(element => element.getAnimations().length)).toBe(0);
  await page.locator(".public-sidebar a[href='/docs/first-request']").click();
  await expect(page).toHaveURL(/\/docs\/first-request$/);
  await expect(region).toHaveAttribute("data-motion-count", "1");
  await expect(page.locator(".theme-trigger")).toHaveCSS("transition-duration", "0s");
});

test("desktop search, appearance and directory provide motion without disabled controls", async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 900 });
  await page.goto("/docs/getting-started");
  await expect(page.locator(".public-app button:disabled:visible")).toHaveCount(0);

  const directory = page.getByRole("navigation", { name: "文档目录", exact: true });
  const sidebar = page.locator(".public-sidebar");
  await sidebar.evaluate(node => node.addEventListener("transitionrun", event => {
    if (event instanceof TransitionEvent && event.propertyName === "transform" && event.target === node) {
      node.setAttribute("data-slide-started", "true");
    }
  }));
  await page.getByRole("button", { name: "收起文档目录" }).click();
  await expect(sidebar).toHaveAttribute("data-slide-started", "true");
  await expect(sidebar).toHaveCSS("visibility", "hidden");
  await expect(directory).toHaveCount(0);
  await page.getByRole("button", { name: "展开文档目录" }).click();
  await expect(directory).toBeVisible();

  for (const [button, dialog] of [["搜索文档…", "搜索文档"], ["切换主题", "主题选择"]]) {
    await page.getByRole("button", { name: button, exact: button !== "搜索文档…" }).click();
    const panel = page.getByRole("dialog", { name: dialog, exact: true });
    await expect(panel).toBeVisible();
    await expect(panel).toHaveCSS("animation-name", "surface-enter");
    await page.keyboard.press("Escape");
    await expect(panel).not.toBeVisible();
  }
});

test("mobile directory slides in from its edge and honors reduced motion", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 740 });
  await page.goto("/");
  const trigger = page.getByRole("button", { name: "打开文档目录" });
  const drawer = page.getByRole("dialog", { name: "浏览文档目录" });
  const element = page.locator(".mobile-nav-dialog");
  await element.evaluate(node => {
    node.addEventListener("animationstart", event => {
      if (event instanceof AnimationEvent && event.animationName === "surface-enter" && getComputedStyle(node).getPropertyValue("--surface-from").trim() === "translateX(-100%)") {
        node.setAttribute("data-slid-from-edge", "true");
      }
    });
  });
  await trigger.click();
  await expect(drawer).toBeVisible();
  await expect(drawer).toHaveAttribute("data-slid-from-edge", "true");
  await expect.poll(async () => (await drawer.boundingBox())?.x).toBe(0);
  expect((await drawer.boundingBox())?.height).toBe(740);
  await drawer.getByRole("button", { name: "关闭文档目录" }).click();
  await expect(drawer).not.toBeVisible();
  await expect(trigger).toBeFocused();
  await page.emulateMedia({ reducedMotion: "reduce" });
  await trigger.click();
  await expect(drawer).toBeVisible();
  await expect(drawer).toHaveCSS("transition-duration", "0s");
  await expect(drawer).toHaveCSS("animation-name", "none");
  expect((await drawer.boundingBox())?.x).toBe(0);
});

test("animated menus and collapsible settings preserve focus and editor state", async ({ page, context }) => {
  const headers = { Origin: process.env.APP_URL! };
  const login = await context.request.post("/api/auth/login", { headers, data: { email: process.env.ADMIN_EMAIL, password: process.env.ADMIN_PASSWORD } });
  expect(login.ok()).toBeTruthy();
  const response = await context.request.post("/api/documents", { headers, data: { title: `Motion check ${Date.now()}` } });
  expect(response.status()).toBe(201);
  const doc = await response.json();
  try {
    await page.goto(`/admin/${doc.id}`);
    await expect(page.locator(".bn-editor")).toBeVisible();
    await page.locator(".bn-editor").evaluate(element => element.setAttribute("data-instance-check", "original"));
    await page.getByRole("button", { name: "专注写作" }).click();
    await expect(page.locator(".admin-desktop-sidebar")).toBeHidden();
    await expect(page.locator(".editor-tools")).toBeHidden();
    await page.keyboard.press("Escape");
    await expect(page.locator(".admin-desktop-sidebar")).toBeVisible();
    await expect(page.locator(".editor-tools")).toBeVisible();
    const settings = page.getByRole("button", { name: "页面设置", exact: true });
    for (let i = 0; i < 2; i++) {
      await settings.click();
      await expect(page.getByRole("textbox", { name: "访问路径" })).toBeVisible();
      await settings.click();
      await expect(page.getByRole("textbox", { name: "访问路径" })).toHaveCount(0);
      await expect.poll(() => page.locator(".ui-collapse").evaluate(element => element.getBoundingClientRect().height)).toBe(0);
    }
    const more = page.getByRole("button", { name: "更多文档操作" });
    await more.click();
    await expect(page.getByRole("menu")).toHaveCSS("animation-name", "ui-surface-in");
    await page.keyboard.press("Escape");
    await expect(page.getByRole("menu")).toHaveCount(0);
    await expect(more).toBeFocused();
    await expect(page.locator(".bn-editor")).toHaveAttribute("data-instance-check", "original");
    await expect(page.locator(".admin-icon-button").first()).not.toHaveCSS("transition-duration", "0s");
  } finally {
    await context.request.delete(`/api/documents/${doc.id}`, { headers });
  }
});
