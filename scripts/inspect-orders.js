const { PrismaClient } = require('@prisma/client');
const prisma = new PrismaClient();

async function check() {
  const total = await prisma.order.count();
  const byStatus = await prisma.order.groupBy({
    by: ['status'],
    _count: true,
  });

  const sample = await prisma.order.findMany({
    take: 5,
    orderBy: { createdAt: 'desc' },
    select: {
      orderNumber: true,
      amountUsd: true,
      status: true,
      createdAt: true,
      paidAt: true,
    },
  });

  console.log('Total orders in DB:', total);
  console.log('Orders by status:', byStatus);
  console.log('Latest 5 orders:', sample);

  // Check today's orders
  const now = new Date();
  const startOfDay = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  const todayCount = await prisma.order.count({
    where: { createdAt: { gte: startOfDay } },
  });
  console.log("Orders created today (local time):", todayCount);

  await prisma.$disconnect();
}

check().catch(console.error);
