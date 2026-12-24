import { BRAND_DEFAULTS } from "../lib/brand";
import { PrismaClient } from "@prisma/client";
const prisma = new PrismaClient();

async function main() {
  await prisma.settings.upsert({
    where: { id: 1 },
    update: BRAND_DEFAULTS,
    create: { id: 1, ...BRAND_DEFAULTS },
  });
  console.log("✅ Database siteName, logoUrl, email, and social handles updated to AkumaTopup!");
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(() => prisma.$disconnect());
