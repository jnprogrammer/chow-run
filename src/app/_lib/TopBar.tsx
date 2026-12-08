import Link from "next/link";
import { Avatar, initials } from "@/modules/avatars";
import type { User } from "@/modules/auth";

/** "← Home" on the left; Sign in, or your avatar linking to your account, on the right. */
export function TopBar({ user, back, next }: { user: User | null; back?: { href: string; label: string }; next: string }) {
  return (
    <nav className="spread" style={{ marginBottom: 16, minHeight: 44 }}>
      {back ? <Link href={back.href}>← {back.label}</Link> : <span />}
      {user ? (
        <Link href="/account" aria-label="Your account" style={{ textDecoration: "none", color: "inherit" }}>
          <Avatar seed={user.avatarSeed} initials={initials(user.displayName)} size={32} />
        </Link>
      ) : (
        <Link href={`/signin?next=${encodeURIComponent(next)}`}>Sign in</Link>
      )}
    </nav>
  );
}
