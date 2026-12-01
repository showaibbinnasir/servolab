import type { Metadata, Viewport } from 'next';
import '@fontsource-variable/space-grotesk';
import '@fontsource/jetbrains-mono/400.css';
import '@fontsource/jetbrains-mono/700.css';
import './globals.css';
import { StarField } from '@/components/StarField';
import { MOTION_BOOT, MotionObserver } from '@/components/MotionObserver';

const siteUrl = process.env.NEXT_PUBLIC_SITE_URL || 'http://localhost:3000';

export const metadata: Metadata = {
  metadataBase: new URL(siteUrl),
  title: { default: 'Servolab — Build robots step by step', template: '%s · Servolab' },
  description:
    'Step-by-step robotics guides for the exact components you own. Pick your board, motor driver and motors — get the wiring, code and fixes for that build.',
  openGraph: { type: 'website', siteName: 'Servolab' },
};

export const viewport: Viewport = { themeColor: '#05070f', colorScheme: 'dark' };

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: MOTION_BOOT }} />
      </head>
      <body>
        <StarField />
        <MotionObserver />
        {children}
      </body>
    </html>
  );
}
