import { redirect } from "next/navigation"
import { createClient } from "@/lib/supabase/server"
import { ManagerNav } from "@/components/mobile/manager-nav"
import { displayNameOf } from "@/lib/user-display"

export const dynamic = "force-dynamic"

export default async function DashboardLayout({ children }: { children: React.ReactNode }) {
  const supabase = createClient()
  const {
    data: { user },
  } = await supabase.auth.getUser()

  if (!user) {
    redirect("/login")
  }

  return (
    <div className="min-h-[100dvh] bg-background">
      <ManagerNav userName={displayNameOf(user)} />
      <div className="pb-24 md:pb-8 md:pl-60">
        <div className="mx-auto w-full max-w-3xl">{children}</div>
      </div>
    </div>
  )
}
