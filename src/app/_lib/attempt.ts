import "server-only";
import { InputError } from "@/lib/input.ts";
import { RunError } from "@/modules/runs";

export type ActionResult = { ok: true } | { ok: false; error: string; field?: string };

/** Run an action and turn a known problem into a message the person can act on. */
export async function attempt(fn: () => Promise<unknown>): Promise<ActionResult> {
  try {
    await fn();
    return { ok: true };
  } catch (e) {
    if (e instanceof InputError) return { ok: false, error: e.message, field: e.field };
    if (e instanceof RunError) return { ok: false, error: e.message };
    console.error(e);
    return { ok: false, error: "Something went wrong. Try again." };
  }
}
