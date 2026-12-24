const bcrypt = require('bcryptjs');
const { PrismaClient } = require('@prisma/client');
const prisma = new PrismaClient();

async function updatePassword() {
  const email = process.env.ADMIN_EMAIL;
  const password = process.env.ADMIN_PASSWORD;
  if (!email || !password) throw new Error("Set ADMIN_EMAIL and ADMIN_PASSWORD");

  console.log('Updating password for admin:', email);
  const hash = await bcrypt.hash(password, 12);

  const admin = await prisma.admin.upsert({
    where: { email },
    update: {
      passwordHash: hash,
      active: true,
    },
    create: {
      email,
      passwordHash: hash,
      role: 'SUPERADMIN',
      active: true,
    },
  });

  // Clear any auth locks
  await prisma.adminAuthLock.deleteMany({
    where: { identifier: email.toLowerCase() },
  }).catch(() => {});

  const valid = await bcrypt.compare(password, admin.passwordHash);
  console.log('Password updated successfully!');
  console.log('Bcrypt verification check:', valid ? 'PASSED' : 'FAILED');
  console.log('Admin ID:', admin.id);
  console.log('Admin Role:', admin.role);
  console.log('Admin Active:', admin.active);

  await prisma.$disconnect();
}

updatePassword().catch((err) => {
  console.error(err);
  process.exit(1);
});
