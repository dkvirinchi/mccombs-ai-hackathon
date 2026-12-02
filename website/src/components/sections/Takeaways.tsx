import { content } from "@/lib/content";
import { Section, SectionHeading } from "@/components/layout/Section";

/** Why apply: the three things participants leave with, plus the AI tool access callout. */
export function Takeaways() {
  const t = content.takeaways;
  return (
    <Section id="takeaways" tone="limestone">
      <SectionHeading lead={t.lead} heading={t.heading} />
      <ol className="mt-10 grid gap-4 sm:grid-cols-3">
        {t.items.map((item, i) => (
          <li key={item.title} className="rounded-2xl border border-limestone bg-white p-6">
            <span aria-hidden className="display text-3xl text-orange">
              {i + 1}
            </span>
            <h3 className="mt-3 text-2xl font-bold text-charcoal">{item.title}</h3>
            <p className="mt-2 text-base text-ink">{item.body}</p>
          </li>
        ))}
      </ol>
      <p className="mt-6 text-base font-semibold text-charcoal">{t.note}</p>
      <div className="mt-8 rounded-2xl bg-charcoal p-6 text-white sm:p-8">
        <h3 className="text-2xl font-bold text-white">{t.tools.heading}</h3>
        <p className="mt-2 max-w-3xl text-base text-limestone sm:text-lg">{t.tools.body}</p>
      </div>
    </Section>
  );
}
