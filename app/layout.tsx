import { SOCIAL_LINKS } from "@/lib/brand";
import type { Metadata, Viewport } from "next";
import "./globals.css";
import { headers } from "next/headers";
import { CurrencyProvider } from "@/lib/currency";
import RouteProgress from "@/components/RouteProgress";
import AnnouncementBar from "@/components/AnnouncementBar";
import MaintenanceGate from "@/components/MaintenanceGate";
import PublicDataRefresh from "@/components/PublicDataRefresh";
import TelegramFloatingButton from "@/components/TelegramFloatingButton";
import DisableZoom from "@/components/DisableZoom";
import { getPublicSettings } from "@/lib/publicData";

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  maximumScale: 1,
  userScalable: false,
  viewportFit: "cover",
};

export const metadata: Metadata = {
  authors: [{ name: "AkumaTopup" }],
  creator: "AkumaTopup",
  publisher: "AkumaTopup",
  metadataBase: new URL("https://akumatopup.com"),
  title: {
    default: "AkumaTopup - សេវាកម្មបញ្ចូលលុយហ្គេម Free Fire, Mobile Legends, PUBG នៅកម្ពុជា",
    template: "%s | AkumaTopup",
  },
  description:
    "AkumaTopup - ហាងបញ្ចូលលុយហ្គេមអនឡាញឈានមុខគេនៅកម្ពុជា។ បញ្ចូលពេជ្រ Free Fire, Mobile Legends Diamonds, PUBG Mobile UC យ៉ាងរហ័ស ២៤/៧ ទូទាត់តាម KHQR សុវត្ថិភាពខ្ពស់។",
  keywords: [
    // Khmer Primary Keywords
    "បញ្ចូលលុយហ្គេម",
    "ទិញពេជ្រ Free Fire",
    "បញ្ចូលពេជ្រ Free Fire កម្ពុជា",
    "ទិញពេជ្រ FF តម្លៃថោក",
    "បញ្ចូលពេជ្រ Mobile Legends",
    "ទិញពេជ្រ MLBB",
    "ទិញ UC PUBG Mobile",
    "បញ្ចូលលុយ PUBG កម្ពុជា",
    "បញ្ចូលលុយហ្គេមតាម KHQR",
    "ហាងលក់ពេជ្រ AkumaTopup",
    "Top up game Cambodia",
    "សេវាបញ្ចូលពេជ្ររហ័ស 24 ម៉ោង",
    // English Secondary Keywords
    "AkumaTopup",
    "AkumaTopup Store",
    "Free Fire diamond top up",
    "Mobile Legends diamonds top up",
    "PUBG Mobile UC shop Cambodia",
    "KHQR payment game topup",
    "cheap game diamonds Cambodia",
  ],
  alternates: {
    canonical: "https://akumatopup.com",
  },
  robots: {
    index: true,
    follow: true,
    googleBot: {
      index: true,
      follow: true,
      "max-video-preview": -1,
      "max-image-preview": "large",
      "max-snippet": -1,
    },
  },
  openGraph: {
    type: "website",
    locale: "km_KH",
    alternateLocale: ["en_US"],
    url: "https://akumatopup.com",
    siteName: "AkumaTopup",
    title: "AkumaTopup - សេវាកម្មបញ្ចូលលុយហ្គេម Free Fire, Mobile Legends, PUBG នៅកម្ពុជា",
    description:
      "បញ្ចូលពេជ្រ Free Fire, Mobile Legends Diamonds, PUBG UC យ៉ាងរហ័ស ទូទាត់តាម KHQR សុវត្ថិភាព ២៤/៧។",
    images: [
      {
        url: "/Akumatopup.png",
        width: 1254,
        height: 1254,
        alt: "Akuma Topup Cambodia",
      },
    ],
  },
  twitter: {
    card: "summary_large_image",
    title: "AkumaTopup - សេវាកម្មបញ្ចូលលុយហ្គេមនៅកម្ពុជា",
    description:
      "Instant Top Up for Free Fire, Mobile Legends, PUBG with KHQR payment.",
    images: ["/Akumatopup.png"],
  },
  icons: {
    icon: [
      { url: "/favicon.ico" },
      { url: "/icon.png", sizes: "32x32", type: "image/png" },
      { url: "/icon-192.png", sizes: "192x192", type: "image/png" },
      { url: "/icon-512.png", sizes: "512x512", type: "image/png" },
    ],
    apple: [
      { url: "/apple-touch-icon.png", sizes: "180x180", type: "image/png" },
    ],
  },
  other: {
    "geo.region": "KH",
    "geo.placename": "Phnom Penh",
  },
};

export default async function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const headersList = await headers();
  const nonce = headersList.get("x-nonce") ?? undefined;

  const settings = await getPublicSettings();
  const exchangeRate = settings.exchangeRate;

  // JSON-LD Structured Data for Google Search Indexing
  const jsonLdSchema = {
    "@context": "https://schema.org",
    "@graph": [
      {
        "@type": "Organization",
        "@id": "https://akumatopup.com/#organization",
        name: "AkumaTopup",
        alternateName: "AkumaTopup Cambodia",
        url: "https://akumatopup.com",
        logo: "https://akumatopup.com/icon-512.png",
        description:
          "សេវាកម្មបញ្ចូលលុយហ្គេមអនឡាញឈានមុខគេនៅកម្ពុជា សម្រាប់ Free Fire, Mobile Legends, PUBG Mobile, Roblox, និង Minecraft។",
        sameAs: [
          SOCIAL_LINKS.telegram.href,
          SOCIAL_LINKS.tiktok.href,
          SOCIAL_LINKS.facebook.href,
        ],
      },
      {
        "@type": "WebSite",
        "@id": "https://akumatopup.com/#website",
        url: "https://akumatopup.com",
        name: "AkumaTopup",
        description: "Instant Game Top-Up Store in Cambodia with KHQR Payment",
        publisher: {
          "@id": "https://akumatopup.com/#organization",
        },
        inLanguage: ["km-KH", "en-US"],
        potentialAction: {
          "@type": "SearchAction",
          target: "https://akumatopup.com/?search={search_term_string}",
          "query-input": "required name=search_term_string",
        },
      },
      {
        "@type": "OnlineStore",
        "@id": "https://akumatopup.com/#store",
        name: "AkumaTopup",
        url: "https://akumatopup.com",
        description: "ហាងបញ្ចូលពេជ្រ និងទិញ Item ហ្គេមស្របច្បាប់រហ័សទាន់ចិត្ត ២៤/៧",
        priceRange: "$0.01 - $500",
        paymentAccepted: "KHQR, ABA Mobile, ACLEDA Mobile, Wing Bank",
        currenciesAccepted: "USD, KHR",
        parentOrganization: {
          "@id": "https://akumatopup.com/#organization",
        },
      },
    ],
  };

  return (
    <html data-scroll-behavior="smooth" lang="km">
      <head>
        {nonce && (
          <style nonce={nonce} suppressHydrationWarning />
        )}
        {/* JSON-LD Schema Markup */}
        <script
          type="application/ld+json"
          nonce={nonce}
          dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLdSchema) }}
        />
      </head>
      <body>
        <DisableZoom />
        <RouteProgress />
        <PublicDataRefresh scope="settings" intervalMs={20000} />

        <CurrencyProvider exchangeRate={exchangeRate}>
          <AnnouncementBar />
          <MaintenanceGate />
          {children}
          <TelegramFloatingButton />
        </CurrencyProvider>
      </body>
    </html>
  );
}
