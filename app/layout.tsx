import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "聲音實驗室",
  description: "本機執行的 Fish Audio 聲音克隆與語音生成介面",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="zh-Hant">
      <body>{children}</body>
    </html>
  );
}
