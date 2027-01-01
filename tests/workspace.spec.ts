import { expect, test, type Page, type APIRequestContext } from "@playwright/test";

test.use({ trace: "off", screenshot: "off", video: "off", reducedMotion: "reduce" });
const headers = () => ({ Origin: process.env.APP_URL! });

async function login(request: APIRequestContext) {
  const response = await request.post("/api/auth/login", { headers: headers(), data: { email: process.env.ADMIN_EMAIL, password: process.env.ADMIN_PASSWORD } });
  expect(response.status()).toBe(200);
}
async function create(request: APIRequestContext, title: string) {
  const response = await request.post("/api/documents", { headers: headers(), data: { title } });
  expect(response.status()).toBe(201);
  return response.json();
}
async function menu(page: Page, label: string) {
  await page.getByRole("button", { name: "更多文档操作" }).click();
  await page.getByRole("menuitem", { name: label, exact: true }).click();
}

test("document title, icon, publishing, preview, history and confirmation share consistent state", async ({ page, context }) => {
  await login(context.request);
  const doc = await create(context.request, `UI workflow ${Date.now()}`);
  const title = `界面回归 ${Date.now()}`;
  try {
    await page.goto(`/admin/${doc.id}`);
    await expect(page.locator(".bn-editor")).toBeVisible();
    await page.getByRole("textbox", { name: "文档标题" }).fill(title);
    await page.getByRole("button", { name: "文档图标", exact: true }).click();
    await page.getByRole("button", { name: "导航", exact: true }).click();
    await expect(page.getByText("所有更改已保存", { exact: true })).toBeVisible();
    await expect.poll(async () => (await (await context.request.get(`/api/documents/${doc.id}`)).json()).icon).toBe("compass");
    await page.getByRole("button", { name: "页面设置", exact: true }).click();
    await page.getByRole("combobox", { name: "所属目录" }).click();
    await expect(page.getByRole("option", { name: title, exact: true })).toHaveCount(0);
    await page.keyboard.press("Home");
    await page.keyboard.press("Enter");
    await expect(page.getByRole("combobox", { name: "所属目录" })).toBeFocused();
    await page.getByRole("button", { name: "发布", exact: true }).click();
    await expect(page.getByRole("button", { name: "已发布", exact: true })).toBeDisabled();
    const reader = await context.newPage();
    await reader.goto(`/docs/${doc.slug}`);
    await expect(reader.getByRole("heading", { level: 1 })).toHaveText(title);
    const published = await (await context.request.get(`/api/documents/${doc.id}`)).json();
    expect(published.version).toBe(published.publishedVersion);
    await page.getByRole("textbox", { name: "文档标题" }).fill(`${title} 草稿`);
    await expect(page.getByText("所有更改已保存", { exact: true })).toBeVisible();
    await reader.reload();
    await expect(reader.getByRole("heading", { level: 1 })).toHaveText(title);
    await page.getByRole("button", { name: "预览", exact: true }).click();
    const preview = page.getByRole("dialog", { name: "草稿预览" });
    await expect(preview.getByRole("heading", { level: 1 })).toHaveText(`${title} 草稿`);
    expect(await preview.locator(".bn-editor").count()).toBe(0);
    await page.keyboard.press("Escape");
    await page.getByRole("button", { name: "历史版本", exact: true }).click();
    const history = page.getByRole("dialog", { name: "历史版本" });
    await history.getByRole("button", { name: "恢复", exact: true }).last().click();
    let confirm = page.getByRole("alertdialog", { name: "恢复历史版本？" });
    await expect(confirm.getByRole("button", { name: "取消" })).toBeFocused();
    await page.keyboard.press("Escape");
    await expect(history).toBeVisible();
    await expect(confirm).not.toBeVisible();
    await history.getByRole("button", { name: "恢复", exact: true }).last().click();
    await page.getByRole("alertdialog").getByRole("button", { name: "恢复草稿" }).click();
    await expect(history).not.toBeVisible();
    await expect(page.getByRole("textbox", { name: "文档标题" })).toHaveValue(doc.title);
    await menu(page, "删除文档");
    confirm = page.getByRole("alertdialog", { name: "删除文档？" });
    await confirm.getByRole("button", { name: "取消" }).click();
    await expect(page.getByRole("button", { name: "更多文档操作" })).toBeFocused();
    await menu(page, "删除文档");
    await page.getByRole("alertdialog").getByRole("button", { name: "删除文档", exact: true }).click();
    await expect.poll(async () => (await context.request.get(`/api/documents/${doc.id}`)).status()).toBe(404);
    await reader.close();
  } finally {
    await context.request.delete(`/api/documents/${doc.id}`, { headers: headers() });
  }
});

