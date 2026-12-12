import Image from "next/image";

/** The company's logo, or its first letter when there isn't one. Decorative either way. */
export function CompanyLogo({ company, logoId }: { company: string; logoId: string | null }) {
  if (logoId) {
    return (
      <Image
        src={`/logos/${logoId}`}
        alt=""
        width={160}
        height={160}
        unoptimized
        draggable={false}
        className="size-10 shrink-0 rounded-xl border bg-white"
      />
    );
  }
  return (
    <span
      aria-hidden
      className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-application-soft text-lg font-semibold"
    >
      {[...company][0]?.toUpperCase()}
    </span>
  );
}
