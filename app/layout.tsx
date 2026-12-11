import type { Metadata, Viewport } from "next"
import { Inter, JetBrains_Mono, Mulish } from "next/font/google"
import { TooltipProvider } from "@/components/ui/tooltip"
import { Toaster } from "@/components/ui/sonner"
import { AppThemeProvider } from "@/components/admin/theme-provider"
import { AttributionTracker } from "@/components/marketing/attribution-tracker"
import {
  GoogleTagManager,
} from "@/components/marketing/google-tag-manager"
import { MicrosoftClarity } from "@/components/marketing/microsoft-clarity"
import { MicrosoftClarityHead } from "@/components/marketing/microsoft-clarity-head"
import { RouteProgressBar } from "@/components/marketing/route-progress-bar"
import { TrustpilotInviteBootstrap } from "@/components/marketing/trustpilot-invite-bootstrap"
import { TrustpilotWidgetBootstrap } from "@/components/marketing/trustpilot-widget-bootstrap"
import { getRequestLocale } from "@/lib/i18n/get-locale"
import { getAppBaseUrl } from "@/lib/mail"
import { DEFAULT_OG_IMAGE } from "@/lib/page-content"
import { getSettings, isSearchIndexingEnabled } from "@/lib/settings"
import "./globals.css"

const inter = Inter({
  subsets: ["latin", "latin-ext", "cyrillic"],
  variable: "--font-inter",
  display: "swap",
  preload: false,
})
const jetbrainsMono = JetBrains_Mono({
  subsets: ["latin", "latin-ext", "cyrillic"],
  variable: "--font-jetbrains-mono",
  display: "swap",
  preload: false,
})

/**
 * Museo Sans is not on Google Fonts. Mulish is the closest free alternative.
 * Loaded as `--font-museo-sans` and applied only via `.brand-frontend`
 * (homepage + /book), not admin.
 */
const museoSans = Mulish({
  subsets: ["latin", "latin-ext", "cyrillic"],
  weight: ["500", "600", "700", "800"],
  variable: "--font-museo-sans",
  display: "swap",
  preload: false,
})

const FALLBACK_BRAND = "Landed Albania"
const FALLBACK_FAVICON = "/marketing/favicon.png"

async function resolveBrandName() {
  try {
    const settings = await getSettings()
    const name = settings.companyName?.trim()
    return name || FALLBACK_BRAND
  } catch {
    return FALLBACK_BRAND
  }
}

async function resolveFaviconUrl() {
  try {
    const settings = await getSettings()
    const url = settings.faviconUrl?.trim()
    return url || FALLBACK_FAVICON
  } catch {
    return FALLBACK_FAVICON
  }
}

async function resolveSearchIndexingEnabled() {
  return isSearchIndexingEnabled()
}

async function resolveTrackingIds() {
  try {
    const settings = await getSettings()
    return {
      gtmContainerId: settings.gtmContainerId?.trim() || "",
      clarityProjectId: settings.clarityProjectId?.trim() || "",
    }
  } catch {
    return {
      gtmContainerId: "",
      clarityProjectId: "",
    }
  }
}

export async function generateMetadata(): Promise<Metadata> {
  const [brand, favicon, indexingEnabled] = await Promise.all([
    resolveBrandName(),
    resolveFaviconUrl(),
    resolveSearchIndexingEnabled(),
  ])
  const isSvg = favicon.toLowerCase().endsWith(".svg")
  const isIco = favicon.toLowerCase().endsWith(".ico")
  const type = isSvg
    ? "image/svg+xml"
    : isIco
      ? "image/x-icon"
      : favicon.toLowerCase().endsWith(".webp")
        ? "image/webp"
        : "image/png"

  const description =
    "Book a private Tirana Airport transfer across Albania. Fixed fares, flight tracking, meet-and-greet, and cash on arrival."

  return {
    metadataBase: new URL(getAppBaseUrl()),
    title: {
      default: brand,
      template: `%s · ${brand}`,
    },
    description,
    manifest: "/manifest.webmanifest",
    icons: {
      icon: [{ url: favicon, type }],
      apple: [{ url: favicon }],
      shortcut: [favicon],
    },
    appleWebApp: {
      capable: true,
      title: brand,
      statusBarStyle: "default",
    },
    openGraph: {
      siteName: brand,
      title: brand,
      description,
      images: [
        { url: DEFAULT_OG_IMAGE, width: 1200, height: 630, alt: brand },
      ],
    },
    twitter: {
      card: "summary_large_image",
    },
    robots: indexingEnabled
      ? { index: true, follow: true }
      : { index: false, follow: false, nocache: true },
  }
}

export const viewport: Viewport = {
  viewportFit: "cover",
  colorScheme: "light dark",
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#f7f8fa" },
    { media: "(prefers-color-scheme: dark)", color: "#141a24" },
  ],
}

export default async function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode
}>) {
  const [locale, { gtmContainerId, clarityProjectId }] = await Promise.all([
    getRequestLocale(),
    resolveTrackingIds(),
  ])
  const trustpilotKey =
    process.env.NEXT_PUBLIC_TRUSTPILOT_INTEGRATION_KEY?.trim() || ""
  return (
    <html
      lang={locale}
      suppressHydrationWarning
      className={`${inter.variable} ${jetbrainsMono.variable} ${museoSans.variable}`}
    >
      <head>
        <link
          rel="alternate"
          type="text/plain"
          href="/llms.txt"
          title="LLMs.txt"
        />
        {/* Trustpilot asks for the invitejs register snippet in <head> on every page */}
        <TrustpilotInviteBootstrap integrationKey={trustpilotKey} />
        {/* Microsoft Clarity tag in <head> (skipped on /admin & /driver; Consent API v2 default denied) */}
        <MicrosoftClarityHead projectId={clarityProjectId} />
      </head>
      <body className="font-sans antialiased">
        <RouteProgressBar />
        <AttributionTracker />
        <GoogleTagManager containerId={gtmContainerId} />
        <MicrosoftClarity projectId={clarityProjectId} />
        {/* TrustBox widget bootstrap (Review Collector, etc.) */}
        <TrustpilotWidgetBootstrap />
        <AppThemeProvider>
          <TooltipProvider>{children}</TooltipProvider>
          <Toaster richColors position="top-right" />
        </AppThemeProvider>
      </body>
    </html>
  )
}
