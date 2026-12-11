import { NextResponse } from "next/server";
import {
  createNewsletterAdminClient,
} from "@/lib/newsletter/admin-client";
import {
  createSecureToken,
  getClientIp,
  hashClientIp,
  hashToken,
} from "@/lib/newsletter/tokens";
import {
  isNewsletterEmailConfigured,
  sendVerificationEmail,
} from "@/lib/newsletter/email";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const ALLOWED_PREFERENCES = new Set([
  "general",
  "tournaments",
  "players_rankings",
  "development",
  "coaching",
  "officiating",
  "events",
]);

const MAX_BODY_BYTES = 8_000;
const TOKEN_LIFETIME_HOURS = 24;

const json = (body: Record<string, unknown>, status = 200) =>
  NextResponse.json(body, {
    status,
    headers: {
      "Cache-Control": "no-store",
    },
  });

function cleanString(value: unknown, maxLength: number) {
  if (typeof value !== "string") return "";
  return value.trim().slice(0, maxLength);
}

export async function POST(request: Request) {
  try {
    const contentLength = Number(
      request.headers.get("content-length") || 0,
    );

    if (contentLength > MAX_BODY_BYTES) {
      return json({ error: "Request is too large." }, 413);
    }

    const rawBody = await request.text();

    if (Buffer.byteLength(rawBody, "utf8") > MAX_BODY_BYTES) {
      return json({ error: "Request is too large." }, 413);
    }

    let body: Record<string, unknown>;

    try {
      body = JSON.parse(rawBody);
    } catch {
      return json({ error: "Invalid request." }, 400);
    }

    if (!body || typeof body !== "object" || Array.isArray(body)) {
      return json({ error: "Invalid request." }, 400);
    }

    // Honeypot field: bots that fill this field receive a neutral response.
    if (cleanString(body.website, 200)) {
      return json({
        message: "If eligible, a verification email will be sent.",
      });
    }

    const email = cleanString(body.email, 254).toLowerCase();
    const fullName = cleanString(body.fullName, 100) || null;

    if (
      !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) ||
      email.length > 254
    ) {
      return json({ error: "Enter a valid email address." }, 400);
    }

    const submittedPreferences = Array.isArray(body.preferences)
      ? body.preferences
      : ["general"];

    if (
      submittedPreferences.length < 1 ||
      submittedPreferences.length > 7 ||
      !submittedPreferences.every(
        (item) =>
          typeof item === "string" &&
          ALLOWED_PREFERENCES.has(item),
      )
    ) {
      return json({ error: "Choose valid subscription topics." }, 400);
    }

    const preferences = [...new Set(submittedPreferences)];

    if (preferences.length < 1) {
      return json({ error: "Choose at least one topic." }, 400);
    }

    if (body.consent !== true) {
      return json({
        error: "Please confirm consent to receive SSLTA email updates.",
      }, 400);
    }

    // Do not create pending records if email delivery is unavailable.
    if (!isNewsletterEmailConfigured()) {
      return json({
        error: "Subscriptions are temporarily unavailable. Please try again later.",
      }, 503);
    }

    const clientIp = getClientIp(request.headers);

    if (!clientIp) {
      return json({
        error: "Unable to process this request securely. Please try again later.",
      }, 503);
    }

    const supabase = createNewsletterAdminClient();

    const ipHash = hashClientIp(clientIp);

    const { data: withinLimit, error: rateLimitError } =
      await supabase.rpc("consume_newsletter_rate_limit", {
        p_ip_hash: ipHash,
        p_window_seconds: 600,
        p_max_requests: 5,
      });

    if (rateLimitError) {
      console.error(
        "Newsletter rate-limit check failed:",
        rateLimitError.message,
      );

      return json({
        error: "Subscriptions are temporarily unavailable.",
      }, 503);
    }

    if (withinLimit !== true) {
      return json({
        error: "Too many subscription attempts. Please try again later.",
      }, 429);
    }

    const { data: existing, error: lookupError } = await supabase
      .from("newsletter_subscribers")
      .select("id,status")
      .eq("email", email)
      .maybeSingle();

    if (lookupError) {
      console.error("Newsletter subscriber lookup failed:", lookupError.message);
      return json({ error: "Unable to process your subscription." }, 503);
    }

    // An active subscriber does not need another verification email.
    if (existing?.status === "active") {
      return json({
        message: "If eligible, a verification email will be sent.",
      });
    }

    const verificationToken = createSecureToken();
    const verificationTokenHash = hashToken(verificationToken);

    const verificationExpiresAt = new Date(
      Date.now() + TOKEN_LIFETIME_HOURS * 60 * 60 * 1000,
    ).toISOString();

    const subscriberValues = {
      full_name: fullName,
      email,
      preferences,
      status: "pending",
      consent_at: new Date().toISOString(),
      consent_source: "website",
      verification_token_hash: verificationTokenHash,
      verification_expires_at: verificationExpiresAt,
      verified_at: null,
      unsubscribed_at: null,
      updated_at: new Date().toISOString(),
    };

    let subscriberId: string;

    if (existing) {
      const { data, error } = await supabase
        .from("newsletter_subscribers")
        .update(subscriberValues)
        .eq("id", existing.id)
        .select("id")
        .single();

      if (error || !data) {
        console.error(
          "Newsletter subscription update failed:",
          error?.message,
        );

        return json({
          error: "Unable to process your subscription.",
        }, 503);
      }

      subscriberId = data.id;
    } else {
      const { data, error } = await supabase
        .from("newsletter_subscribers")
        .insert(subscriberValues)
        .select("id")
        .single();

      if (error || !data) {
        // A concurrent request may have inserted the same email.
        console.error(
          "Newsletter subscription insert failed:",
          error?.message,
        );

        return json({
          error: "Unable to process your subscription. Please try again.",
        }, 503);
      }

      subscriberId = data.id;
    }

    await sendVerificationEmail({
      email,
      fullName,
      verificationToken,
      subscriberId,
    });

    return json({
      message: "Please check your inbox for the SSLTA verification email.",
    });
  } catch (error) {
    console.error(
      "Newsletter subscription request failed:",
      error instanceof Error ? error.message : "Unknown error",
    );

    return json({
      error: "Unable to process your subscription at this time.",
    }, 503);
  }
}
