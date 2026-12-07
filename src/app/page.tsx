import { Avatar, newAvatarSeed } from "@/modules/avatars";
import { runTitle } from "@/modules/runs";
import { splitReceipt, formatUsd } from "@/modules/payments";

// Placeholder home page for milestone M0: proves the blocks work together.
// Pages stay thin: they call into src/modules and render.
export const dynamic = "force-dynamic";

const demoCrew = [
  { id: "a", initials: "JR", itemsCents: 899 },
  { id: "b", initials: "MK", itemsCents: 1249 },
  { id: "c", initials: "TS", itemsCents: 650 },
];

export default function Home() {
  const title = runTitle({ restaurantName: "McDonald's", date: new Date() });
  const shares = splitReceipt({
    itemsCents: Object.fromEntries(demoCrew.map((m) => [m.id, m.itemsCents])),
    taxCents: 224,
    restaurantTipCents: 0,
  });

  return (
    <main>
      <h1>Chow Run</h1>
      <p className="muted">Get the crew&apos;s order right.</p>

      <section className="card">
        <strong>{title}</strong>
        <p className="muted">{demoCrew.length} orders · demo data</p>
        <div className="crew">
          {demoCrew.map((member) => (
            <div key={member.id}>
              <Avatar seed={newAvatarSeed()} initials={member.initials} />
              <div className="muted">{formatUsd(shares[member.id] ?? 0)}</div>
            </div>
          ))}
        </div>
      </section>

      <p className="muted">Scaffold is up. Refresh to reroll the avatars.</p>
    </main>
  );
}
