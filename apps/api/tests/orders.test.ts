import type { RowDataPacket } from "mysql2/promise";
import { describe, test, expect, beforeAll, afterAll, spyOn } from "bun:test";
import * as orderCode from "../src/lib/order-code";
import type { Pool } from "mysql2/promise";
import { createPool } from "mysql2/promise";
import { setupTestDb, getTestPool, teardownTestDb, resetToSeed } from "./setup";
import { buildApp } from "../src/app";
import { memberToken, MEMBER_COOKIE } from "../src/lib/member-session";
import type { Env } from "../src/env";

let pool: ReturnType<typeof getTestPool>;

beforeAll(async () => {
  await setupTestDb();
  pool = getTestPool();
});

afterAll(async () => {
  await teardownTestDb();
});

const env: Env = {
  adminPassword: "secret-admin",
  adminSessionSecret: "test-secret",
  shippingFlatFee: 15000,
  bankName: "BCA",
  bankAccountNumber: "1234567890",
  bankAccountHolder: "PT Test",
  s3Bucket: "maranatha",
  s3Region: "us-east-1",
  s3PublicBaseUrl: "http://localhost:9000/maranatha",
  awsAccessKeyId: "test",
  awsSecretAccessKey: "test",
};

type ProductRow = RowDataPacket & { id: number; name: string; price: number; stock: number; is_active: number };

async function getProducts(): Promise<ProductRow[]> {
  const [rows] = await pool.query<ProductRow[]>(
    "SELECT id, name, price, stock, is_active FROM products ORDER BY id"
  );
  return rows;
}

const validCustomer = {
  customerName: "Budi Santoso",
  customerEmail: "budi@example.com",
  customerPhone: "081234567890",
  shippingAddress: "Jl. Melati No. 10, Bandung, Jawa Barat",
};

describe("POST /api/orders", () => {
  test("valid order -> 201, server-computed totals, item snapshots", async () => {
    const app = buildApp({ pool, env });
    const products = await getProducts();
    const a = products[0]!;
    const b = products[2]!;

    const res = await app.request("/api/orders", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({
        ...validCustomer,
        items: [
          { productId: a.id, qty: 2 },
          { productId: b.id, qty: 1 },
        ],
      }),
    });
    expect(res.status).toBe(201);
    const body = (await res.json()) as { code: string };
    expect(body.code).toMatch(/^ORD-[A-Z0-9]{8}$/);

    // lookup
    const lookup = await app.request(`/api/orders/${body.code}`);
    expect(lookup.status).toBe(200);
    const order = (await lookup.json()) as {
      code: string;
      status: string;
      subtotal: number;
      shippingFee: number;
      total: number;
      items: { productName: string; unitPrice: number; qty: number; lineTotal: number }[];
      payment: { bankName: string; accountNumber: string; accountHolder: string };
      customerEmail?: string;
      customerPhone?: string;
    };
    const expectedSubtotal = a.price * 2 + b.price * 1;
    expect(order.subtotal).toBe(expectedSubtotal);
    expect(order.shippingFee).toBe(env.shippingFlatFee);
    expect(order.total).toBe(expectedSubtotal + env.shippingFlatFee);
    expect(order.status).toBe("pending");
    expect(order.items).toEqual([
      { productName: a.name, unitPrice: a.price, qty: 2, lineTotal: a.price * 2 },
      { productName: b.name, unitPrice: b.price, qty: 1, lineTotal: b.price * 1 },
    ]);
    expect(order.payment).toEqual({
      bankName: env.bankName,
      accountNumber: env.bankAccountNumber,
      accountHolder: env.bankAccountHolder,
    });
    // data sensitif tidak bocor di endpoint publik
    expect(order.customerEmail).toBeUndefined();
    expect(order.customerPhone).toBeUndefined();
  });

  test("member session links order to member", async () => {
    const demoId = await resetToSeed();
    const app = buildApp({ pool, env });
    const products = await getProducts();
    const res = await app.request("/api/orders", {
      method: "POST",
      headers: {
        "content-type": "application/json",
        cookie: `${MEMBER_COOKIE}=${memberToken(env.adminSessionSecret, demoId)}`,
      },
      body: JSON.stringify({
        ...validCustomer,
        items: [{ productId: products[0]!.id, qty: 1 }],
      }),
    });
    expect(res.status).toBe(201);
    const [rows] = await pool.query<(RowDataPacket & { member_id: number | null })[]>(
      "SELECT member_id FROM orders ORDER BY id DESC LIMIT 1"
    );
    expect(rows[0]!.member_id).toBe(demoId);
  });

  test("unknown product -> 400 PRODUCT_UNAVAILABLE", async () => {
    const app = buildApp({ pool, env });
    const res = await app.request("/api/orders", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({
        ...validCustomer,
        items: [{ productId: 9999, qty: 1 }],
      }),
    });
    expect(res.status).toBe(400);
    const body = (await res.json()) as { error: string };
    expect(body.error).toBe("PRODUCT_UNAVAILABLE");
  });

  test("inactive product -> 400 PRODUCT_UNAVAILABLE", async () => {
    const app = buildApp({ pool, env });
    const products = await getProducts();
    const p = products[0]!;
    await pool.query("UPDATE products SET is_active = 0 WHERE id = ?", [p.id]);
    const res = await app.request("/api/orders", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({
        ...validCustomer,
        items: [{ productId: p.id, qty: 1 }],
      }),
    });
    expect(res.status).toBe(400);
    expect(((await res.json()) as { error: string }).error).toBe("PRODUCT_UNAVAILABLE");
    await pool.query("UPDATE products SET is_active = 1 WHERE id = ?", [p.id]);
  });

  test("qty exceeds stock -> 409 OUT_OF_STOCK with available list", async () => {
    const app = buildApp({ pool, env });
    const products = await getProducts();
    const p = products[0]!;
    const res = await app.request("/api/orders", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({
        ...validCustomer,
        items: [{ productId: p.id, qty: p.stock + 10 }],
      }),
    });
    expect(res.status).toBe(409);
    const body = (await res.json()) as { error: string; items: { productId: number; available: number }[] };
    expect(body.error).toBe("OUT_OF_STOCK");
    expect(body.items).toEqual([{ productId: p.id, available: p.stock }]);
  });

  test("invalid body -> 400 VALIDATION (price fields stripped)", async () => {
    const app = buildApp({ pool, env });
    const products = await getProducts();
    const res = await app.request("/api/orders", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({
        ...validCustomer,
        customerName: "",
        items: [{ productId: products[0]!.id, qty: 1, unitPrice: 1 }],
      }),
    });
    expect(res.status).toBe(400);
    const body = (await res.json()) as { error: string };
    expect(body.error).toBe("VALIDATION");
  });

  test("unknown code -> 404", async () => {
    const app = buildApp({ pool, env });
    const res = await app.request("/api/orders/ORD-UNKNOWNX");
    expect(res.status).toBe(404);
  });
});

