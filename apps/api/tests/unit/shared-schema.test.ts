import { describe, expect, test } from "bun:test";
import { createOrderSchema } from "shared";

const valid = {
    customerName: "Budi",
    customerEmail: "budi@example.com",
    customerPhone: "081234567890",
    shippingAddress: "Jl. Sudirman No. 1, Jakarta",
    items: [{ productId: 1, qty: 2 }],
};

describe("createOrderSchema", () => {
    test("input valid diterima", () => {
        expect(createOrderSchema.safeParse(valid).success).toBe(true);
    });

    test("email invalid ditolak", () => {
        const res = createOrderSchema.safeParse({ ...valid, customerEmail: "bukan-email" });
        expect(res.success).toBe(false);
    });

    test("qty 99 diterima, qty 100 ditolak", () => {
        expect(createOrderSchema.safeParse({ ...valid, items: [{ productId: 1, qty: 99 }] }).success).toBe(true);
        expect(createOrderSchema.safeParse({ ...valid, items: [{ productId: 1, qty: 100 }] }).success).toBe(false);
    });

    test("qty 0 ditolak", () => {
        expect(createOrderSchema.safeParse({ ...valid, items: [{ productId: 1, qty: 0 }] }).success).toBe(false);
    });

    test("alamat kurang dari 10 karakter ditolak", () => {
        expect(createOrderSchema.safeParse({ ...valid, shippingAddress: "Jl. A" }).success).toBe(false);
    });

    test("productId nol / negatif ditolak", () => {
        expect(createOrderSchema.safeParse({ ...valid, items: [{ productId: 0, qty: 1 }] }).success).toBe(false);
        expect(createOrderSchema.safeParse({ ...valid, items: [{ productId: -1, qty: 1 }] }).success).toBe(false);
    });

    test("items kosong ditolak", () => {
        expect(createOrderSchema.safeParse({ ...valid, items: [] }).success).toBe(false);
    });

    test("field harga dari client di-strip", () => {
        const res = createOrderSchema.safeParse({
            ...valid,
            total: 1,
            subtotal: 1,
            items: [{ productId: 1, qty: 2, price: 1, unitPrice: 1 }],
        });
        expect(res.success).toBe(true);
        if (!res.success) return;
        expect(res.data).not.toHaveProperty("total");
        expect(res.data).not.toHaveProperty("subtotal");
        expect(res.data.items[0]).toEqual({ productId: 1, qty: 2 });
    });
});
