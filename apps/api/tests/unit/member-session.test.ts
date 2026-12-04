import { describe, expect, test } from "bun:test";
import { Hono } from "hono";
import { memberToken, memberIdFromCookie, MEMBER_COOKIE } from "../../src/lib/member-session";
import type { Env } from "../../src/env";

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

const app = new Hono();
app.get("/", (c) => c.json({ id: memberIdFromCookie(c, env) }));

async function idFromCookieHeader(cookie?: string) {
    const res = await app.request("/", cookie ? { headers: { Cookie: cookie } } : {});
    return ((await res.json()) as { id: number | null }).id;
}

describe("memberToken", () => {
    test("stabil untuk secret sama", () => {
        const secret = "mySecretKey";
        const memberId = 123;
        const token1 = memberToken(secret, memberId);
        const token2 = memberToken(secret, memberId);
        expect(token1).toBe(token2);
    });

    test("beda untuk secret berbeda", () => {
        const secret1 = "mySecretKey1";
        const secret2 = "mySecretKey2";
        const memberId = 123;
        const token1 = memberToken(secret1, memberId);
        const token2 = memberToken(secret2, memberId);
        expect(token1).not.toBe(token2);
    });

    test("beda untuk id member berbeda", () => {
        expect(memberToken("mySecretKey", 1)).not.toBe(memberToken("mySecretKey", 2));
    });
});

describe("memberIdFromCookie", () => {
    test("mengembalikan id yang benar untuk cookie valid", async () => {
        const token = memberToken(env.adminSessionSecret, 7);
        expect(await idFromCookieHeader(`${MEMBER_COOKIE}=${token}`)).toBe(7);
    });

    test("null jika tidak ada cookie", async () => {
        expect(await idFromCookieHeader()).toBeNull();
    });

    test("null untuk cookie asal-asalan", async () => {
        expect(await idFromCookieHeader(`${MEMBER_COOKIE}=token-palsu`)).toBeNull();
    });

    test("null untuk token yang dibuat dengan secret lain", async () => {
        const token = memberToken("secret-lain", 7);
        expect(await idFromCookieHeader(`${MEMBER_COOKIE}=${token}`)).toBeNull();
    });
});
