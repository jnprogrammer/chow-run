import Link from "next/link";
import { RUN_RETENTION_DAYS } from "@/modules/runs";
import { SESSION_DAYS, LINK_TTL_MIN } from "@/modules/auth";

export const metadata = { title: "Privacy · Chow Run" };

/** Plain-language privacy page. Keep it true: update it whenever what we store changes. */
export default function PrivacyPage() {
  return (
    <main className="prose">
      <p>
        <Link href="/">← Home</Link>
      </p>
      <h1>Privacy</h1>
      <p className="muted">The short version: Chow Run keeps as little as it can, for as short a time as it can.</p>

      <h2>What we never collect</h2>
      <ul>
        <li>
          <strong>Location.</strong> Chow Run never asks where you are. &quot;Find it&quot; just opens your own maps app with the
          restaurant&apos;s name; your maps app may remember that search, but we don&apos;t see it.
        </li>
        <li>
          <strong>Photos.</strong> There are no uploads. Avatars are patterns generated from a random code, not from your name or email.
        </li>
        <li>
          <strong>Unit, rank or base.</strong> We never ask. A squad is just a name its members choose. Please don&apos;t put unit details in
          run or squad names.
        </li>
        <li>
          <strong>Money or bank details.</strong> Chow Run never handles money. Pay buttons open Venmo, Cash App or PayPal (or show what to
          copy for Zelle); we only record what people say they sent.
        </li>
        <li>
          <strong>Tracking.</strong> No ads, no analytics trackers, no third-party scripts.
        </li>
      </ul>

      <h2>What we keep, and for how long</h2>
      <ul>
        <li>
          <strong>Runs:</strong> the restaurant name (or nickname) and date, the names people type, their orders and payment status.
          Deleted automatically {RUN_RETENTION_DAYS} days after the run.
        </li>
        <li>
          <strong>Accounts (optional):</strong> your email, the name you choose, your avatar code, saved pay handles, allergies or things to
          avoid, your usuals and squads. Kept until you remove them, or until you delete your account from your profile page.
        </li>
        <li>
          <strong>Sign-in:</strong> links work once and expire after {LINK_TTL_MIN} minutes. Staying signed in lasts {SESSION_DAYS} days per
          device. We store only scrambled versions (hashes) of links and sign-in cookies.
        </li>
        <li>
          <strong>Alerts:</strong> if you turn them on, your browser&apos;s push address. Pushes are sent empty; your phone then fetches
          the message straight from Chow Run, so its content never passes through Apple&apos;s or Google&apos;s push services. Messages are
          deleted after 7 days.
        </li>
      </ul>

      <h2>Who sees what</h2>
      <ul>
        <li>The crew on a run sees the run title, how many orders there are, and their own order and payments.</li>
        <li>
          The runner sees everyone&apos;s orders, tips and payment status for that run, plus any allergies or things to avoid you&apos;ve saved.
        </li>
        <li>Tips, payment status, reminders and payment-history notes are only ever between you and the runner.</li>
      </ul>

      <h2>Email</h2>
      <p>We only email you sign-in links you asked for. Plain text, no tracking.</p>

      <h2>Open source</h2>
      <p>
        Chow Run is free software under the AGPL-3.0. You can read exactly what it does, or run your own copy:{" "}
        <a href="https://github.com/jnprogrammer/chow-run">github.com/jnprogrammer/chow-run</a>. Questions or problems? Open an issue
        there.
      </p>
    </main>
  );
}
