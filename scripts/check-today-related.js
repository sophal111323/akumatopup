const { PrismaClient } = require('@prisma/client');
const prisma = new PrismaClient();

async function check() {
  const rangeStart = new Date(Date.UTC(2026, 10, 13, 17, 0, 0));
  const rangeEnd = new Date(Date.UTC(2026, 10, 14, 17, 0, 0));
  const todayOrders = await prisma.order.findMany({
    where: {
      OR: [
        { createdAt: { gte: rangeStart, lt: rangeEnd } },
        { paidAt: { gte: rangeStart, lt: rangeEnd } },
      ],
    },
    select: { id: true },
  });
  const ids = todayOrders.map((o) => o.id);
  console.log('Today order count:', ids.length);
  const spins = await prisma.randomSpinTransaction.count({ where: { orderId: { in: ids } } });
  const gifts = await prisma.giftClaim.count({ where: { orderId: { in: ids } } });
  const coupons = await prisma.couponUsage.count({ where: { orderId: { in: ids } } });
  console.log('Related spins:', spins, 'gifts:', gifts, 'coupons:', coupons);
  await prisma.$disconnect();
}

check().catch(console.error);
