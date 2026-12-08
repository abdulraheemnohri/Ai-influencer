import type { Metadata } from 'next';
import './globals.css';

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
      <head>
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link
          rel="preconnect"
          href="https://fonts.gstatic.com"
          crossOrigin="anonymous"
        />
        <link
          rel="stylesheet"
          href="https://fonts.googleapis.com/css2?family=DM+Sans:wght@400;500;600;700&family=JetBrains+Mono:wght@400;500;600&family=Plus+Jakarta+Sans:wght@400;500;600;700&display=swap"
        />
      </head>
      <body
        className="font-sans studio-canvas text-slate-900 dark:text-slate-100 antialiased selection:bg-indigo-500/20 selection:text-indigo-900 dark:selection:text-indigo-200"
        suppressHydrationWarning
      >
        {children}
      </body>
    </html>
  );
}
