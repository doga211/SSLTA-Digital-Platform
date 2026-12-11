import test from "node:test";
import assert from "node:assert/strict";
import { createHash } from "node:crypto";

import {
  createSecureToken,
  hashToken,
  hashClientIp,
  getClientIp,
} from "../../lib/newsletter/tokens.ts";

test("creates a cryptographically random 43-character token", () => {
  const first = createSecureToken();
  const second = createSecureToken();

  assert.match(first, /^[A-Za-z0-9_-]{43}$/);
  assert.match(second, /^[A-Za-z0-9_-]{43}$/);
  assert.notEqual(first, second);
});

test("hashes tokens using SHA-256", () => {
  const token = "newsletter-test-token";

  const expected = createHash("sha256")
    .update(token)
    .digest("hex");

  assert.equal(hashToken(token), expected);
  assert.equal(hashToken(token).length, 64);
});

test("returns the same hash for the same token", () => {
  assert.equal(
    hashToken("same-token"),
    hashToken("same-token"),
  );
});

test("accepts a valid platform-provided x-real-ip address", () => {
  const headers = new Headers({
    "x-real-ip": "203.0.113.10",
  });

  assert.equal(getClientIp(headers), "203.0.113.10");
});

test("does not trust x-forwarded-for in production", () => {
  const previousEnvironment = process.env.NODE_ENV;
  process.env.NODE_ENV = "production";

  try {
    const headers = new Headers({
      "x-forwarded-for": "203.0.113.10",
    });

    assert.equal(getClientIp(headers), null);
  } finally {
    if (previousEnvironment === undefined) {
      delete process.env.NODE_ENV;
    } else {
      process.env.NODE_ENV = previousEnvironment;
    }
  }
});

test("uses a fixed loopback IP when x-real-ip is absent in development", () => {
  const previousEnvironment = process.env.NODE_ENV;
  process.env.NODE_ENV = "development";

  try {
    const headers = new Headers({
      "x-forwarded-for": "203.0.113.10",
    });

    assert.equal(getClientIp(headers), "127.0.0.1");
  } finally {
    if (previousEnvironment === undefined) {
      delete process.env.NODE_ENV;
    } else {
      process.env.NODE_ENV = previousEnvironment;
    }
  }
});

test("rejects an invalid x-real-ip address", () => {
  const headers = new Headers({
    "x-real-ip": "not-an-ip-address",
  });

  assert.equal(getClientIp(headers), null);
});

test("hashes valid IP addresses using the configured secret", () => {
  const previousSecret = process.env.NEWSLETTER_TOKEN_SECRET;
  process.env.NEWSLETTER_TOKEN_SECRET =
    "automated-test-secret-with-at-least-32-characters";

  try {
    const first = hashClientIp("203.0.113.10");
    const second = hashClientIp("203.0.113.10");
    const other = hashClientIp("203.0.113.11");

    assert.match(first, /^[a-f0-9]{64}$/);
    assert.equal(first, second);
    assert.notEqual(first, other);
  } finally {
    if (previousSecret === undefined) {
      delete process.env.NEWSLETTER_TOKEN_SECRET;
    } else {
      process.env.NEWSLETTER_TOKEN_SECRET = previousSecret;
    }
  }
});

test("rejects invalid IP addresses when hashing", () => {
  assert.throws(
    () => hashClientIp("not-an-ip"),
    /valid client IP address/,
  );
});

test("rejects IP hashing when the secret is missing or too short", () => {
  const previousSecret = process.env.NEWSLETTER_TOKEN_SECRET;

  try {
    delete process.env.NEWSLETTER_TOKEN_SECRET;

    assert.throws(
      () => hashClientIp("203.0.113.10"),
      /NEWSLETTER_TOKEN_SECRET/,
    );

    process.env.NEWSLETTER_TOKEN_SECRET = "too-short";

    assert.throws(
      () => hashClientIp("203.0.113.10"),
      /NEWSLETTER_TOKEN_SECRET/,
    );
  } finally {
    if (previousSecret === undefined) {
      delete process.env.NEWSLETTER_TOKEN_SECRET;
    } else {
      process.env.NEWSLETTER_TOKEN_SECRET = previousSecret;
    }
  }
});