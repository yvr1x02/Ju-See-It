import type { Metadata, Viewport } from "next";
import { Fraunces, Inter } from "next/font/google";
import Image from "next/image";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { hasLocale, NextIntlClientProvider } from "next-intl";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { AppBadge } from "@/components/app-badge";
import { AccountMenu } from "@/components/account-menu";
import { BottomNav, HeaderNav } from "@/components/site-nav";
import { BackToTop } from "@/components/back-to-top";
import { NavigationFeedback } from "@/components/navigation-feedback";
import { ResumePosition } from "@/components/resume-position";
import { LanguageSwitcher } from "@/components/language-switcher";
import { QueryProvider } from "@/components/query-provider";
import { QuickSearch } from "@/components/quick-search";
import { FirstVisitLily } from "@/components/first-visit-lily";
import { Splash } from "@/components/splash";
import { Link } from "@/i18n/navigation";
import { routing } from "@/i18n/routing";
import "../globals.css";

// latin-ext for Polish and Spanish (DESIGN).
const fraunces = Fraunces({ subsets: ["latin", "latin-ext"], display: "swap", variable: "--font-fraunces" });
const inter = Inter({ subsets: ["latin", "latin-ext"], display: "swap", variable: "--font-inter" });

export function generateStaticParams() {
  return routing.locales.map((locale) => ({ locale }));
}

export async function generateMetadata({ params }: LayoutProps<"/[locale]">): Promise<Metadata> {
  const { locale } = await params;
  const t = await getTranslations({ locale, namespace: "Metadata" });
  return {
    title: { template: "%s · Ju saw it?", default: "Ju saw it?" },
    description: t("description"),
    applicationName: "Ju saw it?",
    // Installed on the phone's home screen (manifest.ts): icon, name and status bar on iOS.
    appleWebApp: { capable: true, title: "Ju saw it?", statusBarStyle: "black" },
    icons: {
      icon: [{ url: "/icons/favicon-48.png", sizes: "48x48", type: "image/png" }],
      apple: [{ url: "/icons/apple-touch-icon.png", sizes: "180x180" }],
    },
    alternates: {
      languages: Object.fromEntries(routing.locales.map((other) => [other, `/${other}`])),
    },
  };
}

export const viewport: Viewport = {
  colorScheme: "dark",
  themeColor: "#140a12",
  // Without "cover", iOS reports no safe areas and the bottom bar ends up under the home indicator.
  viewportFit: "cover",
};

export default async function LocaleLayout({ children, params }: LayoutProps<"/[locale]">) {
  const { locale } = await params;
  if (!hasLocale(routing.locales, locale)) notFound();
  setRequestLocale(locale);
  const t = await getTranslations("Layout");

  return (
    // suppressHydrationWarning: the splash script (splash.tsx) may mark <html> before React starts.
    <html lang={locale} className={`${fraunces.variable} ${inter.variable}`} suppressHydrationWarning>
      <body className="flex min-h-dvh flex-col pb-[calc(4.5rem+max(0.5rem,env(safe-area-inset-bottom)))] lg:pb-0">
        <Splash />
        <NextIntlClientProvider>
          <QueryProvider>
          <Suspense>
            <NavigationFeedback />
            <ResumePosition />
          </Suspense>
          <a
            href="#content"
            className="sr-only focus:not-sr-only focus:m-2 focus:flex focus:min-h-11 focus:items-center focus:self-start focus:rounded-control focus:bg-raised focus:px-4 focus:text-small focus:font-semibold focus:text-ink"
          >
            {t("skipToContent")}
          </a>
          <header className="border-b border-border">
            <div className="mx-auto flex max-w-7xl items-center justify-between gap-2 px-4 py-2 sm:gap-3 sm:px-8 sm:py-3">
              <Link
                href="/"
                aria-label={t("home")}
                className="flex min-h-11 items-center rounded-control no-underline"
              >
                {/* The user's own logo, for personal use (2026-12-14). The link's name is "Home"; the image is decoration. */}
                <Image src="/logo.png" alt="" width={417} height={120} priority className="h-10 w-auto sm:h-11" />
              </Link>
              <div className="flex items-center gap-1 sm:gap-2">
                <QuickSearch />
                <HeaderNav />
                {/* On the phone the header keeps only the search: language and login are in Preferences. */}
                <div className="hidden items-center gap-2 sm:flex">
                  <LanguageSwitcher />
                  <AccountMenu />
                </div>
              </div>
            </div>
          </header>
          <main id="content" tabIndex={-1} className="mx-auto w-full max-w-7xl flex-1 px-5 pt-8 pb-10 outline-none sm:px-8 sm:pt-10">
            {children}
          </main>
          <BottomNav />
          <BackToTop />
          <FirstVisitLily />
          <AppBadge />
          </QueryProvider>
        </NextIntlClientProvider>
      </body>
    </html>
  );
}
