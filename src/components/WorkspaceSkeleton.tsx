// Placeholder in the shape of the app while the session and workspace load,
// so the layout doesn't jump when the data arrives.
const Bar = ({ className }: { className: string }) => <div className={`rounded-md bg-ink/[0.07] ${className}`} />;

export function WorkspaceSkeleton() {
  return (
    <div className="flex h-screen overflow-hidden bg-bg" role="status" aria-live="polite">
      <span className="sr-only">Loading workspace</span>

      <aside className="hidden h-full w-[248px] shrink-0 flex-col gap-3 border-r border-border bg-[#FAFBFB] px-5 pt-5 md:flex">
        <div className="mb-5 flex items-center gap-3">
          <div className="h-8 w-8 rounded-lg bg-ink/[0.06]" />
          <div className="h-3.5 w-24 rounded bg-ink/[0.06]" />
        </div>
        <div className="mb-3 h-9 rounded-lg bg-ink/[0.08]" />
        {Array.from({ length: 6 }, (_, i) => (
          <div key={i} className="h-3 rounded bg-ink/[0.05]" style={{ width: `${55 + ((i * 17) % 35)}%` }} />
        ))}
      </aside>

      <div className="flex min-w-0 flex-1 flex-col">
        <div className="flex h-[96px] shrink-0 items-center justify-between border-b border-border px-4 sm:px-10">
          <div className="space-y-2">
            <Bar className="h-5 w-32" />
            <Bar className="h-3 w-56" />
          </div>
          <div className="h-8 w-8 rounded-full bg-ink/[0.07]" />
        </div>

        <div className="flex-1 overflow-hidden px-4 py-6 sm:px-8 sm:py-8">
          <div className="mb-6 flex gap-3">
            <Bar className="h-9 w-64" />
            <Bar className="h-9 w-40" />
          </div>
          <div className="flex gap-4 motion-safe:animate-pulse">
            {Array.from({ length: 4 }, (_, col) => (
              <div key={col} className="w-[272px] shrink-0 space-y-3 rounded-xl bg-ink/[0.03] p-3">
                <Bar className="h-4 w-24" />
                {Array.from({ length: 3 - (col % 2) }, (_, i) => (
                  <div key={i} className="space-y-3 rounded-lg border border-border bg-white p-4">
                    <Bar className="h-3.5 w-3/4" />
                    <Bar className="h-3 w-1/2" />
                    <div className="flex items-center gap-2 pt-1">
                      <div className="h-6 w-6 rounded-full bg-ink/[0.07]" />
                      <Bar className="h-3 w-16" />
                    </div>
                  </div>
                ))}
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