test("site settings persist across public and admin pages, nested icon picker and optimistic conflicts", async ({ page, context, playwright, baseURL }) => {
  await login(context.request);
  const baseline = await (await context.request.get("/api/settings")).json();
  const title = `知识文库 ${Date.now()}`;
  try {
    await page.goto("/admin");
    await page.getByRole("button", { name: "站点设置", exact: true }).click();
    const dialog = page.getByRole("dialog", { name: "站点设置", exact: true });
    await expect(dialog.getByRole("textbox", { name: "文档站名称" })).toBeEnabled();
    await dialog.getByRole("textbox", { name: "文档站名称" }).fill(title);
    await expect(dialog.getByText("站点图标", { exact: true })).toBeVisible();
    await dialog.getByRole("button", { name: "站点图标", exact: true }).click();
    await page.getByRole("button", { name: "云朵", exact: true }).click();
    await page.getByRole("button", { name: "绿色", exact: true }).click();
    await page.getByRole("button", { name: "完成", exact: true }).click();
    await dialog.getByRole("button", { name: "保存设置" }).click();
    await expect(dialog).not.toBeVisible();
    await expect(page.locator(".admin-desktop-sidebar .admin-brand")).toHaveText(title);
    const saved = await (await context.request.get("/api/settings")).json();
    expect(saved.icon).toBe("cloud:green");
    await expect(page.locator(".admin-desktop-sidebar .admin-brand [data-icon=cloud]")).toHaveAttribute("data-color", "green");
    expect((await context.request.patch("/api/settings", { headers: headers(), data: { title: "stale", icon: baseline.icon, description: baseline.description, version: baseline.version } })).status()).toBe(409);
    const anonymous = await playwright.request.newContext({ baseURL });
    expect((await anonymous.get("/api/settings")).status()).toBe(401);
    expect((await anonymous.patch("/api/settings", { headers: headers(), data: { title: "unauthorized", icon: "book", description: "", version: saved.version } })).status()).toBe(401);
    const iconResponse = await anonymous.get("/site-icons/cloud.png");
    expect(iconResponse.status()).toBe(200);
    expect(iconResponse.headers()["content-type"]).toBe("image/png");
    expect((await iconResponse.body()).subarray(0, 8).toString("hex")).toBe("89504e470d0a1a0a");
    await anonymous.dispose();
    await page.goto("/");
    await expect(page.locator(".header-brand .brand-title")).toHaveText(title);
    await expect(page).toHaveTitle(new RegExp(title + "$"));
    await expect(page.locator(".header-brand [data-icon=cloud]")).toHaveAttribute("data-color", "green");
    const favicon = page.locator('link[rel="icon"]');
    await expect(favicon).toHaveAttribute("href", "/site-icons/cloud.png");
    await page.goto("/docs/first-request");
    await expect(favicon).toHaveAttribute("href", "/site-icons/cloud.png");
    await page.goto("/admin");
    await page.getByRole("button", { name: "站点设置", exact: true }).click();
    await expect(dialog.getByRole("textbox", { name: "文档站名称" })).toBeEnabled();
    await dialog.getByRole("textbox", { name: "文档站名称" }).fill("discard me");
    await dialog.getByRole("button", { name: "取消", exact: true }).click();
    const confirm = page.getByRole("alertdialog", { name: "放弃站点设置修改？" });
    await confirm.getByRole("button", { name: "取消" }).click();
    await expect(dialog).toBeVisible();
    await dialog.getByRole("button", { name: "取消", exact: true }).click();
    await confirm.getByRole("button", { name: "放弃修改" }).click();
    await expect(dialog).not.toBeVisible();
  } finally {
    const current = await (await context.request.get("/api/settings")).json();
    const restored = await context.request.patch("/api/settings", { headers: headers(), data: { title: baseline.title, icon: baseline.icon, faviconUrl: baseline.faviconUrl, description: baseline.description, version: current.version } });
    expect(restored.status()).toBe(200);
  }
});

