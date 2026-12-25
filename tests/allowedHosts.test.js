import assert from "node:assert/strict";
import { test } from "node:test";

import { allowedHosts } from "../lib/allowedHosts.js";

// As Next.js does: the whole name, without its port.
const isAllowed = (host, extra) =>
  new RegExp(`^${`(?:${allowedHosts(extra)})`}$`).test(host.split(":", 1)[0]);

test("this computer and IP addresses may use the API", () => {
  for (const host of [
    "localhost:3000",
    "chat.localhost",
    "127.0.0.1:3000",
    "192.168.1.20:3000",
    "[::1]:3000",
  ]) {
    assert.equal(isAllowed(host), true, host);
  }
});

test("the name of a website may not", () => {
  for (const host of [
    "evil.example",
    "localhost.evil.example",
    "127.0.0.1.evil.example",
    "notlocalhost",
  ]) {
    assert.equal(isAllowed(host), false, host);
  }
});

test("names can be added", () => {
  assert.equal(isAllowed("my-pc.local:3000", "other, My-PC.local"), true);
  assert.equal(isAllowed("my-pcxlocal", "my-pc.local"), false);
});