// ===== Tugas 1b: celah integration test =====

const ISO_REGEX = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}\.\d{3}Z$/;

async function postOrder(app: ReturnType<typeof buildApp>, items: unknown, cookie?: string) {
  return app.request("/api/orders", {
    method: "POST",
    headers: { "content-type": "application/json", ...(cookie ? { cookie } : {}) },
    body: JSON.stringify({ ...validCustomer, items }),
  });
}

async function countOrders(): Promise<number> {
  const [[row]] = await pool.query<(RowDataPacket & { n: number })[]>("SELECT COUNT(*) AS n FROM orders");
  return Number(row!.n);
}

describe("POST /api/orders — kode order unik (retry ER_DUP_ENTRY)", () => {
  const DUP_CODE = "ORD-DUPDUP22";

  async function insertOrderWithCode(code: string) {
    await pool.query(
      "INSERT INTO orders (code, customer_name, customer_email, customer_phone, shipping_address, subtotal, shipping_fee, total, status) VALUES (?, 'Lama', 'lama@x.co', '08123', 'Jl Lama 1', 1, 0, 1, 'pending')",
      [code]
    );
  }

  test("kode tabrakan sekali -> retry dengan kode baru -> 201", async () => {
    await resetToSeed();
    await insertOrderWithCode(DUP_CODE);
    const spy = spyOn(orderCode, "generateOrderCode")
      .mockReturnValueOnce(DUP_CODE)
      .mockReturnValueOnce("ORD-BARU2345");
    try {
      const app = buildApp({ pool, env });
      const products = await getProducts();
      const res = await postOrder(app, [{ productId: products[0]!.id, qty: 1 }]);
      expect(res.status).toBe(201);
      expect(((await res.json()) as { code: string }).code).toBe("ORD-BARU2345");
      expect(spy).toHaveBeenCalledTimes(2);
      // order lama tidak tertimpa, order baru tersimpan dengan item-nya
      const [rows] = await pool.query<(RowDataPacket & { code: string; items: number })[]>(
        "SELECT o.code, COUNT(i.id) AS items FROM orders o LEFT JOIN order_items i ON i.order_id = o.id GROUP BY o.id ORDER BY o.id"
      );
      expect(rows.map((r) => [r.code, Number(r.items)])).toEqual([
        [DUP_CODE, 0],
        ["ORD-BARU2345", 1],
      ]);
    } finally {
      spy.mockRestore();
    }
  });

  test("tabrakan 3x berturut-turut -> gagal 500, tidak ada order baru", async () => {
    await resetToSeed();
    await insertOrderWithCode(DUP_CODE);
    const spy = spyOn(orderCode, "generateOrderCode").mockReturnValue(DUP_CODE);
    try {
      const app = buildApp({ pool, env });
      const products = await getProducts();
      const before = await countOrders();
      const res = await postOrder(app, [{ productId: products[0]!.id, qty: 1 }]);
      expect(res.status).toBe(500);
      expect(spy).toHaveBeenCalledTimes(3);
      expect(await countOrders()).toBe(before);
    } finally {
      spy.mockRestore();
    }
  });
});

