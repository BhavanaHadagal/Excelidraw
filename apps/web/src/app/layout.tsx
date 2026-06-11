import type { Metadata } from 'next';
import './globals.css';

export const metadata: Metadata = {
  title: 'Excelidraw — Collaborative Whiteboard',
  description:
    'A real-time collaborative whiteboard for teams. Draw, annotate, and collaborate instantly.',
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