test("custom browser icon previews, persists across pages and resets independently of the brand", async ({ page, context, browser }) => {
  await login(context.request);
  const { title, icon, description, version, faviconUrl } = await (await context.request.get("/api/settings")).json();
  const data = { title, icon, description, version };
  const url = "https://images.example.test/brand.png?v=2&size=32";
  const image = await context.request.get("/site-icons/rocket.png");
  await page.route("https://images.example.test/**", route => route.fulfill({ response: image }));
  const dialog = page.getByRole("dialog", { name: "站点设置", exact: true });
  const field = dialog.getByLabel("浏览器标签页图标 URL");
  const save = dialog.getByRole("button", { name: "保存设置" });
  const favicon = page.locator('link[rel="icon"]');
  const open = async () => {
    await page.getByRole("button", { name: "站点设置", exact: true }).click();
    await expect(field).toBeEnabled();
  };
  const reader = await browser.newPage();
  try {
    await page.goto("/admin");
    await open();
    await field.fill("invalid");
    await expect(save).toBeDisabled();
    await expect(field).toHaveAttribute("aria-invalid", "true");
    for (const bad of ["//images.example.test/file", "data:text/plain,invalid", "https://user@example.test/image.png"]) {
      expect((await context.request.patch("/api/settings", { headers: headers(), data: { ...data, faviconUrl: bad } })).status()).toBe(400);
    }
    await field.fill("/site-icons/rocket.png");
    await expect(dialog.getByRole("img")).toHaveAttribute("src", "/site-icons/rocket.png");
    await field.fill(url);
    const preview = dialog.getByRole("img", { name: "标签页图标预览" });
    await expect(preview).toHaveAttribute("src", url);
    await expect.poll(() => preview.evaluate(el => (el as HTMLImageElement).naturalWidth)).toBeGreaterThan(0);
    await save.click();
    await expect(dialog).not.toBeVisible();
    await expect(favicon).toHaveAttribute("href", url);
    const saved = await (await context.request.get("/api/settings")).json();
    expect(saved.icon).toBe(icon);
    expect(saved.faviconUrl).toBe(url);
    for (const path of ["/", "/login", "/docs/first-request"]) {
      await reader.goto(new URL(path, page.url()).href);
      await expect(reader.locator('link[rel="icon"]')).toHaveAttribute("href", url);
    }
    await open();
    await expect(field).toHaveValue(url);
    await dialog.getByRole("button", { name: "恢复默认" }).click();
    await expect(field).toHaveValue("");
    await save.click();
    await expect(favicon).toHaveAttribute("href", `/site-icons/${icon.split(":")[0]}.png`);
    await page.reload();
    await expect(favicon).toHaveAttribute("href", `/site-icons/${icon.split(":")[0]}.png`);
  } finally {
    await reader.close();
    const current = await (await context.request.get("/api/settings")).json();
    if (current.faviconUrl !== faviconUrl) {
      await context.request.patch("/api/settings", { headers: headers(), data: { ...data, faviconUrl, version: current.version } });
    }
  }
});

