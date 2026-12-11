"use client";

import { useState } from "react";
import Link from "next/link";

export default function UnsubscribeForm({ token }: { token: string }) {
  const [loading, setLoading] = useState(false);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  const [confirmed, setConfirmed] = useState(false);

  async function confirmUnsubscribe() {
    if (loading || confirmed) return;

    setLoading(true);
    setError("");
    setMessage("");

    try {
      const response = await fetch("/api/newsletter/unsubscribe", {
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
            : "We could not process your request.",
        );
        return;
      }

      setConfirmed(true);
      setMessage(
        result.message || "You have been unsubscribed from SSLTA updates.",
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
        <h2>Unsubscribe link unavailable</h2>
        <p>This link is missing its unsubscribe token.</p>
        <Link className="btn btn-blue" href="/">
          Return to SSLTA
        </Link>
      </div>
    );
  }

  return (
    <div className="contact-card">
      <span className="eyebrow" style={{ color: "var(--blue)" }}>
        SSLTA email subscriptions
      </span>

      <h2>{confirmed ? "You have unsubscribed" : "Unsubscribe from updates"}</h2>

      {confirmed ? (
        <>
          <p className="form-success" role="status" aria-live="polite">
            {message}
          </p>

          <p>
            You will no longer receive SSLTA newsletter updates at this
            subscription address.
          </p>

          <Link className="btn btn-blue" href="/">
            Return to SSLTA
          </Link>
        </>
      ) : (
        <>
          <p>
            You are about to unsubscribe from South Sudan Lawn Tennis
            Association email updates.
          </p>

          {error && (
            <p className="form-error" role="alert">
              {error}
            </p>
          )}

          <button
            className="btn btn-blue"
            type="button"
            onClick={confirmUnsubscribe}
            disabled={loading}
          >
            {loading ? "Processing..." : "Confirm unsubscribe"}
          </button>

          <p style={{ marginTop: 16, fontSize: 13 }}>
            Changed your mind? You can leave this page without unsubscribing.
          </p>
        </>
      )}
    </div>
  );
}
