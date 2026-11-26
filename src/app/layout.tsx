import { isStagingDemo } from "@/lib/env";
import type { Metadata, Viewport } from "next";
import { Geist, Fraunces } from "next/font/google";
import "./globals.css";

const geistSans = Geist({ variable: "--font-geist-sans", subsets: ["latin"] });
const fraunces = Fraunces({ variable: "--font-fraunces", subsets: ["latin"] });

export const metadata: Metadata = {
  title: { default: "Arunachal Matchmaker — curated matchmaking for Arunachal Pradesh", template: "%s · Arunachal Matchmaker" },
  description:
    "A personal, private matchmaking service for people from Arunachal Pradesh. Our team reviews every profile and hand-picks your matches — no swiping.",
};

export const viewport: Viewport = { themeColor: "#7a1f3d" };

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en" className={`${geistSans.variable} ${fraunces.variable} h-full antialiased`}>
      <body className="flex min-h-full flex-col font-sans">
        {isStagingDemo() && (
          <div className="bg-amber-400 px-4 py-1.5 text-center text-xs font-semibold text-amber-950">
            STAGING / DEMO — not the live site. Login codes are shown on screen and payments are simulated. Don’t enter real personal details.
          </div>
        )}
        {children}
      </body>
    </html>
  );
}
