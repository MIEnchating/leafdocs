import { expect, test } from "@playwright/test";
import { MAX_ATTACHMENT_SIZE, parseAttachmentUrl } from "../src/lib/attachments";

test.use({ trace: "off", screenshot: "off", video: "off" });

test("workspace attachments become downloadable when published and travel with JSON archives", async ({ browser, context, page, baseURL }) => {
  const headers = { Origin: process.env.APP_URL ?? baseURL! };
  const file = { name: "客户手册（中文版）.pdf", mimeType: "application/pdf", buffer: Buffer.from("%PDF-1.4\nLeafDocs attachment\n%%EOF\n") };
  const upload = { multipart: { file }, headers };
  const reader = await browser.newContext({ baseURL, acceptDownloads: true });
  const request = context.request;
  const ids: string[] = [];
  let finishUpload!: () => void;
  const uploadReady = new Promise<void>(resolve => { finishUpload = resolve; });
  try {
    expect((await reader.request.post("/api/attachments", upload)).status()).toBe(401);
    expect((await request.post("/api/auth/login", { headers, data: { email: process.env.ADMIN_EMAIL, password: process.env.ADMIN_PASSWORD } })).ok()).toBeTruthy();
    const create = await request.post("/api/documents", { headers, data: { title: "客户附件下载检查" } });
    expect(create.status()).toBe(201);
    const draft = await create.json();
    ids.push(draft.id);

    await page.goto(`/admin/${draft.id}`);
    await page.getByRole("button", { name: "上传附件" }).click();
    await page.route("**/api/attachments", async route => { await uploadReady; await route.continue(); });
    const uploaded = page.waitForResponse(response => new URL(response.url()).pathname === "/api/attachments" && response.request().method() === "POST");
    await page.locator('input[type="file"]').setInputFiles(file);
    await expect(page.getByRole("status", { name: "正在上传文件…" })).toBeVisible();
    await expect(page.getByRole("button", { name: "发布", exact: true })).toBeDisabled();
    await page.locator(".admin-desktop-sidebar").getByRole("button", { name: "访问文档站" }).click();
    await expect(page.getByText("文件正在上传，请等上传完成。", { exact: true })).toBeVisible();
    await expect(page).toHaveURL(new RegExp(`/admin/${draft.id}$`));
    finishUpload();
    const response = await uploaded;
    expect(response.status()).toBe(201);
    const { url, name } = await response.json();
    expect(name).toBe(file.name);
    expect(parseAttachmentUrl(url)?.name).toBe(file.name);
    expect((await reader.request.get(url)).status()).toBe(404);
    expect(await (await request.get(url)).body()).toEqual(file.buffer);

    await page.getByRole("button", { name: "预览", exact: true }).click();
    const preview = page.getByRole("dialog", { name: "草稿预览" });
    await expect(preview.getByRole("link", { name: `下载 ${file.name}` })).toHaveAttribute("href", url);
    await page.getByRole("button", { name: "关闭预览" }).click();
    await page.getByRole("button", { name: "发布", exact: true }).click();
    await expect(page.getByRole("button", { name: "已发布", exact: true })).toBeDisabled();

    const customer = await reader.newPage();
    await customer.goto(`/docs/${draft.slug}`);
    const link = customer.getByRole("link", { name: `下载 ${file.name}` });
    const [download] = await Promise.all([customer.waitForEvent("download"), link.click()]);
    expect(download.suggestedFilename()).toBe(file.name);
    const stream = await download.createReadStream();
    const chunks = [];
    for await (const chunk of stream!) chunks.push(chunk);
    expect(Buffer.concat(chunks)).toEqual(file.buffer);
    const head = await reader.request.head(url);
    expect(head.status()).toBe(200);
    expect(head.headers()["content-type"]).toBe("application/octet-stream");
    expect(head.headers()["cache-control"]).toBe("no-store");
    expect(head.headers()["content-length"]).toBe(String(file.buffer.length));
    expect(head.headers()["content-disposition"]).toContain("filename*=UTF-8''");

    const archiveResponse = await request.get(`/api/documents/export?id=${draft.id}`);
    expect(archiveResponse.status()).toBe(200);
    const archive = await archiveResponse.json();
    expect(archive.assets).toContainEqual({ url, data: file.buffer.toString("base64") });
    const imported = await request.post("/api/documents/import", { headers, data: archive });
    expect(imported.status()).toBe(201);
    const { firstId } = await imported.json();
    ids.push(firstId);
    const copy = await (await request.get(`/api/documents/${firstId}`)).json();
    const copyUrl = copy.content.find((block: { type: string }) => block.type === "file").props.url;
    expect(copyUrl).not.toBe(url);
    expect(await (await request.get(copyUrl)).body()).toEqual(file.buffer);
    expect((await reader.request.get(copyUrl)).status()).toBe(404);

    const edited = await request.patch(`/api/documents/${firstId}`, { headers, data: {
      version: copy.version,
      content: [{ type: "paragraph", content: [], children: [{
        type: "paragraph", content: [{ type: "link", href: new URL(copyUrl, headers.Origin).href, content: [{ type: "text", text: file.name }] }],
      }] }],
    } });
    expect(edited.status()).toBe(200);
    const copiedArchive = await (await request.get(`/api/documents/export?id=${firstId}`)).json();
    expect(copiedArchive.assets).toContainEqual({ url: copyUrl, data: file.buffer.toString("base64") });
    expect((await request.post(`/api/documents/${firstId}/publish`, { headers, data: { version: (await edited.json()).version } })).status()).toBe(200);
    expect((await reader.request.get(copyUrl)).status()).toBe(200);

    const published = await (await request.get(`/api/documents/${draft.id}`)).json();
    expect((await request.patch(`/api/documents/${draft.id}`, { headers, data: { version: published.version, content: [] } })).status()).toBe(200);
    expect((await reader.request.get(url)).status()).toBe(200);
    expect((await request.post(`/api/documents/${draft.id}/unpublish`, { headers })).status()).toBe(200);
    expect((await reader.request.get(url)).status()).toBe(404);
  } finally {
    finishUpload();
    for (const id of ids) await request.delete(`/api/documents/${id}`, { headers });
    await reader.close();
  }
});

test("attachment uploads enforce the server size limit", async ({ request, baseURL }) => {
  const headers = { Origin: process.env.APP_URL ?? baseURL! };
  expect((await request.post("/api/auth/login", { headers, data: { email: process.env.ADMIN_EMAIL, password: process.env.ADMIN_PASSWORD } })).ok()).toBeTruthy();
  const response = await request.post("/api/attachments", { headers, multipart: {
    file: { name: "oversize.zip", mimeType: "application/zip", buffer: Buffer.alloc(MAX_ATTACHMENT_SIZE + 1) },
  } });
  expect(response.status()).toBe(413);
});
