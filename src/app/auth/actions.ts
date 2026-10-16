"use server";

import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";

export async function signOut() {
  const supabase = await createClient();
  // "local": only this device. The default would also sign out the phone.
  await supabase.auth.signOut({ scope: "local" });
  redirect("/entrar");
}
