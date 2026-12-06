import type { Metadata } from 'next';
import './globals.css';

export const metadata: Metadata = {
  title: 'GoStudio Agent',
  description: 'AI creative agent — generate images and videos from a conversation',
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
