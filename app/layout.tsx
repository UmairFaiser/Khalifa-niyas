import type { Metadata } from "next";
import { Inter } from "next/font/google";
import localFont from "next/font/local";
import "./globals.css";
import { SpeedInsights } from "@vercel/speed-insights/next";
import "@/components/skeletons/registry";
import { ThemeProvider } from "next-themes";
import { Toaster } from "sonner";
import { Analytics } from "@vercel/analytics/next"

const inter = Inter({
  variable: "--font-inter",
  display: "swap",
});

// Trial: Allo typeface (swap --font-sans in globals.css back to --font-inter to revert).
const allo = localFont({
  src: "../public/fonts/AlloVariable-Round90.woff2",
  variable: "--font-allo",
  weight: "100 900",
  display: "swap",
});

const departuremono = localFont({
  src: "../public/fonts/departure-mono/DepartureMono-Regular.woff2",
  variable: "--font-departure-mono",
  display: "swap",
});

export const metadata: Metadata = {
  title: "Student Registration | ICT Khalifa Niyas",
  description: "Register student",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html
      lang="en"
      suppressHydrationWarning
      className={`${inter.variable} ${allo.variable} ${departuremono.variable} h-full antialiased`}
    >
      <body className="min-h-full flex flex-col root bg-gray-background">
        <ThemeProvider attribute="class" defaultTheme="system" enableSystem>
          {children}
          <SpeedInsights />
          <Analytics />
          <Toaster
            position="top-center"
            theme="system"
            richColors
            toastOptions={{
              style: { borderRadius: "9999px", padding: "10px 16px" },
            }}
          />
        </ThemeProvider>
      </body>
    </html>
  );
}
