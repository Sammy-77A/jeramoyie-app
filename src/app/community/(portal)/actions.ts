"use server";

import { redirect } from "next/navigation";
import { destroySession } from "@/lib/session";

export async function customerSignOut(): Promise<void> {
  await destroySession();
  redirect("/community/login");
}
