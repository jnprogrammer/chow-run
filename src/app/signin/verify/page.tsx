import { VerifyButton } from "./VerifyButton.tsx";

export const metadata = { title: "Sign in · Chow Run", robots: { index: false } };

// The emailed link lands here. Signing in needs a tap, because some email apps
// open links to scan them, which would otherwise use the one-time link up.
export default async function VerifyPage({ searchParams }: { searchParams: Promise<{ token?: string; next?: string }> }) {
  const { token = "", next = "/" } = await searchParams;
  return (
    <main>
      <h1>Sign in to Chow Run</h1>
      <VerifyButton token={token} next={next} />
    </main>
  );
}
