import Link from "next/link";
import { redirect } from "next/navigation";
import { EXTEND_BY_MIN, getRunView, normaliseCode } from "@/modules/runs";
import { NAME_MAX } from "@/modules/crew";
import { ITEM_MAX, NOTES_MAX, QTY_MAX } from "@/modules/orders";
import { hasUsualFor } from "@/modules/runs";
import { NEW_MEMBER_NAME } from "@/modules/auth";
import { pushPublicKey } from "@/modules/notify";
import { currentUser, requestPlatform, runToken } from "@/app/_lib/session.ts";
import { RunScreen } from "./RunScreen.tsx";

export const dynamic = "force-dynamic";
// Keep the restaurant out of the tab title and browser history.
export const metadata = { title: "Chow Run", robots: { index: false } };

export default async function RunPage({
  params,
  searchParams,
}: {
  params: Promise<{ code: string }>;
  searchParams: Promise<{ started?: string }>;
}) {
  const { code: raw } = await params;
  const { started } = await searchParams;
  // Accept codes typed any way: /r/k7q-f3m -> /r/K7QF3M
  const code = normaliseCode(decodeURIComponent(raw)).replace(/[^A-Z0-9]/g, "");
  if (code !== raw) redirect(`/r/${code}`);

  const view = await getRunView(code, await runToken(code), await requestPlatform());
  if (!view) {
    return (
      <main>
        <h1>No run found</h1>
        <p className="muted">
          There&apos;s no open run with the code <strong>{code}</strong>. Check the group chat for the right code.
        </p>
        <Link href="/" className="button">
          Home
        </Link>
      </main>
    );
  }

  const user = await currentUser();
  const account = user
    ? {
        displayName: user.displayName === NEW_MEMBER_NAME ? "" : user.displayName,
        avatarSeed: user.avatarSeed,
        hasUsual: await hasUsualFor(user.id, view.restaurantName),
      }
    : null;

  return (
    <main>
      <p>
        <Link href="/">← Home</Link>
      </p>
      <RunScreen
        account={account}
        pushKey={pushPublicKey()}
        initialView={view}
        started={started === "1"}
        extendByMin={EXTEND_BY_MIN}
        limits={{ name: NAME_MAX, item: ITEM_MAX, notes: NOTES_MAX, qty: QTY_MAX }}
      />
    </main>
  );
}
