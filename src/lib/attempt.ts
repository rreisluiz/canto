import { unstable_rethrow } from "next/navigation";
import { t } from "@/i18n/pt-BR";

/**
 * Calls a Server Action from the browser and turns a failed call (no
 * internet, server down) into an answer. Without this the call throws, the
 * error screen takes the page's place and what the person typed is lost.
 * A redirect also arrives as a throw, and goes on.
 */
export async function attempt<T, F>(action: () => Promise<T>, failed: F): Promise<T | F> {
  try {
    return await action();
  } catch (cause) {
    unstable_rethrow(cause);
    console.error(cause);
    return failed;
  }
}

/** The usual "it failed" answer of the form actions. */
export const notSent = { status: "error", message: t.common.notSent } as const;
