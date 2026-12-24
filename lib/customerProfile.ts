import { prisma } from "@/lib/prisma";
import type { Snapshot } from "@/lib/walletDisplay";

type Identity = { sub: string; name: string; email: string };

export const profileFields = { name: true, username: true, avatar: true } as const;

export async function readProfile(user: Identity): Promise<Snapshot["user"]> {
  const profile = await prisma.customerProfile.findUnique({
    where: { customerId: user.sub }, select: profileFields,
  });
  return {
    email: user.email,
    name: profile?.name ?? user.name,
    username: profile?.username ?? user.email.split("@")[0],
    avatar: profile?.avatar ?? null,
  };
}
