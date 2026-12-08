import Link from "next/link";
import { CUTOFF_QUICK_PICKS_MIN, MAX_CUTOFF_MIN, NICKNAME_MAX, RESTAURANT_MAX } from "@/modules/runs";
import { NAME_MAX } from "@/modules/crew";
import { NEW_MEMBER_NAME } from "@/modules/auth";
import { listMySquads } from "@/modules/squads";
import { currentUser } from "@/app/_lib/session.ts";
import { NewRunForm } from "./NewRunForm.tsx";

export const metadata = { title: "Start a run · Chow Run" };

export const dynamic = "force-dynamic";

export default async function NewRunPage({ searchParams }: { searchParams: Promise<{ squad?: string; restaurant?: string }> }) {
  const { squad, restaurant } = await searchParams;
  const user = await currentUser();
  const squads = user ? (await listMySquads(user.id)).map((s) => ({ id: s.id, name: s.name })) : [];
  return (
    <main>
      <p>
        <Link href="/">← Home</Link>
      </p>
      <h1>Start a run</h1>
      <NewRunForm
        quickPicks={[...CUTOFF_QUICK_PICKS_MIN]}
        maxCutoffMin={MAX_CUTOFF_MIN}
        limits={{ restaurant: RESTAURANT_MAX, nickname: NICKNAME_MAX, name: NAME_MAX }}
        account={user ? { displayName: user.displayName === NEW_MEMBER_NAME ? "" : user.displayName, avatarSeed: user.avatarSeed } : null}
        squads={squads}
        squadId={squads.some((s) => s.id === squad) ? squad! : ""}
        restaurantName={typeof restaurant === "string" ? restaurant.slice(0, RESTAURANT_MAX) : ""}
      />
    </main>
  );
}
