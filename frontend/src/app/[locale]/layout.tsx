import 'maplibre-gl/dist/maplibre-gl.css';
import '../globals.css';
import { Be_Vietnam_Pro } from 'next/font/google';
import { NextIntlClientProvider } from 'next-intl';
import { getMessages } from 'next-intl/server';
import { AssistantChatProvider } from '@/components/assistant/AssistantChatWidget';
import { BottomNav } from '@/components/layout/BottomNav';
import { SplashScreen } from '@/components/splash/SplashScreen';
import { AuthProvider } from '@/lib/auth';

const font = Be_Vietnam_Pro({
  subsets: ['latin', 'vietnamese'],
  weight: ['400', '500', '600', '700', '800'],
  variable: '--font-be-vietnam',
  display: 'swap',
});

export const metadata = { title: 'Locavia', description: 'Khám phá ẩm thực địa phương Đà Nẵng' };
export const viewport = { width: 'device-width', initialScale: 1, viewportFit: 'cover', themeColor: '#fff4d6' };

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
    <html lang={locale} className={font.variable}>
      <body>
        <NextIntlClientProvider messages={messages}>
          <AuthProvider>
            <AssistantChatProvider>
              <main className="h-dvh">{children}</main>
              <BottomNav />
            </AssistantChatProvider>
          </AuthProvider>
          <SplashScreen />
        </NextIntlClientProvider>
      </body>
    </html>
  );
}
