"use client";

import { useActionState } from "react";
import { requestSignInAction } from "../account/actions.ts";

export function SignInForm({ next, devHint }: { next: string; devHint: boolean }) {
  const [state, action, pending] = useActionState(requestSignInAction, null);

  if (state?.ok) {
    return (
      <div className="card" role="status">
        <h2>Check your email</h2>
        <p style={{ margin: 0 }}>We sent you a sign-in link. It works once and expires in 15 minutes.</p>
        {devHint ? (
          <p className="muted small" style={{ marginTop: 8, marginBottom: 0 }}>
            Running locally: the link is printed in the terminal running <code>npm run dev</code>.
          </p>
        ) : null}
      </div>
    );
  }

  return (
    <form action={action} className="card">
      <div className="field">
        <label htmlFor="email">Email</label>
        <input id="email" name="email" type="email" autoComplete="email" inputMode="email" required maxLength={254} />
        <p className="muted small" style={{ marginTop: 4 }}>
          Any personal email works. We only use it to send sign-in links.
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
