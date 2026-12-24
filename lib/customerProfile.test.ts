import { beforeEach, describe, expect, it, vi } from "vitest";
import { NextRequest } from "next/server";
import { readFileSync } from "node:fs";
import { POST } from "@/app/api/profile/route";
import { GET } from "@/app/api/history/route";

const client = vi.hoisted(() => ({ session: vi.fn(), save: vi.fn(), count: vi.fn(), list: vi.fn() }));
vi.mock("@/lib/prisma", () => ({
  prisma: {
    customerProfile: { upsert: client.save },
    order: { count: client.count, findMany: client.list },
    $transaction: (queries: Promise<unknown>[]) => Promise.all(queries),
  },
}));
vi.mock("@/lib/googleAuth", () => ({
  noStore: { "Cache-Control": "private, no-store" },
  googleConfig: () => ({ origin: "http://localhost:3000", sessionCookie: "test" }),
  getCustomer: client.session,
}));
vi.mock("@/lib/orderToken", () => ({ generateOrderToken: () => "signed-test-order" }));

const site = "http://localhost:3000";
const user = { sub: "account-1", email: "customer@example.com", name: "Test" };
function edit(avatar?: Blob, origin = site) {
  const body = new FormData();
  body.set("name", "សាកល្បង");
  body.set("username", "New.Name");
  body.set("customerId", "other");
  if (avatar) body.set("avatar", avatar, "example.png");
  return POST(new NextRequest(site + "/api/profile", { method: "POST", headers: { origin }, body }));
}
const history = () => GET(new NextRequest(site + "/api/history?customerId=other&page=2&status=done&q=test"));

beforeEach(() => {
  vi.resetAllMocks();
  client.session.mockResolvedValue(user);
});

describe("Customer profile and history", () => {
  it("requires a session and rejects cross-origin edits", async () => {
    expect((await edit(undefined, "https://example.invalid")).status).toBe(403);
    client.session.mockResolvedValue(null);
    expect((await edit()).status).toBe(401);
    expect((await history()).status).toBe(401);
    expect(client.save).not.toHaveBeenCalled();
    expect(client.list).not.toHaveBeenCalled();
  });

  it("edits only the signed-in profile and keeps the avatar on text edits", async () => {
    client.save.mockResolvedValue({ name: "សាកល្បង", username: "new.name", avatar: null });
    const response = await edit();
    expect(response.status).toBe(200);
    expect(client.save.mock.calls[0][0]).toMatchObject({
      where: { customerId: user.sub }, create: { customerId: user.sub },
      update: { name: "សាកល្បង", username: "new.name", avatar: undefined },
    });
    expect((await response.json()).user.email).toBe(user.email);
    client.save.mockRejectedValue({ code: "P2002" });
    expect((await edit()).status).toBe(409);
  });

  it("rejects false MIME labels and stores only a re-encoded thumbnail", async () => {
    expect((await edit(new Blob(["bad image"], { type: "image/png" }))).status).toBe(400);
    expect(client.save).not.toHaveBeenCalled();
    const png = readFileSync("public/google-g.png");
    client.save.mockResolvedValue({ name: "Test" });
    expect((await edit(new Blob([png], { type: "image/png" }))).status).toBe(200);
    expect(client.save.mock.calls[0][0].update.avatar).toMatch(/^data:image\/webp;base64,/);
  });

  it("uses the session for both page and count, including filtered requests", async () => {
    client.count.mockResolvedValue(11);
    client.list.mockResolvedValue([]);
    const response = await history();
    expect(response.headers.get("cache-control")).toContain("no-store");
    expect(await response.json()).toMatchObject({ page: 2, total: 11, pages: 2 });
    const query = client.list.mock.calls[0][0];
    expect(query).toMatchObject({ skip: 10, take: 10, where: { customerId: user.sub, status: "DELIVERED" } });
    expect(query.where.AND).toBeDefined();
    expect(client.count).toHaveBeenCalledWith({ where: query.where });
  });
});
