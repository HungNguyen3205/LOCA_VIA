import '../globals.css';
import 'maplibre-gl/dist/maplibre-gl.css';
import { NextIntlClientProvider } from 'next-intl';
import { getMessages } from 'next-intl/server';
import { BottomNav } from '@/components/layout/BottomNav';

export const metadata = { title: 'Locavia', description: 'Local food map – Da Nang' };
export const viewport = { width: 'device-width', initialScale: 1, viewportFit: 'cover' };

export default async function LocaleLayout({
  children,
  params,
}: {
  children: React.ReactNode;
  params: Promise<{ locale: string }>;
}) {
  const { locale } = await params;
  const messages = await getMessages();
  return (
    <html lang={locale}>
      <body>
        <NextIntlClientProvider messages={messages}>
          <main style={{ height: '100dvh' }}>{children}</main>
          <BottomNav />
        </NextIntlClientProvider>
      </body>
    </html>
  );
}