describe("POST /api/orders — memberId", () => {
  async function memberIdOf(code: string) {
    const [[row]] = await pool.query<(RowDataPacket & { member_id: number | null })[]>(
      "SELECT member_id FROM orders WHERE code = ?",
      [code]
    );
    return row!.member_id;
  }

  test("order member login -> memberId tersimpan", async () => {
    const demoId = await resetToSeed();
    const app = buildApp({ pool, env });
    const products = await getProducts();
    const res = await postOrder(
      app,
      [{ productId: products[0]!.id, qty: 1 }],
      `${MEMBER_COOKIE}=${memberToken(env.adminSessionSecret, demoId)}`
    );
    expect(res.status).toBe(201);
    const { code } = (await res.json()) as { code: string };
    expect(await memberIdOf(code)).toBe(demoId);
  });

  test("order guest (tanpa cookie) -> memberId null", async () => {
    const app = buildApp({ pool, env });
    const products = await getProducts();
    const res = await postOrder(app, [{ productId: products[0]!.id, qty: 1 }]);
    expect(res.status).toBe(201);
    const { code } = (await res.json()) as { code: string };
    expect(await memberIdOf(code)).toBeNull();
  });

  test("cookie member palsu -> diperlakukan sebagai guest (memberId null)", async () => {
    const app = buildApp({ pool, env });
    const products = await getProducts();
    const res = await postOrder(app, [{ productId: products[0]!.id, qty: 1 }], `${MEMBER_COOKIE}=palsu`);
    expect(res.status).toBe(201);
    const { code } = (await res.json()) as { code: string };
    expect(await memberIdOf(code)).toBeNull();
  });
});

describe("POST /api/orders — edge validasi", () => {
  test("qty 99 diterima (stok cukup)", async () => {
    await resetToSeed();
    const products = await getProducts();
    const p = products[0]!;
    await pool.query("UPDATE products SET stock = 100 WHERE id = ?", [p.id]);
    const app = buildApp({ pool, env });
    const res = await postOrder(app, [{ productId: p.id, qty: 99 }]);
    expect(res.status).toBe(201);
    await pool.query("UPDATE products SET stock = ? WHERE id = ?", [p.stock, p.id]);
  });

  test("qty 100 ditolak -> 400 VALIDATION", async () => {
    const app = buildApp({ pool, env });
    const products = await getProducts();
    const res = await postOrder(app, [{ productId: products[0]!.id, qty: 100 }]);
    expect(res.status).toBe(400);
    expect(await res.json()).toEqual({ error: "VALIDATION" });
  });

  test.each([0, -1])("productId %d -> 400 VALIDATION", async (productId) => {
    const app = buildApp({ pool, env });
    const before = await countOrders();
    const res = await postOrder(app, [{ productId, qty: 1 }]);
    expect(res.status).toBe(400);
    expect(await res.json()).toEqual({ error: "VALIDATION" });
    expect(await countOrders()).toBe(before);
  });
});

describe("GET /api/orders/:code — format tanggal", () => {
  test("createdAt ISO string, paidAt null untuk order pending", async () => {
    const app = buildApp({ pool, env });
    const products = await getProducts();
    const res = await postOrder(app, [{ productId: products[0]!.id, qty: 1 }]);
    const { code } = (await res.json()) as { code: string };

    const order = (await (await app.request(`/api/orders/${code}`)).json()) as {
      createdAt: string;
      paidAt: string | null;
    };
    expect(order.createdAt).toMatch(ISO_REGEX);
    expect(new Date(order.createdAt).toISOString()).toBe(order.createdAt);
    expect(order.paidAt).toBeNull();
  });
});
