import "./globals.css";

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body className="bg-[var(--page-bg)] text-[var(--ink-90)]">
        {children}
      </body>
    </html>
  );
}
