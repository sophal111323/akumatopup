import { resolveBrand } from "@/lib/brand";
import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { withAdminAuth } from "@/lib/withAdminAuth";

export const dynamic = "force-dynamic";

export const GET = withAdminAuth(
  async () => {
    const settings = await prisma.settings.upsert({
      where: { id: 1 },
      update: {},
      create: {
        id: 1,
        siteName: "AkumaTopup",
        exchangeRate: 4100,
        maintenanceMode: false,
      },
      select: {
        logoUrl: true,
        logoText: true,
        logoTagline: true,
      },
    });

    const { logoUrl, logoText } = resolveBrand(settings);
    return NextResponse.json({
      logoUrl,
      logoText,
      logoTagline: settings.logoTagline ?? null,
    });
  },
  { permission: "settings.read" }
);
