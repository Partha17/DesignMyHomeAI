import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "DesignMyHomeAI",
  description:
    "Upload your Bangalore apartment floor plan and explore detailed 3D interior designs.",
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="en">
      <body className="min-h-screen bg-bg text-text">{children}</body>
    </html>
  );
}
