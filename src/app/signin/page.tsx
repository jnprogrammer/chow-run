import Link from "next/link";
import { redirect } from "next/navigation";
import { safeNextPath } from "@/modules/auth";
import { env } from "@/config/env.ts";
import { currentUser } from "../_lib/session.ts";
import { SignInForm } from "./SignInForm.tsx";

export const metadata = { title: "Sign in · Chow Run" };
export const dynamic = "force-dynamic";

export default async function SignInPage({ searchParams }: { searchParams: Promise<{ next?: string }> }) {
  const next = safeNextPath((await searchParams).next);
  if (await currentUser()) redirect(next === "/" ? "/account" : next);
  return (
    <main>
      <p>
        <Link href={next}>← Back</Link>
      </p>
      <h1>Sign in</h1>
      <p className="muted">
        Optional. An account saves your usual order for each restaurant and your allergies, so you can order in one tap.
        You can always order without one.
      </p>
      <SignInForm next={next} devHint={env.EMAIL_ADAPTER === "console"} />
    </main>
  );
}
