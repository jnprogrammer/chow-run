import Link from "next/link";
import { safeNextPath } from "@/modules/auth";
import { SignInForm } from "./SignInForm.tsx";

export const metadata = { title: "Sign in · Chow Run" };

export default async function SignInPage({ searchParams }: { searchParams: Promise<{ next?: string }> }) {
  const { next } = await searchParams;
  return (
    <main>
      <p>
        <Link href="/">← Home</Link>
      </p>
      <h1>Sign in</h1>
      <p className="muted">
        Optional. You never need an account to join a run. Signing in adds squads, &quot;My usual&quot;, things to avoid and your
        order history.
      </p>
      <SignInForm next={safeNextPath(next)} />
    </main>
  );
}
