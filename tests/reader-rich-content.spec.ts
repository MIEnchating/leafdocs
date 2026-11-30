import { expect, test } from "@playwright/test";

test.use({ viewport: { width: 1440, height: 820 }, reducedMotion: "reduce", trace: "off", screenshot: "off" });

test("editable callouts and rich blocks stay consistent in drafts, preview and public reading", async ({ page, context }) => {
  const headers = { Origin: process.env.APP_URL! };
  const request = context.request;
  expect((await request.post("/api/auth/login", { headers, data: { email: process.env.ADMIN_EMAIL, password: process.env.ADMIN_PASSWORD } })).ok()).toBeTruthy();
  const created = await request.post("/api/documents", { headers, data: { title: "阅读与编辑版式检查" } });
  expect(created.status()).toBe(201);
  const draft = await created.json();
  const text = (value: string, styles: Record<string, unknown> = {}) => [{ type: "text", text: value, styles }];
  try {
    const patched = await request.patch(`/api/documents/${draft.id}`, { headers, data: {
      version: draft.version,
      content: [
        { id: "setup-section", type: "heading", props: { level: 1 }, content: text("开始之前") },
        { type: "callout", props: { tone: "warning" }, content: text("保存后才能发布。", { bold: true }) },
        { id: "table-section", type: "heading", props: { level: 2 }, content: text("配置示例") },
        { type: "table", content: { type: "tableContent", headerRows: 1, rows: [{ cells: [text("字段"), text("取值")] }, { cells: [text("模式"), text("自动")] }] } },
        { type: "paragraph", content: [] },
      ],
    } });
    expect(patched.status()).toBe(200);
    await page.goto(`/admin/${draft.id}`);
    await expect(page.locator('.editor-callout[data-tone="warning"]')).toContainText("保存后才能发布。");
    await page.getByLabel("提示块类型").selectOption("important");
    await expect(page.locator('.editor-callout[data-tone="important"]')).toBeVisible();
    await page.locator('.bn-editor [data-content-type="paragraph"] .bn-inline-content').last().click();
    await page.keyboard.press("/");
    await page.keyboard.insertText("callout");
    await page.getByText("提示块 · 提示", { exact: true }).click();
    await page.keyboard.insertText("可通过目录跳转到配置示例。");
    await expect(page.locator('.editor-callout[data-tone="tip"]')).toContainText("可通过目录跳转到配置示例。");

    await page.getByRole("button", { name: "预览", exact: true }).click();
    const preview = page.getByRole("dialog", { name: "草稿预览" });
    await expect(preview.locator('.document-callout[data-tone="important"] strong')).toHaveText("保存后才能发布。");
    await expect(preview.getByRole("columnheader", { name: "字段" })).toBeVisible();
    await page.getByRole("button", { name: "关闭预览" }).click();
    await page.getByRole("button", { name: "发布", exact: true }).click();
    await expect(page.getByRole("button", { name: "已发布", exact: true })).toBeDisabled();

    await page.goto(`/docs/${draft.slug}`);
    await expect(page.locator('.document-callout[data-tone="tip"]')).toContainText("可通过目录跳转到配置示例。");
    const directory = page.locator(".reader-layout").getByRole("navigation", { name: "本页内容" });
    await expect(directory.getByRole("link", { name: "开始之前" })).toBeVisible();
    await directory.getByRole("link", { name: "配置示例" }).click();
    await expect(page).toHaveURL(/#table-section$/);
    await page.getByRole("button", { name: "收起文档目录" }).click();
    await expect(directory).toBeVisible();
    await page.setViewportSize({ width: 320, height: 740 });
    await expect(directory).toBeHidden();
    await page.locator(".mobile-outline summary").click();
    await expect(page.locator(".mobile-outline").getByRole("link", { name: "开始之前" })).toBeVisible();
    await expect(page.locator(".public-main")).toBeVisible();
    expect(await page.locator(".public-main").evaluate(element => element.scrollWidth - element.clientWidth)).toBe(0);
  } finally {
    await request.delete(`/api/documents/${draft.id}`, { headers });
  }
});
