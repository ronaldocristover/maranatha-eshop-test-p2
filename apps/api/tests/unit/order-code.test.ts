import { describe, expect, test } from "bun:test";
import { generateOrderCode } from "../../src/lib/order-code";

describe("generateOrderCode", () => {
  test("format ORD- + 8 karakter dari alphabet yang diizinkan", () => {
    for (let i = 0; i < 1000; i++) {
      const code = generateOrderCode();
      expect(code).toMatch(/^ORD-[ABCDEFGHJKLMNPQRSTUVWXYZ23456789]{8}$/);
    }
  });

  test("tidak pernah mengandung I, O, 0, 1", () => {
    for (let i = 0; i < 1000; i++) {
      expect(generateOrderCode().slice(4)).not.toMatch(/[IO01]/);
    }
  });

  test("hasil acak (sampel banyak tidak semuanya sama)", () => {
    const set = new Set(Array.from({ length: 100 }, generateOrderCode));
    expect(set.size).toBeGreaterThan(90);
  });
});