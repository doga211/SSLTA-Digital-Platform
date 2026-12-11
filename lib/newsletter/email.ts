import "server-only";

import { Resend } from "resend";

type VerificationEmailInput = {
  email: string;
  fullName: string | null;
  verificationToken: string;
  subscriberId: string;
};

function escapeHtml(value: string) {
  return value.replace(/[&<>"']/g, (character) => {
    const entities: Record<string, string> = {
      "&": "&amp;",
      "<": "&lt;",
      ">": "&gt;",
      '"': "&quot;",
      "'": "&#39;",
    };

    return entities[character];
  });
}

export function isNewsletterEmailConfigured() {
  return Boolean(
    process.env.RESEND_API_KEY &&
      process.env.RESEND_FROM_EMAIL &&
      process.env.NEWSLETTER_TOKEN_SECRET,
  );
}

export async function sendVerificationEmail({
  email,
  fullName,
  verificationToken,
  subscriberId,
}: VerificationEmailInput) {
  const apiKey = process.env.RESEND_API_KEY;
  const from = process.env.RESEND_FROM_EMAIL;

  if (!apiKey || !from) {
    throw new Error("Resend email delivery is not configured.");
  }

  const siteUrl = (
    process.env.SSLTA_SITE_URL || "https://sslta.ss"
  ).replace(/\/+$/, "");

  const verificationUrl = new URL(
    "/newsletter/verify",
    siteUrl,
  );

  verificationUrl.searchParams.set("token", verificationToken);

  const greeting = fullName
    ? `Hello ${escapeHtml(fullName)},`
    : "Hello,";

  const resend = new Resend(apiKey);

  const { data, error } = await resend.emails.send(
    {
      from,
      to: [email],
      subject: "Verify your SSLTA email subscription",
      html: `
        <!doctype html>
        <html lang="en">
          <body style="margin:0;padding:32px;background:#f4f6f8;font-family:Arial,sans-serif;color:#17202a">
            <div style="max-width:600px;margin:auto;background:#ffffff;padding:32px;border-radius:12px">
              <h1 style="color:#126b3a">South Sudan Lawn Tennis Association</h1>
              <p>${greeting}</p>
              <p>Thank you for subscribing to SSLTA updates.</p>
              <p>Please verify your email address to activate your subscription.</p>
              <p style="margin:32px 0">
                <a href="${verificationUrl.toString()}"
                   style="background:#126b3a;color:#ffffff;padding:14px 22px;text-decoration:none;border-radius:6px">
                  Verify my email
                </a>
              </p>
              <p>This verification link expires in 24 hours.</p>
              <p>If you did not request this subscription, you can ignore this email.</p>
              <hr style="border:0;border-top:1px solid #e5e7eb;margin:28px 0" />
              <p style="font-size:12px;color:#667085">
                South Sudan Lawn Tennis Association<br />
                <a href="https://sslta.ss">sslta.ss</a>
              </p>
            </div>
          </body>
        </html>
      `,
      text: [
        fullName ? `Hello ${fullName},` : "Hello,",
        "",
        "Thank you for subscribing to SSLTA updates.",
        "Verify your email address using this link:",
        verificationUrl.toString(),
        "",
        "This link expires in 24 hours.",
        "If you did not request this subscription, ignore this email.",
      ].join("\n"),
    },
    {
      idempotencyKey: `sslta-newsletter-verification/${subscriberId}/${verificationToken.slice(0, 16)}`,
    },
  );

  if (error) {
    console.error("SSLTA verification email failed:", {
      name: error.name,
      statusCode: error.statusCode,
    });

    throw new Error("Unable to send the verification email.");
  }

  if (!data?.id) {
    throw new Error("Resend did not confirm email acceptance.");
  }

  return { emailId: data.id };
}

type WelcomeEmailInput = {
  email: string;
  fullName: string | null;
  subscriberId: string;
  unsubscribeToken: string;
};

export async function sendWelcomeEmail({
  email,
  fullName,
  subscriberId,
  unsubscribeToken,
}: WelcomeEmailInput) {
  const apiKey = process.env.RESEND_API_KEY;
  const from = process.env.RESEND_FROM_EMAIL;

  if (!apiKey || !from) {
    throw new Error("Resend email delivery is not configured.");
  }

  const siteUrl = (
    process.env.SSLTA_SITE_URL || "https://sslta.ss"
  ).replace(/\/+$/, "");

  const unsubscribeUrl = new URL("/newsletter/unsubscribe", siteUrl);
  unsubscribeUrl.searchParams.set("token", unsubscribeToken);

  const greeting = fullName
    ? `Hello ${escapeHtml(fullName)},`
    : "Hello,";

  const resend = new Resend(apiKey);

  const { data, error } = await resend.emails.send(
    {
      from,
      to: [email],
      subject: "Welcome to SSLTA updates",
      html: `
        <!doctype html>
        <html lang="en">
          <body style="margin:0;padding:32px;background:#f4f6f8;font-family:Arial,sans-serif;color:#17202a">
            <div style="max-width:600px;margin:auto;background:#ffffff;padding:32px;border-radius:12px">
              <h1 style="color:#126b3a">Welcome to SSLTA updates</h1>
              <p>${greeting}</p>
              <p>Your email address has been verified and your subscription is active.</p>
              <p>You will receive updates according to the topics you selected.</p>
              <p style="margin-top:28px">
                <a href="https://sslta.ss"
                   style="background:#126b3a;color:#ffffff;padding:12px 20px;text-decoration:none;border-radius:6px">
                  Visit SSLTA
                </a>
              </p>
              <hr style="border:0;border-top:1px solid #e5e7eb;margin:28px 0" />
              <p style="font-size:12px;color:#667085">
                You can unsubscribe at any time using this link:
                <a href="${unsubscribeUrl.toString()}">Unsubscribe from SSLTA emails</a>
              </p>
              <p style="font-size:12px;color:#667085">
                South Sudan Lawn Tennis Association · sslta.ss
              </p>
            </div>
          </body>
        </html>
      `,
      text: [
        fullName ? `Hello ${fullName},` : "Hello,",
        "",
        "Your email address has been verified and your SSLTA subscription is active.",
        "You will receive updates according to the topics you selected.",
        "",
        `Unsubscribe: ${unsubscribeUrl.toString()}`,
        "",
        "South Sudan Lawn Tennis Association",
        "https://sslta.ss",
      ].join("\n"),
    },
    {
      idempotencyKey: `sslta-newsletter-welcome/${subscriberId}`,
    },
  );

  if (error || !data?.id) {
    console.error("SSLTA welcome email delivery was not accepted:", {
      name: error?.name,
      statusCode: error?.statusCode,
    });
    throw new Error("Unable to send the welcome email.");
  }

  return { emailId: data.id };
}
