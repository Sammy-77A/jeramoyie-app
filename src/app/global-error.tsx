"use client";

/**
 * Last resort: the root layout itself failed, so no stylesheet is guaranteed.
 * Everything here is inline so it renders even when nothing else does.
 */
export default function GlobalError({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  return (
    <html lang="en">
      <body
        style={{
          margin: 0,
          minHeight: "100vh",
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          padding: "2rem",
          background: "#f4f1ea",
          fontFamily: "'Open Sans', system-ui, -apple-system, Segoe UI, sans-serif",
          color: "#16181c",
        }}
      >
        <div
          style={{
            maxWidth: 560,
            width: "100%",
            background: "#ffffff",
            border: "1px solid #dedbd5",
            padding: "2.5rem 2.25rem",
          }}
        >
          <div style={{ display: "flex", alignItems: "center", gap: 12 }}>
            <span
              style={{
                display: "flex",
                height: 40,
                width: 40,
                alignItems: "center",
                justifyContent: "center",
                background: "#9f1321",
                color: "#fff",
                fontSize: 18,
                fontWeight: 600,
              }}
            >
              J
            </span>
            <span style={{ lineHeight: 1.25 }}>
              <span style={{ display: "block", fontSize: 15, fontWeight: 600, letterSpacing: "-0.01em" }}>
                Jeramoyie
              </span>
              <span
                style={{
                  display: "block",
                  fontSize: 10,
                  fontWeight: 600,
                  letterSpacing: "0.22em",
                  textTransform: "uppercase",
                  color: "#6b7078",
                }}
              >
                Savings &amp; Credit
              </span>
            </span>
          </div>

          <p
            style={{
              margin: "2rem 0 0",
              fontSize: 11,
              fontWeight: 600,
              letterSpacing: "0.18em",
              textTransform: "uppercase",
              color: "#9f1321",
            }}
          >
            Service unavailable
          </p>
          <h1 style={{ margin: "0.75rem 0 0", fontSize: 30, fontWeight: 300, letterSpacing: "-0.02em", lineHeight: 1.1 }}>
            Jeramoyie could not start.
          </h1>
          <p style={{ margin: "1rem 0 0", fontSize: 14, lineHeight: 1.65, color: "#4c5158" }}>
            The application failed before the first page loaded. Nothing was changed: no money moved and no
            record was written. Reload the page in a minute; if the message repeats, tell an office bearer and
            quote the reference below.
          </p>

          <div style={{ display: "flex", flexWrap: "wrap", gap: 12, marginTop: "2rem" }}>
            <button
              type="button"
              onClick={reset}
              style={{
                border: "1px solid #7d0f1a",
                background: "#9f1321",
                color: "#fff",
                padding: "0.7rem 1.4rem",
                fontSize: 11.5,
                fontWeight: 600,
                letterSpacing: "0.14em",
                textTransform: "uppercase",
                cursor: "pointer",
              }}
            >
              Reload
            </button>
            <a
              href="/"
              style={{
                border: "1px solid #c2beb7",
                color: "#16181c",
                padding: "0.7rem 1.4rem",
                fontSize: 11.5,
                fontWeight: 600,
                letterSpacing: "0.14em",
                textTransform: "uppercase",
                textDecoration: "none",
              }}
            >
              Home page
            </a>
          </div>

          <p style={{ margin: "2rem 0 0", borderTop: "1px solid #dedbd5", paddingTop: "1rem", fontSize: 12, color: "#6b7078" }}>
            Reference <span style={{ color: "#16181c" }}>{error.digest ?? "none"}</span>
          </p>
        </div>
      </body>
    </html>
  );
}
