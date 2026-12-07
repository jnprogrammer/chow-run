import { safeNextPath } from "@/modules/auth";
import { FinishSignIn } from "./FinishSignIn.tsx";

export const metadata = { title: "Sign in · Chow Run", robots: { index: false } };
export const dynamic = "force-dynamic";

/**
 * Opening the link doesn't sign you in by itself: email scanners often open links
 * automatically, which would use up a one-time link. A tap does it.
 */
export default async function VerifyPage({ searchParams }: { searchParams: Promise<{ token?: string; next?: string }> }) {
  const { token, next } = await searchParams;
  return (
    <main>
      <h1>Sign in to Chow Run</h1>
      <FinishSignIn token={token ?? ""} next={safeNextPath(next)} />
    </main>
  );
}
