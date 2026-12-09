import type { Metadata } from 'next';
import { Plus_Jakarta_Sans, JetBrains_Mono } from 'next/font/google';
import './globals.css';

const jakarta = Plus_Jakarta_Sans({
  subsets: ['latin'],
  display: 'swap',
});

const jetbrainsMono = JetBrains_Mono({
  subsets: ['latin'],
  display: 'swap',
});

export const metadata: Metadata = {
  title: 'PulseCraft — Influencer AI Agent Studio',
  description:
    'Multi-platform AI agent studio for social media creators: strategy copilot, autonomous deep research, multimodal image & video production, voice & Lyria music synthesis, and Google Workspace operations.',
  openGraph: {
    title: 'PulseCraft — Influencer AI Agent Studio',
    description:
      'Multi-platform AI agent studio for social media creators: strategy copilot, autonomous deep research, multimodal image & video production, voice & Lyria music synthesis, and Google Workspace operations.',
    type: 'website',
  },
  twitter: {
    card: 'summary_large_image',
    title: 'PulseCraft — Influencer AI Agent Studio',
    description:
      'Multi-platform AI agent studio for social media creators: strategy copilot, autonomous deep research, multimodal image & video production, voice & Lyria music synthesis, and Google Workspace operations.',
  },
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="en" className="dark" suppressHydrationWarning>
      <body
        className={`${jakarta.className} ${jetbrainsMono.className} studio-canvas text-slate-900 dark:text-slate-100 antialiased selection:bg-indigo-500/20 selection:text-indigo-900 dark:selection:text-indigo-200`}
        suppressHydrationWarning
      >
        {children}
      </body>
    </html>
  );
}
