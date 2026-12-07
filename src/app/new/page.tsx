import Link from "next/link";
import { CUTOFF_QUICK_PICKS_MIN, MAX_CUTOFF_MIN, NICKNAME_MAX, RESTAURANT_MAX } from "@/modules/runs";
import { NAME_MAX } from "@/modules/crew";
import { NewRunForm } from "./NewRunForm.tsx";

export const metadata = { title: "Start a run · Chow Run" };

export default function NewRunPage() {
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
      />
    </main>
  );
}
