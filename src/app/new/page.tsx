import { CUTOFF_QUICK_PICKS_MIN, MAX_CUTOFF_MIN, NICKNAME_MAX, RESTAURANT_MAX } from "@/modules/runs";
import { NAME_MAX } from "@/modules/crew";
import { NewRunForm } from "./NewRunForm.tsx";
import { currentUser } from "../_lib/session.ts";
import { TopBar } from "../_lib/TopBar.tsx";

export const dynamic = "force-dynamic";

export const metadata = { title: "Start a run · Chow Run" };

export default async function NewRunPage() {
  const user = await currentUser();
  return (
    <main>
      <TopBar user={user} back={{ href: "/", label: "Home" }} next="/new" />
      <h1>Start a run</h1>
      <NewRunForm
        quickPicks={[...CUTOFF_QUICK_PICKS_MIN]}
        maxCutoffMin={MAX_CUTOFF_MIN}
        limits={{ restaurant: RESTAURANT_MAX, nickname: NICKNAME_MAX, name: NAME_MAX }}
        account={user ? { displayName: user.displayName, avatarSeed: user.avatarSeed } : null}
      />
    </main>
  );
}
