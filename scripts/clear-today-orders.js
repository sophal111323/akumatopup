const { PrismaClient } = require('@prisma/client');
const prisma = new PrismaClient();

const KH_TIME_OFFSET_MS = 7 * 60 * 60 * 1000;

function getCambodiaDayRange(date = new Date()) {
  const khDate = new Date(date.getTime() + KH_TIME_OFFSET_MS);
  const y = khDate.getUTCFullYear();
  const m = khDate.getUTCMonth();
  const d = khDate.getUTCDate();

  const start = new Date(Date.UTC(y, m, d) - KH_TIME_OFFSET_MS);
  const end = new Date(Date.UTC(y, m, d + 1) - KH_TIME_OFFSET_MS);
  const label = `${y}-${String(m + 1).padStart(2, '0')}-${String(d).padStart(2, '0')}`;

  return { start, end, label };
}

async function clearTodayOrders() {
  const range = getCambodiaDayRange();
  console.log(`Cambodia Day Range: ${range.start.toISOString()} to ${range.end.toISOString()} (${range.label})`);

  // Find all orders created or paid in today's range
  const todayOrders = await prisma.order.findMany({
    where: {
      OR: [
        { createdAt: { gte: range.start, lt: range.end } },
        { paidAt: { gte: range.start, lt: range.end } },
      ],
    },
    select: { id: true, orderNumber: true },
  });

  console.log(`Found ${todayOrders.length} orders to clear for today.`);
  const ids = todayOrders.map((o) => o.id);

  if (ids.length > 0) {
    // Delete related spin transactions first if any (in case DB cascade isn't enforced at client level)
    const deletedSpins = await prisma.randomSpinTransaction.deleteMany({
      where: { orderId: { in: ids } },
    });
    console.log(`Deleted ${deletedSpins.count} related RandomSpinTransactions.`);

    // Delete related gift claims if any
    const deletedGifts = await prisma.giftClaim.deleteMany({
      where: { orderId: { in: ids } },
    });
    console.log(`Deleted ${deletedGifts.count} related GiftClaims.`);

    // Delete the orders
    const deletedOrders = await prisma.order.deleteMany({
      where: { id: { in: ids } },
    });
    console.log(`Successfully deleted ${deletedOrders.count} orders for today.`);
  }

  // Verify dashboard stats now
  const whereToday = {
    createdAt: {
      gte: range.start,
      lt: range.end,
    },
  };
  const paidWhere = {
    paidAt: {
      gte: range.start,
      lt: range.end,
    },
    status: { in: ['PAID', 'PROCESSING', 'DELIVERED'] },
  };

  const [khqrGenerated, paidReadyCount, paidOrdersCount] = await Promise.all([
    prisma.order.count({
      where: {
        ...whereToday,
        OR: [
          { qrString: { not: null } },
          { paymentUrl: { not: null } },
          { paymentRef: { not: null } },
        ],
      },
    }),
    prisma.order.count({ where: paidWhere }),
    prisma.order.count({ where: paidWhere }),
  ]);

  console.log('\n--- VERIFICATION ---');
  console.log('KHQR Generated count today:', khqrGenerated);
  console.log('Paid Ready count today:', paidReadyCount);
  console.log('Paid Ready Orders Today in table:', paidOrdersCount);

  // Check remaining total orders in DB
  const remainingTotal = await prisma.order.count();
  console.log('Total remaining historical orders in DB:', remainingTotal);

  // Check that games, products, admin, settings are intact
  const games = await prisma.game.count();
  const products = await prisma.product.count();
  const admins = await prisma.admin.count();
  console.log(`Intact verification -> Games: ${games}, Products: ${products}, Admins: ${admins}`);

  await prisma.$disconnect();
}

clearTodayOrders().catch((err) => {
  console.error(err);
  process.exit(1);
});
