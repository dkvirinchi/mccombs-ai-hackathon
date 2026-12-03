import { content } from "@/lib/content";
import { Section, SectionHeading } from "@/components/layout/Section";

/** The one-minute promo. Nothing downloads until the visitor presses play. */
export function Video() {
  const v = content.video;
  return (
    <Section id="video" tone="limestone">
      <SectionHeading lead={v.lead} heading={v.heading} />
      <video
        className="mt-10 aspect-video w-full rounded-3xl bg-charcoal shadow-lg"
        controls
        playsInline
        preload="none"
        poster={v.poster}
        aria-label={v.label}
      >
        <source src={v.src} type="video/mp4" />
      </video>
    </Section>
  );
}
