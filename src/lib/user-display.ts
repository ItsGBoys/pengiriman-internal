import type { User } from "@supabase/supabase-js"

/** Nama tampilan: metadata full_name/name, lalu bagian depan email. */
export function displayNameOf(user: Pick<User, "email" | "user_metadata"> | null): string {
  if (!user) return "Pengguna"
  const meta = user.user_metadata as Record<string, unknown> | undefined
  if (typeof meta?.full_name === "string" && meta.full_name) return meta.full_name
  if (typeof meta?.name === "string" && meta.name) return meta.name
  if (typeof user.email === "string" && user.email) return user.email.split("@")[0]
  return "Pengguna"
}
