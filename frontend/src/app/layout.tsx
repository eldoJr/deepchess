import type { Metadata } from 'next';
import '../styles/globals.css';
import { Sidebar } from '@/components/layout/Sidebar';

export const metadata: Metadata = {
  title: 'DeepChess — AI Chess Analysis',
  description: 'AI-powered chess analysis with Stockfish and LLM coaching',
  icons: {
    icon: '/logo.png',
    shortcut: '/logo.png',
    apple: '/logo.png',
  },
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body className="min-h-screen bg-[#0a0a0a]">
        <Sidebar />
        <div className="pl-14 min-h-screen flex flex-col">{children}</div>
      </body>
    </html>
  );
}
