import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "ROOM 404 | 사라진 탐정의 서재 - 추리 방탈출",
  description: "단서를 모으고 도구를 조합해 잠긴 탐정 사무실에서 탈출하세요.",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="ko">
      <body>{children}</body>
    </html>
  );
}
