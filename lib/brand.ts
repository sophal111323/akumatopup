export const SOCIAL_LINKS = {
  telegram: { href: "https://t.me/akumatopup168", label: "@akumatopup168" },
  tiktok: { href: "https://www.tiktok.com/@akumatopup?_r=1&_t=ZS-9CRZg48fUG2", label: "@akumatopup" },
  facebook: { href: "https://facebook.com/share/1AX8nHUm2j?mibextid=wwXIfr", label: "Akuma Topup" },
} as const;

export const BRAND_DEFAULTS = {
  siteName: "AkumaTopup",
  logoText: "AkumaTopup",
  logoUrl: "/Akumatopup.png",
  supportTelegram: SOCIAL_LINKS.telegram.label,
  supportTikTok: SOCIAL_LINKS.tiktok.label,
  supportEmail: "support@akumatopup.com",
};

type BrandSettings = {
  [Key in keyof typeof BRAND_DEFAULTS]?: string | null;
};

// Older installs can still have the previous store defaults in Settings.
const previousBrand = /^(?:sasuke[\s_-]*topup|dy[\s_-]*topup|theziess?(?:\s*store)?|rounmeow|prengchatopup|nengtopup|jasmintopup)$/i;

function storeName(value?: string | null) {
  const name = value?.trim();
  return !name || previousBrand.test(name) ? BRAND_DEFAULTS.siteName : name;
}

function socialHandle(value: string | null | undefined, fallback: string) {
  const raw = value?.trim();
  if (!raw) return fallback;
  const handle = raw
    .replace(/^https?:\/\/(?:www\.)?(?:t\.me|tiktok\.com)\//i, "")
    .replace(/^@/, "")
    .split(/[/?#]/)[0];
  return !handle || previousBrand.test(handle) || /^(?:sasuke_topup_kh|sasuke[._-]?topup\.com)$/i.test(handle) ? fallback : raw;
}

export function resolveBrand(settings?: BrandSettings | null) {
  const logo = settings?.logoUrl?.trim();
  const logoName = logo?.split(/[?#]/)[0].split("/").pop()
    ?.replace(/(?:-(?:new|admin))?-logo(?:-transparent)?\.png$/i, "");
  const email = settings?.supportEmail?.trim();
  const domain = email?.split("@")[1]?.split(".")[0];

  return {
    siteName: storeName(settings?.siteName),
    logoText: storeName(settings?.logoText),
    logoUrl: !logo || /^\/(?:logo(?:\.backup)?|sa[ks]ukeTopup)\.png(?:[?#]|$)/i.test(logo) || previousBrand.test(logoName || "")
      ? BRAND_DEFAULTS.logoUrl : logo,
    supportTelegram: socialHandle(settings?.supportTelegram, BRAND_DEFAULTS.supportTelegram),
    supportTikTok: socialHandle(settings?.supportTikTok, BRAND_DEFAULTS.supportTikTok),
    supportEmail: !email || previousBrand.test(domain || "") ? BRAND_DEFAULTS.supportEmail : email,
  };
}
