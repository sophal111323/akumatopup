import { prisma } from "../lib/prisma";

async function main() {
  console.log("🔍 Checking local PostgreSQL + Prisma connection...\n");

  try {
    // 1. Check Admin
    const admin = await prisma.admin.findUnique({
      where: { email: process.env.ADMIN_EMAIL || "" },
    });
    if (!admin) {
      throw new Error(`Admin with email ${process.env.ADMIN_EMAIL} not found!`);
    }
    console.log(`✅ Admin verified: ${admin.email} (Role: ${admin.role}, Active: ${admin.active})`);

    // 2. Check Games
    const games = await prisma.game.findMany({
      include: { products: true },
    });
    console.log(`✅ Games loaded: ${games.length} games in database`);
    for (const g of games) {
      console.log(`   - ${g.name} (${g.slug}): ${g.products.length} products`);
    }

    // 3. Check Settings
    const settings = await prisma.settings.findFirst();
    console.log(`✅ Settings loaded: Site name = "${settings?.siteName}"`);

    console.log("\n🎉 All local database checks passed successfully!");
  } catch (err) {
    console.error("❌ Database verification failed:", err);
    process.exit(1);
  } finally {
    await prisma.$disconnect();
  }
}

main();
