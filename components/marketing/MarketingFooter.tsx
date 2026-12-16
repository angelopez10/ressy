import type { ReactNode } from 'react';
import { useTranslations } from 'next-intl';
import { Link } from '@/lib/i18n/navigation';
import { NAV_SECTIONS } from './sections';
import { Wordmark } from './Wordmark';

const CONTACT_EMAIL = 'hola@getressy.com';

/** Enlaces sociales de Ressy (CLAUDE.md / prompt 05). */
const SOCIAL = [
  { key: 'instagram', href: 'https://instagram.com/get.ressy' },
  { key: 'linkedin', href: 'https://linkedin.com/company/get-ressy' },
  { key: 'x', href: 'https://x.com/get_ressy' },
] as const;

const LINK = 'inline-block py-1.5 text-white/75 transition-colors hover:text-white';

export function MarketingFooter() {
  const t = useTranslations('marketing.footer');
  const nav = useTranslations('marketing.nav');
  const year = new Date().getFullYear();

  return (
    <footer className="bg-ink text-surface">
      <div className="container-page grid grid-cols-2 gap-x-8 gap-y-12 pt-16 pb-14 sm:grid-cols-3 lg:grid-cols-[2fr_1fr_1fr_1fr] lg:pt-20">
        <div className="col-span-full lg:col-span-1">
          <Wordmark size={44} />
          <p className="mt-4 max-w-[28ch] text-lg leading-snug text-pretty text-white/75">
            {t('tagline')}
          </p>
        </div>

        <FooterColumn title={t('product')}>
          {NAV_SECTIONS.map((id) => (
            <li key={id}>
              <a href={`#${id}`} className={LINK}>
                {nav(`sections.${id}`)}
              </a>
            </li>
          ))}
        </FooterColumn>

        <FooterColumn title={t('account')}>
          <li>
            <Link href="/onboarding" className={LINK}>
              {t('signup')}
            </Link>
          </li>
          <li>
            <Link href="/login" className={LINK}>
              {nav('login')}
            </Link>
          </li>
        </FooterColumn>

        <FooterColumn title={t('contact')}>
          <li>
            <a href={`mailto:${CONTACT_EMAIL}`} className={LINK}>
              {CONTACT_EMAIL}
            </a>
          </li>
          {SOCIAL.map(({ key, href }) => (
            <li key={key}>
              <a href={href} target="_blank" rel="noreferrer noopener" className={LINK}>
                {t(`social.${key}`)}
              </a>
            </li>
          ))}
        </FooterColumn>
      </div>

      <div className="container-page">
        <p className="border-t border-white/15 py-6 text-sm text-white/75">
          {t('rights', { year })}
        </p>
      </div>
    </footer>
  );
}

function FooterColumn({ title, children }: { title: string; children: ReactNode }) {
  return (
    <div>
      <h2 className="font-semibold">{title}</h2>
      <ul className="mt-3">{children}</ul>
    </div>
  );
}
