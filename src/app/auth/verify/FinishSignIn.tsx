"use client";

import Link from "next/link";
import { useActionState } from "react";
import { finishSignInAction } from "@/app/account-actions.ts";

export function FinishSignIn({ token, next }: { token: string; next: string }) {
  const [state, action, pending] = useActionState(finishSignInAction, null);
  return (
    <form action={action} className="card" aria-label="Finish signing in">
      <input type="hidden" name="token" value={token} />
      <input type="hidden" name="next" value={next} />
      {state && !state.ok ? (
        <>
          <p className="error" role="alert">
            {state.error}
          </p>
          <Link href="/signin" className="button">
            Get a new link
          </Link>
        </>
      ) : (
        <button type="submit" className="primary big" disabled={pending}>
          {pending ? "Signing in…" : "Finish signing in"}
        </button>
      )}
    </form>
  );
}
