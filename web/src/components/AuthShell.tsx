import { Brand } from '#/components/Brand'

export function AuthShell({ children }: { children: React.ReactNode }) {
  return (
    <main className="relative flex min-h-svh items-center justify-center p-6">
      <div
        aria-hidden
        className="pointer-events-none absolute inset-0 bg-[radial-gradient(60%_45%_at_50%_0%,color-mix(in_oklch,var(--primary)_14%,transparent),transparent)]"
      />
      <div className="relative flex w-full max-w-sm flex-col items-center gap-8">
        <Brand />
        <div className="flex w-full flex-col gap-6">{children}</div>
      </div>
    </main>
  )
}
