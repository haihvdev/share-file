import type { Metadata } from "next";
import { Geist, Geist_Mono } from "next/font/google";
import { AppShell } from "@/components/AppShell";
import "./globals.css";

const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

export const metadata: Metadata = {
  title: "Hệ thống chia sẻ tài liệu trực tuyến",
  description: "Văn phòng đăng ký đất đai Bắc Ninh — chia sẻ tài liệu công khai và nội bộ",
  icons: {
    icon: [
      { url: "/vbdlis/appicon.ico", sizes: "any" },
      { url: "/vbdlis/appicon.png", type: "image/png" },
    ],
    apple: "/vbdlis/appicon.png",
  },
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html
      lang="vi"
      suppressHydrationWarning
      className={`${geistSans.variable} ${geistMono.variable} h-full antialiased`}
    >
      <body className="min-h-full">
        <AppShell>{children}</AppShell>
      </body>
    </html>
  );
}
