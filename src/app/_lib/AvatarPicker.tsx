"use client";

import { Avatar, newAvatarSeed } from "@/modules/avatars";

/** A generated avatar with Reroll. Seeds are random, never from a name. No photos, ever. */
export function AvatarPicker({ seed, onChange, initials }: { seed: string; onChange: (seed: string) => void; initials?: string }) {
  return (
    <div className="row">
      {seed ? <Avatar seed={seed} initials={initials} size={48} /> : <span style={{ width: 48, height: 48 }} />}
      <button type="button" onClick={() => onChange(newAvatarSeed())}>
        Reroll
      </button>
    </div>
  );
}
