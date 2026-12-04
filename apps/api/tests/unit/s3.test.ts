import { describe, expect, test } from "bun:test";
import { createS3Presigner } from "../../src/lib/s3";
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
    s3Endpoint: "http://localhost:9000",
    s3PublicBaseUrl: "http://localhost:9000/maranatha",
    awsAccessKeyId: "test",
    awsSecretAccessKey: "test",
};

const presigner = createS3Presigner(env);
const KEY_REGEX = /^products\/[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}-foto\.png$/;

describe("createS3Presigner", () => {
    test("tolak content-type bukan gambar", async () => {
        await expect(
            presigner.createPresignedUpload({ filename: "dok.pdf", contentType: "application/pdf" })
        ).rejects.toThrow("INVALID_CONTENT_TYPE");
    });

    test("tolak image/gif (tidak ada di whitelist)", async () => {
        await expect(
            presigner.createPresignedUpload({ filename: "anim.gif", contentType: "image/gif" })
        ).rejects.toThrow("INVALID_CONTENT_TYPE");
    });

    test.each(["image/jpeg", "image/png", "image/webp"])("terima %s", async (contentType) => {
        const res = await presigner.createPresignedUpload({ filename: "foto.png", contentType });
        expect(res.fields["Content-Type"]).toBe(contentType);
    });

    test("key berbentuk products/<uuid>-<nama>", async () => {
        const res = await presigner.createPresignedUpload({ filename: "foto.png", contentType: "image/png" });
        expect(res.fields.key).toMatch(KEY_REGEX);
    });

    test("publicUrl = S3_PUBLIC_BASE_URL + key", async () => {
        const res = await presigner.createPresignedUpload({ filename: "foto.png", contentType: "image/png" });
        expect(res.publicUrl).toBe(`${env.s3PublicBaseUrl}/${res.fields.key}`);
    });

    test("uuid berbeda tiap upload", async () => {
        const a = await presigner.createPresignedUpload({ filename: "foto.png", contentType: "image/png" });
        const b = await presigner.createPresignedUpload({ filename: "foto.png", contentType: "image/png" });
        expect(a.fields.key).not.toBe(b.fields.key);
    });
});
