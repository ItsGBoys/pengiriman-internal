"use client"

import { CheckCircle2 } from "lucide-react"
import { Button } from "@/components/ui/button"

export function SuccessScreen({ summary, onNew }: { summary: string; onNew: () => void }) {
  return (
    <div className="flex flex-1 flex-col items-center justify-center gap-4 px-6 text-center">
      <div className="grid size-20 place-items-center rounded-full bg-emerald-50 ring-8 ring-emerald-50/60">
        <CheckCircle2 className="size-11 text-emerald-600" />
      </div>
      <div>
        <h2 className="text-xl font-extrabold text-slate-900">Pengiriman tersimpan</h2>
        <p className="mt-1.5 text-sm text-slate-600">{summary}</p>
      </div>
      <Button type="button" size="lg" className="mt-2 w-full max-w-xs" onClick={onNew}>
        Input pengiriman baru
      </Button>
    </div>
  )
}
