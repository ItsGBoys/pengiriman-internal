export const dynamic = "force-dynamic"

export default function InputLayout({ children }: { children: React.ReactNode }) {
  return <div className="min-h-[100dvh] bg-background md:bg-[#e9edf3]">{children}</div>
}
