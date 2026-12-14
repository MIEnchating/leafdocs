import assert from "node:assert/strict";
import test from "node:test";
import http from "../src/lib/server/http.ts";

const { requireSameOrigin, HttpError } = http;
const local = "http://localhost:3211";
const tunnel = "https://preview.example.com";
const forwarded = "http://localhost:63302";

function check(origin, site) {
  const headers = new Headers();
  if (origin) headers.set("Origin", origin);
  if (site) headers.set("Sec-Fetch-Site", site);
  requireSameOrigin(new Request(local + "/api/auth/login", { method: "POST", headers }));
}

function rejected(origin, site) {
  assert.throws(() => check(origin, site), error => error instanceof HttpError && error.status === 403);
}

test("login and editor requests keep origin checks when the HTTPS tunnel changes", () => {
  const previous = process.env.APP_URL;
  try {
    for (const mode of ["unset", "blank"]) {
      if (mode === "unset") delete process.env.APP_URL;
      else process.env.APP_URL = "";
      check(local);
      for (const address of [forwarded, "http://127.0.0.1:63302", "http://[::1]:63302"]) {
        check(address, "same-origin");
        rejected(address);
        rejected(address, "same-site");
        rejected(address, "cross-site");
      }
      rejected("http://localhost.example.com:63302", "same-origin");
      check(tunnel, "same-origin");
      check("https://second.example.com", "same-origin");
      rejected(tunnel);
      rejected(tunnel, "cross-site");
      rejected(tunnel, "same-site");
      rejected(local, "cross-site");
      rejected("http://preview.example.com", "same-origin");
      for (const origin of [undefined, "null", "invalid", tunnel + "/path"]) rejected(origin, "same-origin");
    }
    process.env.APP_URL = tunnel + "/";
    check(tunnel);
    rejected(forwarded, "same-origin");
    rejected(local, "same-origin");
    rejected("https://second.example.com", "same-origin");
  } finally {
    if (previous === undefined) delete process.env.APP_URL;
    else process.env.APP_URL = previous;
  }
});
