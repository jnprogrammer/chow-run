"use client";

import { useState } from "react";
import Link from "next/link";
import { verifySignInAction } from "../../account/actions.ts";

export function VerifyButton({ token, next }: { token: string; next: string }) {
  const [error, setError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);

  async function go() {
    setPending(true);
    const result = await verifySignInAction(token, next); // redirects on success
    if (result && !result.ok) setError(result.error);
    setPending(false);
  }

  if (error) {
    return (
      <div className="card">
        <p className="error" role="alert">
          {error}
        </p>
        <Link href="/signin" className="button">
          Get a new link
        </Link>
      </div>
    );
  }
  return (
    <button type="button" className="primary big" onClick={go} disabled={pending}>
      {pending ? "Signing in…" : "Sign in"}
    </button>
  );
}
