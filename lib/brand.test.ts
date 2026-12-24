import { describe, expect, it } from "vitest";
import { BRAND_DEFAULTS, resolveBrand } from "./brand";

describe("AkumaTopup branding", () => {
  it("uses the store defaults when settings are unavailable", () => {
    expect(resolveBrand(null)).toEqual(BRAND_DEFAULTS);
    expect(BRAND_DEFAULTS.siteName).toBe("AkumaTopup");
  });

  it("replaces old store details without exposing other settings", () => {
    const settings = {
      siteName: "DY TOPUP",
      logoText: "Theziess Store",
      logoUrl: "/theziessstore-logo-transparent.png?v=2",
      supportTelegram: "https://t.me/TheziessStore",
      supportTikTok: "@theziess",
      supportEmail: "support@prengchatopup.com",
      telegramBotToken: "private",
    };
    expect(resolveBrand(settings)).toEqual(BRAND_DEFAULTS);
  });

  it("keeps custom settings when only the old site name needs updating", () => {
    const custom = {
      logoText: "Game shop",
      logoUrl: "/uploads/shop.png",
      supportTelegram: "@shop_support",
      supportTikTok: "@my.shop",
      supportEmail: "help@example.com",
    };
    expect(resolveBrand({ siteName: "RounMeow", ...custom })).toEqual({
      ...custom,
      siteName: "AkumaTopup",
    });
  });
});
