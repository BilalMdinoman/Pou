/** Illustrative product frame. Sample names only — not a live workspace. */

export function ProductPreview() {
  return (
    <figure className="overflow-hidden rounded-2xl border border-[#EAE7F0] bg-white shadow-[0_24px_60px_-36px_rgba(41,37,54,0.45)]">
      <figcaption className="sr-only">
        Illustrative preview of the Pöü workspace with sample data.
      </figcaption>
      <div className="flex items-center gap-2 border-b border-[#EAE7F0] bg-[#F7F6FA] px-4 py-2.5">
        <span className="h-2 w-2 rounded-full bg-[#EAE7F0]" />
        <span className="h-2 w-2 rounded-full bg-[#EAE7F0]" />
        <span className="h-2 w-2 rounded-full bg-[#EAE7F0]" />
        <span className="ml-2 text-[11px] font-medium text-[#777183]">
          Pöü · Northline workspace
        </span>
        <span className="ml-auto rounded-full bg-[#EEE8FA] px-2 py-0.5 text-[10px] font-medium text-[#4E2C9C]">
          Sample
        </span>
      </div>
      <div className="grid min-h-[280px] sm:grid-cols-[9rem_1fr]">
        <aside className="hidden border-r border-[#EAE7F0] bg-white p-3 sm:block">
          <p className="text-[11px] font-semibold text-[#292536]">Pöü</p>
          <ul className="mt-3 space-y-1 text-[11px] text-[#777183]">
            {["Dashboard", "Mail", "Calendar", "Tasks", "Contacts"].map((item, i) => (
              <li
                key={item}
                className={
                  i === 0
                    ? "rounded-md bg-[#EEE8FA] px-2 py-1 font-medium text-[#4E2C9C]"
                    : "px-2 py-1"
                }
              >
                {item}
              </li>
            ))}
          </ul>
        </aside>
        <div className="min-w-0 space-y-3 bg-[#F7F6FA] p-3 sm:p-4">
          <div className="grid grid-cols-3 gap-2">
            {[
              ["Open tasks", "6"],
              ["Meetings", "2"],
              ["Unread", "4"],
            ].map(([label, value]) => (
              <div key={label} className="rounded-xl border border-[#EAE7F0] bg-white px-2.5 py-2">
                <p className="text-[10px] text-[#777183]">{label}</p>
                <p className="text-lg font-semibold text-[#292536]">{value}</p>
              </div>
            ))}
          </div>
          <div className="rounded-xl border border-[#EAE7F0] bg-white p-3">
            <p className="text-[10px] font-medium uppercase tracking-wide text-[#777183]">
              Mail
            </p>
            <p className="mt-1 text-sm font-medium text-[#292536]">
              Board memo for Thursday
            </p>
            <p className="truncate text-xs text-[#777183]">Avery Lang · Needs a reply today</p>
          </div>
          <div className="grid gap-2 sm:grid-cols-2">
            <div className="rounded-xl border border-[#EAE7F0] bg-white p-3">
              <p className="text-[10px] font-medium uppercase tracking-wide text-[#777183]">
                Calendar
              </p>
              <p className="mt-1 text-sm font-medium text-[#292536]">Leadership sync</p>
              <p className="text-xs text-[#777183]">Thu · 10:00</p>
            </div>
            <div className="rounded-xl border border-[#6842C2] bg-[#EEE8FA] p-3">
              <p className="text-[10px] font-medium uppercase tracking-wide text-[#4E2C9C]">
                Pöü
              </p>
              <p className="mt-1 text-sm text-[#292536]">
                Draft the reply and add a follow-up for Friday.
              </p>
            </div>
          </div>
        </div>
      </div>
    </figure>
  );
}
