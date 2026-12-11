import { NextResponse } from "next/server";
import { createNewsletterAdminClient } from "@/lib/newsletter/admin-client";
import { hashToken } from "@/lib/newsletter/tokens";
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
              ? "Unsubscribe request is too large."
              : "Invalid unsubscribe request.",
        },
        parsedBody.status,
      );
    }

    const body = parsedBody.value;

    if (!body || typeof body !== "object" || Array.isArray(body)) {
      return json({ error: "Invalid unsubscribe request." }, 400);
    }

    const token = (body as Record<string, unknown>).token;

    if (
      typeof token !== "string" ||
      token.length !== 43 ||
      !/^[A-Za-z0-9_-]+$/.test(token)
    ) {
      return json({
        error: "This unsubscribe link is invalid or has already been used.",
      }, 400);
    }

    const now = new Date().toISOString();
    const tokenHash = hashToken(token);
    const supabase = createNewsletterAdminClient();

    // Only an active subscription with this exact token can be changed.
    const { data: subscriber, error } = await supabase
      .from("newsletter_subscribers")
      .update({
        status: "unsubscribed",
        unsubscribed_at: now,
        unsubscribe_token_hash: null,
        updated_at: now,
      })
      .eq("unsubscribe_token_hash", tokenHash)
      .eq("status", "active")
      .select("id")
      .maybeSingle();

    if (error) {
      console.error("Newsletter unsubscribe database error:", error.message);

      return json({
        error: "We could not process your request. Please try again later.",
      }, 503);
    }

    if (!subscriber) {
      return json({
        error: "This unsubscribe link is invalid or has already been used.",
      }, 400);
    }

    return json({
      message: "You have successfully unsubscribed from SSLTA email updates.",
    });
  } catch (error) {
    console.error(
      "Newsletter unsubscribe failed:",
      error instanceof Error ? error.message : "Unknown error",
    );

    return json({
      error: "We could not process your request. Please try again later.",
    }, 503);
  }
}
