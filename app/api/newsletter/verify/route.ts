import { NextResponse } from "next/server";
import { createNewsletterAdminClient } from "@/lib/newsletter/admin-client";
import {
  createSecureToken,
  hashToken,
} from "@/lib/newsletter/tokens";
import { sendWelcomeEmail } from "@/lib/newsletter/email";
import { readLimitedJsonBody } from "@/lib/newsletter/read-json-body";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

function json(body: Record<string, unknown>, status = 200) {
  return NextResponse.json(body, {
    status,
    headers: { "Cache-Control": "no-store" },
  });
}

export async function POST(request: Request) {
  try {
    const parsedBody = await readLimitedJsonBody(request);

    if (!parsedBody.ok) {
      return json(
        {
          error:
            parsedBody.status === 413
              ? "Verification request is too large."
              : "Invalid verification request.",
        },
        parsedBody.status,
      );
    }

    const body = parsedBody.value;

    if (!body || typeof body !== "object" || Array.isArray(body)) {
      return json({ error: "Invalid verification request." }, 400);
    }

    const token = (body as Record<string, unknown>).token;

    if (
      typeof token !== "string" ||
      token.length !== 43 ||
      !/^[A-Za-z0-9_-]+$/.test(token)
    ) {
      return json({
        error: "This verification link is invalid or has expired.",
      }, 400);
    }

    const now = new Date().toISOString();
    const verificationHash = hashToken(token);
    const unsubscribeToken = createSecureToken();
    const unsubscribeHash = hashToken(unsubscribeToken);

    const supabase = createNewsletterAdminClient();

    // The conditional update makes verification single-use.
    const { data: subscriber, error } = await supabase
      .from("newsletter_subscribers")
      .update({
        status: "active",
        verified_at: now,
        verification_token_hash: null,
        verification_expires_at: null,
        unsubscribe_token_hash: unsubscribeHash,
        updated_at: now,
      })
      .eq("verification_token_hash", verificationHash)
      .eq("status", "pending")
      .gt("verification_expires_at", now)
      .select("id,email,full_name")
      .maybeSingle();

    if (error) {
      console.error("Newsletter verification database error:", error.message);
      return json({
        error: "We could not complete verification. Please try again later.",
      }, 503);
    }

    if (!subscriber) {
      return json({
        error: "This verification link is invalid, expired, or has already been used.",
      }, 400);
    }

    // Activation is complete. A welcome-email failure must not undo consent.
    try {
      await sendWelcomeEmail({
        email: subscriber.email,
        fullName: subscriber.full_name,
        subscriberId: subscriber.id,
        unsubscribeToken,
      });
    } catch (emailError) {
      console.error(
        "SSLTA welcome email could not be sent:",
        emailError instanceof Error ? emailError.message : "Unknown error",
      );
    }

    return json({
      message: "Your SSLTA email subscription is now confirmed.",
    });
  } catch (error) {
    console.error(
      "Newsletter verification failed:",
      error instanceof Error ? error.message : "Unknown error",
    );

    return json({
      error: "We could not complete verification. Please try again later.",
    }, 503);
  }
}
