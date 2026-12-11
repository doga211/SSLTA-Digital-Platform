"use client";

import { useState } from "react";

const TOPICS = [
  { value: "general", label: "General SSLTA updates" },
  { value: "tournaments", label: "Tournaments and competitions" },
  { value: "players_rankings", label: "Players and rankings" },
  { value: "development", label: "Tennis development programmes" },
  { value: "coaching", label: "Coaching and training" },
  { value: "officiating", label: "Officiating and referees" },
  { value: "events", label: "Events and activities" },
] as const;

export default function SubscribeForm() {
  const [fullName, setFullName] = useState("");
  const [email, setEmail] = useState("");
  const [preferences, setPreferences] = useState<string[]>(["general"]);
  const [consent, setConsent] = useState(false);
  const [website, setWebsite] = useState("");
  const [loading, setLoading] = useState(false);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  const [submitted, setSubmitted] = useState(false);

  function togglePreference(value: string) {
    setPreferences((current) => {
      if (current.includes(value)) {
        return current.filter((item) => item !== value);
      }

      return [...current, value];
    });
  }

  async function submitSubscription(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();

    if (loading) return;

    setError("");
    setMessage("");

    if (preferences.length === 0) {
      setError("Please select at least one update topic.");
      return;
    }

    if (!consent) {
      setError("Please confirm your consent before subscribing.");
      return;
    }

    setLoading(true);

    try {
      const response = await fetch("/api/newsletter/subscribe", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          fullName,
          email,
          preferences,
          consent,
          website,
        }),
      });

      const result = await response.json();

      if (!response.ok) {
        setError(
          typeof result.error === "string"
            ? result.error
            : "We could not process your subscription. Please try again.",
        );
        return;
      }

      setSubmitted(true);
      setMessage(
        result.message ||
          "Please check your inbox for the SSLTA verification email.",
      );
    } catch {
      setError("A connection error occurred. Please try again.");
    } finally {
      setLoading(false);
    }
  }

  if (submitted) {
    return (
      <div className="contact-card">
        <span className="eyebrow" style={{ color: "var(--blue)" }}>
          SSLTA email subscriptions
        </span>

        <h2>Check your inbox</h2>

        <p className="form-success" role="status" aria-live="polite">
          {message}
        </p>

        <p>
          Your subscription request has been received. To activate it, open
          the verification email from SSLTA and confirm your email address.
          The verification link expires after 24 hours.
        </p>

        <p style={{ fontSize: 13, color: "var(--muted, #667085)" }}>
          If the message does not appear, check your spam or junk folder.
        </p>

        <a className="btn btn-blue" href="/">
          Return to SSLTA
        </a>
      </div>
    );
  }

  return (
    <form className="contact-card" onSubmit={submitSubscription}>
      <span className="eyebrow" style={{ color: "var(--blue)" }}>
        SSLTA email subscriptions
      </span>

      <h2>Subscribe to SSLTA updates</h2>

      <p>
        Receive news from South Sudan Lawn Tennis Association, including
        competitions, player achievements, development programmes and
        important federation announcements.
      </p>

      {error && (
        <p className="form-error" role="alert">
          {error}
        </p>
      )}

      <div style={{ display: "grid", gap: 16, marginTop: 24 }}>
        <div>
          <label
            htmlFor="newsletter-full-name"
            style={{ display: "block", fontWeight: 600, marginBottom: 8 }}
          >
            Full name <span style={{ fontWeight: 400 }}>(optional)</span>
          </label>

          <input
            id="newsletter-full-name"
            type="text"
            name="fullName"
            autoComplete="name"
            maxLength={100}
            value={fullName}
            onChange={(event) => setFullName(event.target.value)}
            placeholder="Your full name"
            style={{
              width: "100%",
              padding: "12px 14px",
              border: "1px solid var(--border, #d0d5dd)",
              borderRadius: 8,
              font: "inherit",
            }}
          />
        </div>

        <div>
          <label
            htmlFor="newsletter-email"
            style={{ display: "block", fontWeight: 600, marginBottom: 8 }}
          >
            Email address <span aria-hidden="true">*</span>
          </label>

          <input
            id="newsletter-email"
            type="email"
            name="email"
            autoComplete="email"
            maxLength={254}
            required
            value={email}
            onChange={(event) => setEmail(event.target.value)}
            placeholder="you@example.com"
            style={{
              width: "100%",
              padding: "12px 14px",
              border: "1px solid var(--border, #d0d5dd)",
              borderRadius: 8,
              font: "inherit",
            }}
          />
        </div>

        <fieldset
          style={{
            border: "1px solid var(--border, #d0d5dd)",
            borderRadius: 8,
            padding: 16,
            minWidth: 0,
          }}
        >
          <legend style={{ fontWeight: 600, padding: "0 6px" }}>
            What would you like to receive?
          </legend>

          <p style={{ fontSize: 13, marginTop: 0 }}>
            Select one or more topics.
          </p>

          <div style={{ display: "grid", gap: 13 }}>
            {TOPICS.map((topic) => (
              <label
                key={topic.value}
                style={{
                  display: "flex",
                  alignItems: "center",
                  gap: 10,
                  cursor: "pointer",
                }}
              >
                <input
                  type="checkbox"
                  value={topic.value}
                  checked={preferences.includes(topic.value)}
                  onChange={() => togglePreference(topic.value)}
                  style={{ width: 17, height: 17, flexShrink: 0 }}
                />
                <span>{topic.label}</span>
              </label>
            ))}
          </div>
        </fieldset>

        <label
          style={{
            display: "flex",
            alignItems: "flex-start",
            gap: 10,
            lineHeight: 1.6,
            cursor: "pointer",
          }}
        >
          <input
            type="checkbox"
            checked={consent}
            onChange={(event) => setConsent(event.target.checked)}
            required
            style={{ width: 17, height: 17, marginTop: 4, flexShrink: 0 }}
          />

          <span>
            I agree to receive email updates from the South Sudan Lawn
            Tennis Association according to the topics selected above. I
            understand that I can unsubscribe at any time.
          </span>
        </label>

        {/* Honeypot field for automated spam submissions. */}
        <div
          aria-hidden="true"
          style={{
            position: "absolute",
            width: 1,
            height: 1,
            padding: 0,
            margin: -1,
            overflow: "hidden",
            clip: "rect(0, 0, 0, 0)",
            whiteSpace: "nowrap",
            border: 0,
          }}
        >
          <label htmlFor="newsletter-website">Leave this field empty</label>
          <input
            id="newsletter-website"
            type="text"
            name="website"
            tabIndex={-1}
            autoComplete="off"
            value={website}
            onChange={(event) => setWebsite(event.target.value)}
          />
        </div>

        <button
          className="btn btn-blue"
          type="submit"
          disabled={loading}
          style={{ width: "100%", cursor: loading ? "wait" : "pointer" }}
        >
          {loading ? "Submitting..." : "Subscribe to SSLTA updates"}
        </button>

        <p style={{ fontSize: 12, margin: 0, textAlign: "center" }}>
          You must verify your email address before your subscription becomes
          active. Your email address will not be displayed publicly.
        </p>
      </div>
    </form>
  );
}
