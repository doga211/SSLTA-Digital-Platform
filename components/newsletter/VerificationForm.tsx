"use client";

import { useState } from "react";
import Link from "next/link";

export default function VerificationForm({ token }: { token: string }) {
  const [loading, setLoading] = useState(false);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  const [confirmed, setConfirmed] = useState(false);

  async function confirmSubscription() {
    if (loading || confirmed) return;

    setLoading(true);
    setError("");
    setMessage("");

    try {
      const response = await fetch("/api/newsletter/verify", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({ token }),
      });

      const result = await response.json();

      if (!response.ok) {
        setError(
          typeof result.error === "string"
            ? result.error
            : "Verification could not be completed.",
        );
        return;
      }

      setConfirmed(true);
      setMessage(
        result.message || "Your SSLTA subscription is confirmed.",
      );
    } catch {
      setError("A connection error occurred. Please try again.");
    } finally {
      setLoading(false);
    }
  }

  if (!token) {
    return (
      <div className="contact-card">
        <h2>Verification link unavailable</h2>
        <p>This link is missing its verification token.</p>
        <Link className="btn btn-blue" href="/subscribe">
          Return to subscriptions
        </Link>
      </div>
    );
  }

  return (
    <div className="contact-card">
      <span className="eyebrow" style={{ color: "var(--blue)" }}>
        SSLTA email subscriptions
      </span>

      <h2>{confirmed ? "Subscription confirmed" : "Confirm your email"}</h2>

      {confirmed ? (
        <>
          <p className="form-success" role="status" aria-live="polite">
            {message}
          </p>

          <p>
            Thank you for staying connected with South Sudan tennis.
          </p>

          <Link className="btn btn-blue" href="/">
            Return to SSLTA
          </Link>
        </>
      ) : (
        <>
          <p>
            Confirm your email address to activate your SSLTA newsletter
            subscription and receive the updates you selected.
          </p>

          {error && (
            <p className="form-error" role="alert">
              {error}
            </p>
          )}

          <button
            className="btn btn-blue"
            type="button"
            onClick={confirmSubscription}
            disabled={loading}
          >
            {loading ? "Confirming..." : "Confirm subscription"}
          </button>

          <p style={{ marginTop: 16, fontSize: 13 }}>
            If you did not request this subscription, you can leave this
            page without confirming.
          </p>
        </>
      )}
    </div>
  );
}
