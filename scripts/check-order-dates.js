const { PrismaClient } = require('@prisma/client');
const prisma = new PrismaClient();

async function run() {
  const dates = await prisma.$queryRaw`SELECT date_trunc('day', "createdAt") as day, count(*) FROM "Order" GROUP BY day ORDER BY day DESC LIMIT 15`;
  console.log('Order dates:');
  console.log(dates);

  const rangeStart = new Date(Date.UTC(2026, 10, 13, 17, 0, 0)); // Cambodia today start
  const rangeEnd = new Date(Date.UTC(2026, 10, 14, 17, 0, 0));

  const todayOrders = await prisma.order.count({
    where: {
      OR: [
        { createdAt: { gte: rangeStart, lt: rangeEnd } },
        { paidAt: { gte: rangeStart, lt: rangeEnd } },
      ]
    }
  });

  console.log('Orders falling into Cambodia Today range:', todayOrders);
  await prisma.$disconnect();
}

run().catch(console.error);
