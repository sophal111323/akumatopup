export type Deposit = {
  id: string;
  amountCents: number;
  status: "PENDING" | "PAID" | "EXPIRED" | "FAILED" | "REVIEW";
  createdAt: string;
  expiresAt: string;
  checkoutUrl: string | null;
  qrString: string | null;
};

export const MAX_AVATAR_BYTES = 5 * 1024 * 1024;

export type Snapshot = {
  balanceCents: number;
  deposits: Deposit[];
  spins: { amountCents: number; orderNumber: string; playerUid: string; token: string }[];
  user: { name: string; email: string; username: string; avatar: string | null };
};

export const dollars = (cents: number) => "$" + (cents / 100).toFixed(2);
export const labels = {
  PENDING: "រង់ចាំការទូទាត់",
  PAID: "បានដាក់ប្រាក់",
  EXPIRED: "ផុតកំណត់",
  FAILED: "មិនជោគជ័យ",
  REVIEW: "ត្រូវការផ្ទៀងផ្ទាត់",
};

export function abaDepositLink(row: Deposit) {
  if (row.status !== "PENDING" || !row.checkoutUrl || !row.qrString ||
      !(Date.parse(row.expiresAt) > Date.now())) return null;
  return "abamobilebank://ababank.com?type=payway&qrcode=" + encodeURIComponent(row.qrString);
}

export function isMobileBankingDevice() {
  return /Android|iPhone|iPad|iPod/i.test(navigator.userAgent) ||
    (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1);
}