test("mobile workspace navigation traps focus, closes on selection and stays within 320px", async ({ page, context }) => {
  await login(context.request);
  await page.setViewportSize({ width: 320, height: 740 });
  await page.goto("/admin");
  await expect(page.locator(".bn-editor")).toBeVisible();
  const trigger = page.getByRole("button", { name: "打开文档导航" });
  await trigger.click();
  const nav = page.getByRole("dialog", { name: "工作台文档导航" });
  await expect(nav).toBeVisible();
  await nav.getByRole("button", { name: "退出登录", exact: true }).focus();
  await page.keyboard.press("Tab");
  expect(await page.evaluate(() => document.activeElement?.closest("dialog")?.getAttribute("aria-label"))).toBe("工作台文档导航");
  await nav.locator(".tree-document").first().click();
  await expect(nav).not.toBeVisible();
  await expect.poll(() => page.evaluate(() => document.documentElement.style.overflow)).toBe("");
  await expect.poll(() => page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBe(0);
  await trigger.click();
  await page.setViewportSize({ width: 1280, height: 900 });
  await expect(nav).not.toBeVisible();
});

test("switching documents flushes pending changes and summaries exclude content", async ({ page, context }) => {
  await login(context.request);
  const first = await create(context.request, `Navigation A ${Date.now()}`);
  const second = await create(context.request, `Navigation B ${Date.now()}`);
  try {
    const summaries = await (await context.request.get("/api/documents")).json();
    expect(summaries.every((doc: Record<string, unknown>) => !Object.hasOwn(doc, "content") && !Object.hasOwn(doc, "publishedContent"))).toBe(true);
    await page.goto(`/admin/${first.id}`);
    await page.getByRole("textbox", { name: "文档标题" }).fill("Pending navigation change");
    await page.locator(".admin-desktop-sidebar .tree-document").filter({ hasText: second.title }).click();
    await expect(page.getByRole("textbox", { name: "文档标题" })).toHaveValue(second.title);
    await page.getByRole("textbox", { name: "文档标题" }).fill("Pending browser back change");
    await page.goBack();
    await expect(page.getByRole("textbox", { name: "文档标题" })).toHaveValue("Pending navigation change");
    await expect.poll(async () => (await (await context.request.get(`/api/documents/${second.id}`)).json()).title).toBe("Pending browser back change");
  } finally {
    await context.request.delete(`/api/documents/${second.id}`, { headers: headers() });
    await context.request.delete(`/api/documents/${first.id}`, { headers: headers() });
  }
});

test("failed document loading offers retry without presenting an empty workspace", async ({ page, context }) => {
  await login(context.request);
  const doc = await create(context.request, `Load recovery ${Date.now()}`);
  let fail = true;
  try {
    await page.route(`**/api/documents/${doc.id}`, route => fail
      ? route.fulfill({ status: 503, contentType: "application/json", body: JSON.stringify({ error: "连接暂时不可用" }) })
      : route.continue());
    await page.goto(`/admin/${doc.id}`);
    await expect(page.getByRole("heading", { name: "文档未能加载" })).toBeVisible();
    await expect(page.getByRole("heading", { name: "创建第一篇文档" })).toHaveCount(0);
    fail = false;
    await page.getByRole("button", { name: "重新加载文档" }).click();
    await expect(page.getByRole("textbox", { name: "文档标题" })).toHaveValue(doc.title);
    await expect(page.locator(".bn-editor")).toBeVisible();
  } finally { await context.request.delete(`/api/documents/${doc.id}`, { headers: headers() }); }
});

test("save failures retain recovery controls while editing and publishing preserves the editor", async ({ page, context }) => {
  await login(context.request);
  const doc = await create(context.request, `Save recovery ${Date.now()}`);
  let fail = true;
  let patchRequests = 0;
  try {
    await page.goto(`/admin/${doc.id}`);
    await expect(page.locator(".bn-editor")).toBeVisible();
    await page.locator(".bn-editor").evaluate(element => element.setAttribute("data-instance-check", "original"));
    await page.route(`**/api/documents/${doc.id}`, route => {
      if (route.request().method() === "PATCH") {
        patchRequests++;
        expect(route.request().postDataJSON()).not.toHaveProperty("content");
        if (fail) return route.fulfill({ status: 503, contentType: "application/json", body: JSON.stringify({ error: "保存暂时不可用" }) });
      }
      return route.continue();
    });
    const title = page.getByRole("textbox", { name: "文档标题" });
    await title.fill("第一次修改");
    await expect(page.getByRole("button", { name: "重试保存" })).toBeVisible();
    await title.fill("继续修改也能恢复");
    await expect(page.getByRole("button", { name: "重试保存" })).toBeVisible();
    await expect(page.getByRole("button", { name: "下载当前草稿" })).toBeVisible();
    const downloadReady = page.waitForEvent("download");
    await page.getByRole("button", { name: "下载当前草稿" }).click();
    expect((await downloadReady).suggestedFilename()).toBe(`${doc.slug}-draft.json`);
    expect(patchRequests).toBe(1);
    fail = false;
    await page.getByRole("button", { name: "重试保存" }).click();
    await expect(page.locator(".admin-save-state")).toHaveAttribute("aria-label", "所有更改已保存");
    expect((await (await context.request.get(`/api/documents/${doc.id}`)).json()).title).toBe("继续修改也能恢复");
    await page.getByRole("button", { name: "发布", exact: true }).click();
    await expect(page.getByRole("button", { name: "已发布", exact: true })).toBeDisabled();
    await expect(page.locator(".bn-editor")).toHaveAttribute("data-instance-check", "original");
  } finally { await context.request.delete(`/api/documents/${doc.id}`, { headers: headers() }); }
});

test("edits made during an autosave are saved with the returned version", async ({ page, context }) => {
  await login(context.request);
  const doc = await create(context.request, `Concurrent autosave ${Date.now()}`);
  let releaseFirstSave!: () => void;
  const firstSave = new Promise<void>(resolve => { releaseFirstSave = resolve; });
  const patches: { version: number; title: string }[] = [];

  try {
    await page.route(`**/api/documents/${doc.id}`, async route => {
      if (route.request().method() === "PATCH") {
        patches.push(route.request().postDataJSON());
        if (patches.length === 1) await firstSave;
      }
      await route.continue();
    });
    await page.goto(`/admin/${doc.id}`);
    const title = page.getByRole("textbox", { name: "文档标题" });
    await title.fill("第一笔修改");
    await expect.poll(() => patches.length).toBe(1);
    await title.fill("保存期间的新修改");

    releaseFirstSave();
    await expect(page.locator(".admin-save-state")).toHaveAttribute("aria-label", "所有更改已保存");
    expect(patches).toEqual([
      { version: doc.version, title: "第一笔修改" },
      { version: doc.version + 1, title: "保存期间的新修改" },
    ]);
    const saved = await (await context.request.get(`/api/documents/${doc.id}`)).json();
    expect(saved).toMatchObject({ version: doc.version + 2, title: "保存期间的新修改" });
  } finally {
    releaseFirstSave();
    await context.request.delete(`/api/documents/${doc.id}`, { headers: headers() });
  }
});

test("concurrent saves respect versions without conflicting across drafts", async ({ request }) => {
  await login(request);
  const first = await create(request, "Concurrent save A");
  const second = await create(request, "Concurrent save B");
  const save = (id: string, version: number, title: string) => request.patch(`/api/documents/${id}`, {
    headers: headers(), data: { version, title },
  });

  try {
    const independent = await Promise.all([
      save(first.id, first.version, "Saved A"),
      save(second.id, second.version, "Saved B"),
    ]);
    expect(independent.map(reply => reply.status())).toEqual([200, 200]);
    const competing = await Promise.all([
      save(first.id, first.version + 1, "Competing edit 1"),
      save(first.id, first.version + 1, "Competing edit 2"),
    ]);
    expect(competing.map(reply => reply.status()).sort()).toEqual([200, 409]);
    const revisions = await (await request.get(`/api/documents/${first.id}/revisions`)).json();
    expect(revisions.map((revision: { version: number }) => revision.version)).toEqual([3, 2, 1]);
  } finally {
    await request.delete(`/api/documents/${second.id}`, { headers: headers() });
    await request.delete(`/api/documents/${first.id}`, { headers: headers() });
  }
});

test("directory search, filters and sidebar toggle keep the editor open", async ({ page, context }) => {
  await login(context.request);
  const doc = await create(context.request, `Directory ${Date.now()}`);
  try {
    await page.goto("/admin");
    await expect(page.locator(".bn-editor")).toBeVisible();
    const directory = page.locator(".admin-desktop-sidebar");
    await directory.getByRole("button", { name: "折叠全部目录" }).click();
    await directory.getByRole("button", { name: "展开全部目录" }).click();
    await page.keyboard.press("/");
    const search = directory.getByRole("textbox", { name: "查找工作台文档" });
    await expect(search).toBeFocused();
    await search.fill(doc.slug);
    await expect(directory.locator(".tree-document")).toHaveCount(1);
    await search.press("Enter");
    await expect(page.locator(".editor-title")).toHaveValue(doc.title);
    await expect(directory.locator(".tree-document small")).toHaveText(`/docs/${doc.slug}`);
    await directory.getByRole("button", { name: /草稿 \d/ }).click();
    await expect(directory.locator(".tree-document")).toHaveAccessibleName(doc.title);
    await page.getByRole("button", { name: "发布", exact: true }).click();
    await expect(directory.getByText("没有符合条件的文档")).toBeVisible();
    await directory.getByRole("button", { name: /已发布 \d/ }).click();
    await expect(directory.locator(".tree-document")).toHaveAccessibleName(doc.title);
    await page.locator(".editor-title").fill(doc.title + " updated");
    await directory.getByRole("button", { name: /待发布更新 \d/ }).click();
    await expect(directory.locator(".tree-document")).toHaveAccessibleName(doc.title + " updated");
    await directory.getByRole("button", { name: "清除筛选" }).click();
    await page.getByRole("button", { name: "收起侧边栏" }).click();
    await expect(directory).not.toBeVisible();
    await page.getByRole("button", { name: "展开侧边栏" }).click();
    await expect(directory).toBeVisible();
    await expect(page.locator(".editor-title")).toHaveValue(doc.title + " updated");
    await expect(page.locator(".admin-save-state")).toHaveAttribute("aria-label", "所有更改已保存");
  } finally {
    await context.request.delete(`/api/documents/${doc.id}`, { headers: headers() });
  }
});

test("formatting tools preserve the selection and support undo and redo", async ({ page, context }) => {
  await login(context.request);
  const doc = await create(context.request, `Format ${Date.now()}`);
  try {
    await page.goto(`/admin/${doc.id}`);
    const editor = page.locator(".bn-editor");
    await editor.click();
    await page.keyboard.type("Hello");
    await page.keyboard.press("Shift+Home");
    const tools = page.getByRole("group", { name: "正文工具" });
    await tools.getByRole("button", { name: "加粗" }).click();
    await expect(editor.locator("strong")).toHaveText("Hello");
    await tools.getByRole("button", { name: "撤销正文修改" }).click();
    await expect(editor.locator("strong")).toHaveCount(0);
    await tools.getByRole("button", { name: "重做正文修改" }).click();
    await expect(editor.locator("strong")).toHaveText("Hello");
    await expect(page.locator(".admin-save-state")).toHaveAttribute("aria-label", "所有更改已保存");
    await page.setViewportSize({ width: 320, height: 700 });
    expect(await tools.evaluate(node => node.scrollWidth - node.clientWidth)).toBe(0);
  } finally {
    await context.request.delete(`/api/documents/${doc.id}`, { headers: headers() });
  }
});

test("search opens full paths, reveals collapsed parents and recovers after a failed switch", async ({ page, context }) => {
  await login(context.request);
  await page.goto("/admin/getting-started");
  await expect(page.locator(".bn-editor")).toBeVisible();
  const side = page.locator(".admin-desktop-sidebar");
  const search = side.getByRole("textbox", { name: "查找工作台文档" });
  await side.getByRole("button", { name: "折叠全部目录" }).click();
  await search.fill("https://example.com/docs/first-request#intro");
  await expect(side.locator(".tree-document")).toHaveCount(1);
  await search.press("Enter");
  await expect(page.locator(".editor-title")).toHaveValue("创建令牌与首次请求");
  await search.press("Escape");
  await expect(side.locator('[aria-current="page"]')).toContainText("创建令牌");
  await search.fill("首次");
  await search.press("ArrowDown");
  const second = await side.locator(".tree-document").nth(1).getAttribute("aria-label");
  await search.press("Enter");
  await expect(page.locator(".editor-title")).toHaveValue(second!);
  await search.press("Escape");
  await page.route("**/api/documents/channels", route => route.fulfill({ status: 503, json: { error: "模拟加载失败" } }));
  await side.locator(".tree-document").filter({ hasText: "接入你的第一个渠道" }).click();
  await expect(page.locator(".admin-error-banner")).toContainText("模拟加载失败");
  await side.locator('[aria-current="page"]').click();
  await expect(page.locator(".editor-title")).toBeEnabled();
  await expect(page.locator(".editor-title")).toHaveValue(second!);
  await expect(page.locator(".admin-error-banner")).toHaveCount(0);
});

test("icon colors persist and only published colors reach readers", async ({ page, context }) => {
  await login(context.request);
  const doc = await create(context.request, `Icon ${Date.now()}`);
  try {
    await page.goto(`/admin/${doc.id}`);
    const picker = page.getByRole("button", { name: "文档图标", exact: true });
    await picker.click();
    await page.getByRole("button", { name: "云朵", exact: true }).click();
    await page.getByRole("button", { name: "紫色", exact: true }).click();
    await page.getByRole("button", { name: "完成", exact: true }).click();
    await expect(picker.locator("svg")).toHaveAttribute("data-color", "violet");
    await expect(page.locator(".admin-desktop-sidebar .is-active svg.document-icon-glyph")).toHaveAttribute("data-color", "violet");
    await page.getByRole("button", { name: "发布", exact: true }).click();
    await expect(page.getByRole("button", { name: "已发布", exact: true })).toBeDisabled();
    await page.reload();
    await expect(picker.locator("svg")).toHaveAttribute("data-color", "violet");
    await picker.click();
    await page.getByRole("button", { name: "默认", exact: true }).click();
    await page.keyboard.press("Escape");
    await expect(picker.locator("svg")).not.toHaveAttribute("data-color", "violet");
    await expect(page.locator(".admin-save-state")).toHaveAttribute("aria-label", "所有更改已保存");
    await page.goto(`/docs/${doc.slug}`);
    await expect(page.locator(".article-icon svg")).toHaveAttribute("data-color", "violet");
    await expect(page.locator(".article-icon svg")).toHaveAttribute("data-icon", "cloud");
    await expect(page.locator('.public-sidebar [aria-current="page"] .document-icon-glyph')).toHaveAttribute("data-color", "violet");
    await page.goto("/");
    await expect(page.locator(`.public-sidebar .sidebar-link[href="/docs/${doc.slug}"] .nav-doc-icon svg`)).toHaveAttribute("data-color", "violet");
  } finally {
    await context.request.delete(`/api/documents/${doc.id}`, { headers: headers() });
  }
});
