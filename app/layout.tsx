import type { Metadata } from "next";
import "./globals.css";
import { Toaster } from "sonner";

export const metadata: Metadata = {
  title: "리나와의 채팅",
  description: "리나와의 특별한 대화",
  icons: {
    icon: "/favicon.ico",
  },
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="ko">
      <body className="antialiased bg-[#fff1f7] text-[#3f2a35]">
        {children}
        <Toaster position="top-center" richColors closeButton />
      </body>
    </html>
  );
}
