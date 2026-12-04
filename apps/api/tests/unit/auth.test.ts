import { describe, expect, test } from "bun:test";
import { adminToken, adminPasswordMatches } from "../../src/lib/auth";

describe("adminToken", () => {
    test("stabil untuk secret sama", () => {
        const secret = "mySecretKey";
        const token1 = adminToken(secret);
        const token2 = adminToken(secret);
        expect(token1).toBe(token2);
    });

    test("beda untuk secret berbeda", () => {
        const secret1 = "mySecretKey1";
        const secret2 = "mySecretKey2";
        const token1 = adminToken(secret1);
        const token2 = adminToken(secret2);
        expect(token1).not.toBe(token2);
    });
});

describe("adminPasswordMatches", () => {
    test("benar untuk password yang cocok", () => {
        const password = "myPassword";
        const expectedHash = "myPassword";
        expect(adminPasswordMatches(password, expectedHash)).toBe(true);
    });

    test("salah untuk password yang tidak cocok", () => {
        const password = "myPassword";
        const expectedHash = "differentPassword";
        expect(adminPasswordMatches(password, expectedHash)).toBe(false);
    });

    test("resisten terhadap length mismatch", () => {
        const password = "short";
        const expectedHash = "longerPassword";
        expect(adminPasswordMatches(password, expectedHash)).toBe(false);
    });
});