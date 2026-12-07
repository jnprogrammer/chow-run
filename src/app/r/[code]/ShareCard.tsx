"use client";

import { useState } from "react";

/** Get the run into the group chat: the phone's share sheet, or copy the link and code. */
export function ShareCard({ code, title, startOpen }: { code: string; title: string; startOpen: boolean }) {
  const [copied, setCopied] = useState<string | null>(null);
  const link = typeof window === "undefined" ? `/r/${code}` : `${window.location.origin}/r/${code}`;
  const text = `Join the crew for ${title}. Code ${code}`;

  async function copy(what: string, value: string) {
    try {
      await navigator.clipboard.writeText(value);
      setCopied(what);
      setTimeout(() => setCopied(null), 2000);
    } catch {
      setCopied(null);
    }
  }

  async function share() {
    if (navigator.share) {
      try {
        await navigator.share({ title, text, url: link });
        return;
      } catch {
        // Cancelled or unavailable: fall through to copying.
      }
    }
    await copy("link", `${text}\n${link}`);
  }

  return (
    <details className="card" open={startOpen}>
      <summary style={{ fontWeight: 600, cursor: "pointer" }}>Share with the crew</summary>
      <div className="stack" style={{ marginTop: 12 }}>
        <p className="muted small" style={{ margin: 0 }}>
          Drop the link or code in the group chat.
        </p>
        <div className="code" data-testid="run-code">
          {code}
        </div>
        <button type="button" className="primary big" onClick={share}>
          Share
        </button>
        <div className="row">
          <button type="button" onClick={() => copy("link", link)}>
            {copied === "link" ? "Copied!" : "Copy link"}
          </button>
          <button type="button" onClick={() => copy("code", code)}>
            {copied === "code" ? "Copied!" : "Copy code"}
          </button>
        </div>
      </div>
    </details>
  );
}
