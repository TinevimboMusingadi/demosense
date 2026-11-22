import type { Metadata, Viewport } from "next";
import { Google_Sans, Google_Sans_Code } from "next/font/google";
import Script from "next/script";
import { AppShell } from "@/components/app-shell";
import { Providers } from "@/components/providers";
import "./globals.css";

const sans = Google_Sans({ subsets: ["latin"], variable: "--font-google-sans", display: "swap" });
const mono = Google_Sans_Code({ subsets: ["latin"], variable: "--font-google-sans-code", display: "swap" });

export const metadata: Metadata = {
  title: { default: "DemoSense", template: "%s · DemoSense" },
  description:
    "The Democratic Information System: clubs and members file structured reports, stories and surveys that roll up instantly to county, state and national leadership.",
};

export const viewport: Viewport = {
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#ffffff" },
    { media: "(prefers-color-scheme: dark)", color: "#131a36" },
  ],
};

