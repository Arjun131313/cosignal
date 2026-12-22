"use client";

/** Only when the whole page frame fails, so it brings its own styles and uses nothing else from the app. */
export default function GlobalError({ error, retry }: { error: unknown; retry: () => void }) {
  const reference = typeof error === "object" && error !== null && "digest" in error ? String(error.digest) : null;
  return (
    <html lang="en-GB">
      <body style={{ margin: 0, fontFamily: "system-ui, sans-serif", color: "#121926", background: "#fff" }}>
        <title>This page did not load</title>
        <main style={{ maxWidth: "36rem", margin: "0 auto", padding: "5rem 1.5rem", lineHeight: 1.6 }}>
          <h1 style={{ fontSize: "2rem", lineHeight: 1.2 }}>This page did not load</h1>
          <p>Something went wrong on our side. If you had just pressed a button, check whether it worked before you press it again.</p>
          {reference && <p>If you write to us about it, please quote reference {reference}.</p>}
          <button type="button" onClick={retry} style={{ font: "inherit", padding: "0.6rem 1rem", borderRadius: 8, border: "1px solid #121926", background: "#121926", color: "#fff", cursor: "pointer" }}>
            Try again
          </button>
        </main>
      </body>
    </html>
  );
}
