import type { Metadata, Viewport } from "next";
import { Geist, Geist_Mono } from "next/font/google";
import "./globals.css";
import MainLayout from "../components/layout/MainLayout";
import { AuthProvider } from "../components/providers/AuthProvider";
import { Toaster } from 'react-hot-toast'

const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

export const metadata: Metadata = {
  title: "MyDiary - 我的日记本",
  description: "用心记录生活的每一天，让美好时光永远留存",
  keywords: ["日记", "记录", "生活", "diary", "journal"],
  authors: [{ name: "MyDiary Team" }],
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
};

const themeInitScript = `try{var t=localStorage.getItem('mydiary-theme');if(t==='dark'||t==='light'){document.documentElement.dataset.theme=t;}}catch(e){}`;

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="zh-CN" className="h-full" suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: themeInitScript }} />
      </head>
      <body
        className={`${geistSans.variable} ${geistMono.variable} antialiased min-h-full bg-[var(--paper-bg)] text-[var(--paper-text)]`}
      >
        <AuthProvider>
          <Toaster
            position="top-right"
            toastOptions={{
              style: {
                background: 'var(--paper-surface-elevated)',
                color: 'var(--paper-text)',
                border: '1px solid var(--paper-border)',
                borderRadius: '12px',
                boxShadow: 'var(--paper-shadow)',
              },
            }}
          />
          <MainLayout>
            {children}
          </MainLayout>
        </AuthProvider>
      </body>
    </html>
  );
}
