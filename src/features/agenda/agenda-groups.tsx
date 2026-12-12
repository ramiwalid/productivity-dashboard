import type { AgendaGroup } from "@/lib/agenda";
import { AgendaRow } from "./agenda-row";

export function AgendaGroups({
  groups,
  today,
  hideCounts,
}: {
  groups: AgendaGroup[];
  today: string;
  /** For shortened lists, where a count would understate what's due. */
  hideCounts?: boolean;
}) {
  return groups.map(({ label, items }) => (
    <section key={label} className="border-b py-2.5 last:border-b-0">
      <h3 className="flex gap-2 px-5 py-1.5 font-semibold">
        {label}
        {!hideCounts && <span className="font-normal text-muted">{items.length}</span>}
      </h3>
      <ul>
        {items.map((item) => (
          <AgendaRow
            key={item.key}
            item={item}
            today={today}
            hideDate={label === "Today" || label === "Tomorrow"}
          />
        ))}
      </ul>
    </section>
  ));
}
