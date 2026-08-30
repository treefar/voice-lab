import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "配音實驗室 VoiceLab",
  description: "安全的 Fish Audio 聲音克隆與語音生成網頁介面",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="zh-Hant">
      <body>{children}</body>
    </html>
  );
}
