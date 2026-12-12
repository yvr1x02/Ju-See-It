import type { Metadata, Viewport } from "next";
import { Fraunces, Inter } from "next/font/google";
import { notFound } from "next/navigation";
import { hasLocale, NextIntlClientProvider } from "next-intl";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { AccountMenu } from "@/components/account-menu";
import { LanguageSwitcher } from "@/components/language-switcher";
import { QueryProvider } from "@/components/query-provider";
import { QuickSearch } from "@/components/quick-search";
import { SiteFooter } from "@/components/site-footer";
import { Link } from "@/i18n/navigation";
import { routing } from "@/i18n/routing";
import "../globals.css";

// latin-ext for Polish and Spanish (DESIGN).
const fraunces = Fraunces({ subsets: ["latin", "latin-ext"], display: "swap", variable: "--font-fraunces" });
const inter = Inter({ subsets: ["latin", "latin-ext"], display: "swap", variable: "--font-inter" });

const navLink = "flex min-h-11 items-center rounded-full px-4 text-small font-semibold text-ink no-underline hover:bg-raised";

export function generateStaticParams() {
  return routing.locales.map((locale) => ({ locale }));
}

export async function generateMetadata({ params }: LayoutProps<"/[locale]">): Promise<Metadata> {
  const { locale } = await params;
  const t = await getTranslations({ locale, namespace: "Metadata" });
  return {
    title: { template: "%s · Ju see it?", default: "Ju see it?" },
    description: t("description"),
    alternates: {
      languages: Object.fromEntries(routing.locales.map((other) => [other, `/${other}`])),
    },
  };
}

export const viewport: Viewport = {
  colorScheme: "dark",
  themeColor: "#140a12",
};

export default async function LocaleLayout({ children, params }: LayoutProps<"/[locale]">) {
  const { locale } = await params;
  if (!hasLocale(routing.locales, locale)) notFound();
  setRequestLocale(locale);
  const t = await getTranslations("Layout");

  return (
    <html lang={locale} className={`${fraunces.variable} ${inter.variable}`}>
      <body className="flex min-h-dvh flex-col">
        <NextIntlClientProvider>
          <QueryProvider>
          <a
            href="#content"
            className="sr-only focus:not-sr-only focus:m-2 focus:flex focus:min-h-11 focus:items-center focus:self-start focus:rounded-control focus:bg-raised focus:px-4 focus:text-small focus:font-semibold focus:text-ink"
          >
            {t("skipToContent")}
          </a>
          <header className="border-b border-border">
            <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-3 px-5 py-3 sm:px-8">
              <Link
                href="/"
                aria-label={t("home")}
                className="flex min-h-11 items-center rounded-control font-display text-2xl font-bold text-ink no-underline"
              >
                Ju see it<span className="text-pistachio">?</span>
              </Link>
              <div className="flex flex-wrap items-center gap-2">
                <QuickSearch />
                <nav aria-label={t("mainNav")}>
                  <ul className="flex items-center">
                    <li>
                      <Link href="/list" className={navLink}>
                        {t("list")}
                      </Link>
                    </li>
                    <li>
                      <Link href="/settings" className={navLink}>
                        {t("settings")}
                      </Link>
                    </li>
                  </ul>
                </nav>
                <LanguageSwitcher />
                <AccountMenu />
              </div>
            </div>
          </header>
          <main id="content" tabIndex={-1} className="mx-auto w-full max-w-7xl flex-1 px-5 py-10 outline-none sm:px-8">
            {children}
          </main>
          <SiteFooter />
          </QueryProvider>
        </NextIntlClientProvider>
      </body>
    </html>
  );
}
