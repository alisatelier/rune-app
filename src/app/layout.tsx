// app/layout.tsx
import "./globals.css";  // <-- REQUIRED

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body className="bg-[var(--page-bg,#fff)] text-[var(--ink-90,#111)]">
        {children}
      </body>
    </html>
  );
}
