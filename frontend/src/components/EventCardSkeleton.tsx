export function EventCardSkeleton() {
  return (
    <div
      className="surface-card flex animate-pulse flex-col overflow-hidden"
      aria-hidden="true"
    >
      <div className="h-14 bg-slate-200" />
      <div className="flex flex-1 flex-col p-5">
        <div className="h-6 w-3/4 rounded-lg bg-slate-200" />
        <div className="mt-4 space-y-2.5">
          <div className="h-4 w-2/3 rounded bg-slate-200" />
          <div className="h-4 w-1/2 rounded bg-slate-200" />
        </div>
        <div className="mt-auto pt-6">
          <div className="flex items-center justify-between border-t border-slate-100 pt-4">
            <div className="h-8 w-24 rounded-lg bg-slate-200" />
            <div className="h-6 w-28 rounded-full bg-slate-200" />
          </div>
          <div className="mt-4 h-10 w-full rounded-xl bg-slate-200" />
        </div>
      </div>
    </div>
  );
}
