import test from "node:test";
import assert from "node:assert/strict";
import { readLimitedJsonBody } from "../../lib/newsletter/read-json-body.ts";

function makeRequest(body, headers = {}) {
  return new Request("http://localhost/api/newsletter/test", {
    method: "POST",
    headers,
    body,
  });
}

test("accepts valid JSON", async () => {
  const result = await readLimitedJsonBody(
    makeRequest(JSON.stringify({ token: "example-token" })),
  );

  assert.equal(result.ok, true);

  if (result.ok) {
    assert.deepEqual(result.value, { token: "example-token" });
  }
});

test("rejects malformed JSON with status 400", async () => {
  const result = await readLimitedJsonBody(makeRequest("{invalid"));

  assert.deepEqual(result, { ok: false, status: 400 });
});

test("rejects an empty request body with status 400", async () => {
  const request = new Request("http://localhost/api/newsletter/test", {
    method: "POST",
  });

  const result = await readLimitedJsonBody(request);

  assert.deepEqual(result, { ok: false, status: 400 });
});

test("rejects a declared oversized body before reading it", async () => {
  const request = makeRequest("{}", {
    "content-length": "9000",
  });

  const result = await readLimitedJsonBody(request);

  assert.deepEqual(result, { ok: false, status: 413 });
});

test("rejects a body exceeding the actual byte limit", async () => {
  const oversizedBody = JSON.stringify({
    message: "x".repeat(9000),
  });

  const result = await readLimitedJsonBody(
    makeRequest(oversizedBody),
  );

  assert.deepEqual(result, { ok: false, status: 413 });
});

test("rejects invalid UTF-8 input", async () => {
  const invalidUtf8 = new Uint8Array([0xc3, 0x28]);

  const result = await readLimitedJsonBody(
    makeRequest(invalidUtf8),
  );

  assert.deepEqual(result, { ok: false, status: 400 });
});

test("accepts a valid JSON body within a custom size limit", async () => {
  const result = await readLimitedJsonBody(
    makeRequest('{"ok":true}'),
    100,
  );

  assert.equal(result.ok, true);

  if (result.ok) {
    assert.deepEqual(result.value, { ok: true });
  }
});