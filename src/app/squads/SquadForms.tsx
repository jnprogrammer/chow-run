"use client";

import { useActionState, useState } from "react";
import { useRouter } from "next/navigation";
import {
  createSquadAction,
  joinSquadAction,
  leaveSquadAction,
  refreshInviteAction,
  removeSquadMemberAction,
} from "@/app/account-actions.ts";

export function CreateSquadForm() {
  const [state, action, pending] = useActionState(createSquadAction, null);
  return (
    <form action={action} className="card" aria-label="Start a squad">
      <h2>Start a squad</h2>
      <div className="field">
        <label htmlFor="squadName">Squad name</label>
        <input id="squadName" name="name" maxLength={40} placeholder="Second squad" required autoComplete="off" />
        <p className="muted small" style={{ marginTop: 4 }}>
          Something only your people will recognise. Never a unit designation or location.
        </p>
      </div>
      {state && !state.ok ? (
        <p className="error" role="alert">
          {state.error}
        </p>
      ) : null}
      <button type="submit" className="primary" disabled={pending}>
        Start the squad
      </button>
    </form>
  );
}

export function InviteCard({ url, isAdmin, squadId }: { url: string; isAdmin: boolean; squadId: string }) {
  const router = useRouter();
  const [copied, setCopied] = useState(false);
  async function share() {
    try {
      if (navigator.share) {
        await navigator.share({ title: "Join my squad on Chow Run", url });
        return;
      }
    } catch {
      // fall back to copying
    }
    try {
      await navigator.clipboard.writeText(url);
      setCopied(true);
      setTimeout(() => setCopied(false), 1500);
    } catch {
      setCopied(false);
    }
  }
  return (
    <section className="card">
      <h2>Invite people</h2>
      <p className="muted small">Anyone with this link can join after signing in. Share it in the group chat.</p>
      <p>
        <code data-testid="invite-url" style={{ wordBreak: "break-all" }}>
          {url}
        </code>
      </p>
      <div className="row">
        <button type="button" className="primary" onClick={share}>
          {copied ? "Copied" : "Share link"}
        </button>
        {isAdmin ? (
          <button
            type="button"
            className="link"
            onClick={async () => {
              await refreshInviteAction(squadId);
              router.refresh();
            }}
          >
            New link (old one stops working)
          </button>
        ) : null}
      </div>
    </section>
  );
}

export function RemoveMemberButton({ squadId, userId, name }: { squadId: string; userId: string; name: string }) {
  const router = useRouter();
  const [confirm, setConfirm] = useState(false);
  if (!confirm) {
    return (
      <button type="button" className="link" onClick={() => setConfirm(true)} aria-label={`Remove ${name}`}>
        Remove
      </button>
    );
  }
  return (
    <span className="row" style={{ gap: 4 }}>
      <button
        type="button"
        className="link"
        onClick={async () => {
          await removeSquadMemberAction(squadId, userId);
          router.refresh();
        }}
      >
        Yes, remove
      </button>
      <button type="button" className="link" onClick={() => setConfirm(false)}>
        Cancel
      </button>
    </span>
  );
}

export function LeaveSquadButton({ squadId }: { squadId: string }) {
  const [confirm, setConfirm] = useState(false);
  return confirm ? (
    <span className="row">
      <button type="button" onClick={() => leaveSquadAction(squadId)}>
        Yes, leave
      </button>
      <button type="button" className="link" onClick={() => setConfirm(false)}>
        Cancel
      </button>
    </span>
  ) : (
    <button type="button" className="link" onClick={() => setConfirm(true)}>
      Leave this squad
    </button>
  );
}

export function JoinSquadForm({ code, name }: { code: string; name: string }) {
  const [state, action, pending] = useActionState(joinSquadAction, null);
  return (
    <form action={action} className="card" aria-label="Join the squad">
      <p>
        You&apos;ve been invited to <strong>{name}</strong>.
      </p>
      <input type="hidden" name="code" value={code} />
      {state && !state.ok ? (
        <p className="error" role="alert">
          {state.error}
        </p>
      ) : null}
      <button type="submit" className="primary big" disabled={pending}>
        Join {name}
      </button>
    </form>
  );
}
