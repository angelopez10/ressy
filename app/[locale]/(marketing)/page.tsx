import type { Metadata } from 'next';
import { getTranslations, setRequestLocale } from 'next-intl/server';
import { Hero } from '@/components/marketing/Hero';
import { PainSolution } from '@/components/marketing/PainSolution';
import { HowItWorks } from '@/components/marketing/HowItWorks';
import { Features } from '@/components/marketing/Features';
import { PricingSection } from '@/components/marketing/PricingSection';
import { Testimonials } from '@/components/marketing/Testimonials';
import { FaqAccordion } from '@/components/marketing/FaqAccordion';
import { FinalCta } from '@/components/marketing/FinalCta';

type Props = { params: Promise<{ locale: string }> };

// Sitio en producción; se usa como base para OG y canonical.
const SITE_URL = process.env.NEXT_PUBLIC_SITE_URL ?? 'https://getressy.com';

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { locale } = await params;
  const t = await getTranslations({ locale, namespace: 'marketing.meta' });

  const title = t('title');
  const description = t('description');

  return {
    metadataBase: new URL(SITE_URL),
    title,
    description,
    alternates: { canonical: '/' },
    openGraph: {
      type: 'website',
      siteName: 'Ressy',
      title,
      description,
      url: '/',
      locale: 'en_US',
    },
    twitter: {
      card: 'summary_large_image',
      title,
      description,
    },
  };
}

export default async function MarketingPage({ params }: Props) {
  const { locale } = await params;
  setRequestLocale(locale);

  return (
    <>
      <Hero />
      <PainSolution />
      <HowItWorks />
      <Features />
      <PricingSection />
      <Testimonials />
      <FaqAccordion />
      <FinalCta />
    </>
  );
}
