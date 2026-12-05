import Link from "next/link";
import type { LucideIcon } from "lucide-react";

export function ModulePlaceholder({
  title,
  icon: Icon,
  description,
}: {
  title: string;
  icon: LucideIcon;
  description: string;
}) {
  return (
    <div className="mx-auto max-w-[1500px] px-5 py-8 lg:px-8">
      <p className="text-sm font-bold text-[#718071]">Operations</p>
      <h1 className="mt-1 text-3xl font-bold">{title}</h1>
      <section className="mt-7 rounded-2xl border border-dashed border-[#ccd4c8] bg-white px-6 py-12 text-center">
        <div className="mx-auto grid h-12 w-12 place-items-center rounded-2xl bg-[#edf1e9] text-[#173f35]">
          <Icon size={22} />
        </div>
        <h2 className="mt-4 text-lg font-bold">{title} module pending</h2>
        <p className="mx-auto mt-2 max-w-lg text-sm leading-6 text-[#718071]">{description}</p>
        <Link href="/admin" className="mt-5 inline-block rounded-xl bg-[#173f35] px-4 py-2.5 text-sm font-bold text-white">
          Return to overview
        </Link>
      </section>
    </div>
  );
}
