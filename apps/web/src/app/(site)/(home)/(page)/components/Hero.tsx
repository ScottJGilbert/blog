import { PageContainer } from "@/components/layout/PageContainer";
import { SectionHeader } from "@/components/layout/SectionHeader";

export default function Hero() {
  return (
    <section aria-label="Introduction" className="section-motif">
      <PageContainer className="py-16 sm:py-24 lg:py-28">
        <SectionHeader
          as="h1"
          size="hero"
          align="center"
          title="Welcome to my blog!"
          description="I’m Scott, a computer engineer passionate about software development, computing systems, cooking(?), and making the most of life. Come take a look!"
        />
      </PageContainer>
    </section>
  );
}
