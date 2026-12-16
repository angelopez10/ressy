import type { NextConfig } from 'next';
import createNextIntlPlugin from 'next-intl/plugin';

const withNextIntl = createNextIntlPlugin('./lib/i18n/request.ts');

const nextConfig: NextConfig = {
  // Links de cuando el idioma iba en la URL (emails y WhatsApp ya enviados).
  async redirects() {
    return [
      { source: '/es', destination: '/', permanent: true },
      { source: '/es/:path+', destination: '/:path+', permanent: true },
    ];
  },
};

export default withNextIntl(nextConfig);
