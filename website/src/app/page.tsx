import { Hero } from "@/components/hero/Hero";
import { CanIDoThis } from "@/components/CanIDoThis";
import { Video } from "@/components/sections/Video";
import { WhatIsIt } from "@/components/sections/WhatIsIt";
import { Takeaways } from "@/components/sections/Takeaways";
import { WhoCanApply } from "@/components/sections/WhoCanApply";
import { Journey } from "@/components/Journey";
import { ApplyCta } from "@/components/sections/ApplyCta";
import { FAQ } from "@/components/sections/FAQ";
import { ScrollPhoto } from "@/components/ScrollPhoto";
import { content } from "@/lib/content";

export default function HomePage() {
  return (
    <>
      <Hero />
      <Video />
      <WhatIsIt />
      <Takeaways />
      <ScrollPhoto {...content.photos.atrium} />
      <CanIDoThis />
      <WhoCanApply />
      <Journey />
      <ApplyCta />
      <FAQ />
    </>
  );
}
