"use client";

import { useActionState } from "react";
import { requestLinkAction } from "@/app/account-actions.ts";

export function SignInForm({ next }: { next: string }) {
  const [state, action, pending] = useActionState(requestLinkAction, null);

  if (state?.ok) {
    return (
      <section className="card" data-testid="link-sent">
        <h2>Check your email</h2>
        <p>We sent you a sign-in link. It works once and expires in 15 minutes.</p>
        <p className="muted small">
          Not there? Check spam or junk. Military mail filters can hold messages for a while. Running Chow Run on your own
          computer? The link is printed in the terminal running <code>npm run dev</code>.
        </p>
      </section>
    );
  }

  return (
    <form action={action} className="card" aria-label="Sign in">
      <div className="field">
        <label htmlFor="email">Email</label>
        <input id="email" name="email" type="email" autoComplete="email" inputMode="email" placeholder="you@example.com" required />
        <p className="muted small" style={{ marginTop: 4 }}>
          A personal address is fine. We only use it to send sign-in links.
        </p>
      </div>
      <input type="hidden" name="next" value={next} />
      {state && !state.ok ? (
        <p className="error" role="alert">
          {state.error}
        </p>
      ) : null}
      <button type="submit" className="primary big" disabled={pending}>
        {pending ? "Sending…" : "Email me a sign-in link"}
      </button>
    </form>
  );
}
