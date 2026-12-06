"use client"

import { Suspense, useEffect, useState } from "react"
import { useRouter, useSearchParams } from "next/navigation"
import { Truck } from "lucide-react"
import { createClient } from "@/lib/supabase/client"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"

const PROFILE_ERRORS: Record<string, string> = {
  profile:
    "Profil atau peran akun tidak ditemukan. Pastikan baris di tabel public.profiles sudah dibuat untuk user ini.",
}

function formatAuthError(message: string): string {
  const m = message.toLowerCase()
  if (m.includes("invalid login credentials")) {
    return "Email atau kata sandi salah. Periksa kembali dan coba lagi."
  }
  if (m.includes("email not confirmed")) {
    return "Email belum dikonfirmasi. Cek kotak masuk Anda atau hubungi administrator."
  }
  if (m.includes("too many requests")) {
    return "Terlalu banyak percobaan masuk. Tunggu sebentar lalu coba lagi."
  }
  return message
}

function LoginForm() {
  const router = useRouter()
  const searchParams = useSearchParams()
  const urlError = searchParams.get("error")

  const [email, setEmail] = useState("")
  const [password, setPassword] = useState("")
  const [error, setError] = useState<string | null>(
    urlError && PROFILE_ERRORS[urlError] ? PROFILE_ERRORS[urlError] : null
  )
  const [loading, setLoading] = useState(false)

  useEffect(() => {
    let cancelled = false

    async function redirectIfSession() {
      const supabase = createClient()
      const {
        data: { user },
      } = await supabase.auth.getUser()
      if (!user || cancelled) return

      const { data: row } = await supabase
        .from("profiles")
        .select("role")
        .eq("id", user.id)
        .maybeSingle()

      if (cancelled) return
      if (row?.role === "manager") {
        router.replace("/dashboard")
        return
      }
      if (row?.role === "staff") {
        router.replace("/input")
      }
    }

    void redirectIfSession()
    return () => {
      cancelled = true
    }
  }, [router])

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    setError(null)
    setLoading(true)

    const supabase = createClient()
    const { data: authData, error: signInError } =
      await supabase.auth.signInWithPassword({
        email,
        password,
      })

    if (signInError) {
      setLoading(false)
      setError(formatAuthError(signInError.message))
      return
    }

    const user = authData.user
    if (!user) {
      setLoading(false)
      setError("Masuk gagal: data pengguna tidak tersedia. Coba lagi.")
      return
    }

    const { data: profile, error: profileError } = await supabase
      .from("profiles")
      .select("role")
      .eq("id", user.id)
      .maybeSingle()

    if (profileError) {
      await supabase.auth.signOut()
      setLoading(false)
      setError(
        `Gagal memuat profil dari database: ${profileError.message}. Pastikan tabel public.profiles ada dan kebijakan RLS mengizinkan pembacaan.`
      )
      return
    }

    if (!profile?.role) {
      await supabase.auth.signOut()
      setLoading(false)
      setError(
        "Akun ini belum memiliki profil atau kolom role kosong. Hubungi administrator untuk menambahkan baris di public.profiles."
      )
      return
    }

    if (profile.role === "manager") {
      setLoading(false)
      router.refresh()
      router.push("/dashboard")
      return
    }

    if (profile.role === "staff") {
      setLoading(false)
      router.refresh()
      router.push("/input")
      return
    }

    await supabase.auth.signOut()
    setLoading(false)
    setError(
      `Peran "${profile.role}" tidak dikenali. Hanya "manager" atau "staff" yang didukung. Hubungi administrator.`
    )
  }

  return (
    <div className="flex min-h-[100dvh] w-full flex-col bg-background">
      <div className="rounded-b-[28px] bg-primary px-6 pb-16 pt-[max(env(safe-area-inset-top),48px)] text-white">
        <div className="mx-auto w-full max-w-sm">
          <div className="grid size-12 place-items-center rounded-2xl bg-white/10">
            <Truck className="size-6" />
          </div>
          <h1 className="mt-4 text-2xl font-extrabold">Pengiriman Internal</h1>
          <p className="mt-1 text-sm text-white/70">Masuk untuk mencatat atau memantau pengiriman.</p>
        </div>
      </div>
      <form
        onSubmit={handleSubmit}
        className="mx-auto -mt-10 w-[calc(100%-2rem)] max-w-sm space-y-4 rounded-2xl bg-white p-5 shadow-[0_4px_14px_rgba(15,23,42,.06)]"
      >
        {error ? (
          <div
            className="rounded-xl border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-800"
            role="alert"
          >
            {error}
          </div>
        ) : null}
        <div className="space-y-1.5">
          <Label htmlFor="email">Email</Label>
          <Input
            id="email"
            name="email"
            type="email"
            inputMode="email"
            autoComplete="email"
            autoCapitalize="none"
            autoCorrect="off"
            required
            placeholder="nama@perusahaan.com"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            disabled={loading}
          />
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="password">Kata sandi</Label>
          <Input
            id="password"
            name="password"
            type="password"
            autoComplete="current-password"
            autoCapitalize="none"
            required
            placeholder="••••••••"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            disabled={loading}
          />
        </div>
        <Button type="submit" size="lg" className="w-full" disabled={loading}>
          {loading ? "Memproses…" : "Masuk"}
        </Button>
      </form>
    </div>
  )
}

export default function LoginPage() {
  return (
    <Suspense
      fallback={
        <div className="flex min-h-[100dvh] w-full items-center justify-center bg-background p-4 text-sm text-muted-foreground">
          Memuat…
        </div>
      }
    >
      <LoginForm />
    </Suspense>
  )
}
