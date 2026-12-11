import "server-only";

import {
  createHash,
  createHmac,
  randomBytes,
} from "node:crypto";
import { isIP } from "node:net";

function getTokenSecret() {
  const secret = process.env.NEWSLETTER_TOKEN_SECRET;

  if (!secret || secret.length < 32) {
    throw new Error(
      "NEWSLETTER_TOKEN_SECRET must contain at least 32 characters.",
    );
  }

  return secret;
}

export function createSecureToken() {
  return randomBytes(32).toString("base64url");
}

export function hashToken(token: string) {
  return createHash("sha256").update(token).digest("hex");
}

export function hashClientIp(ip: string) {
  if (!isIP(ip)) {
    throw new Error("A valid client IP address is required.");
  }

  return createHmac("sha256", getTokenSecret())
    .update(ip)
    .digest("hex");
}

export function getClientIp(headers: Headers) {
  // In production, accept only the platform-provided client IP.
  const address = headers.get("x-real-ip")?.trim();

  if (address && isIP(address)) {
    return address;
  }

  // Local development uses one fixed loopback IP.
  // Never trust client-supplied forwarding headers.
  if (process.env.NODE_ENV === "development") {
    return "127.0.0.1";
  }

  return null;
}