import { afterEach, beforeEach, describe, expect, test } from "bun:test";
import { envFromProcess } from "../../src/env";

const REQUIRED = {
    ADMIN_PASSWORD: "secret-admin",
    ADMIN_SESSION_SECRET: "test-secret",
    BANK_NAME: "BCA",
    BANK_ACCOUNT_NUMBER: "1234567890",
    BANK_ACCOUNT_HOLDER: "PT Test",
    S3_BUCKET: "maranatha",
    S3_PUBLIC_BASE_URL: "http://localhost:9000/maranatha",
    S3_ACCESS_KEY_ID: "test",
    S3_SECRET_ACCESS_KEY: "test",
};
const OPTIONAL = ["SHIPPING_FLAT_FEE", "S3_REGION", "S3_ENDPOINT"];

let backup: NodeJS.ProcessEnv;

beforeEach(() => {
    backup = { ...process.env };
    for (const key of [...Object.keys(REQUIRED), ...OPTIONAL]) delete process.env[key];
    Object.assign(process.env, REQUIRED);
});

afterEach(() => {
    process.env = backup;
});

describe("envFromProcess", () => {
    test("env lengkap -> objek Env valid", () => {
        process.env.SHIPPING_FLAT_FEE = "15000";
        process.env.S3_REGION = "ap-southeast-1";
        process.env.S3_ENDPOINT = "http://localhost:9000";

        expect(envFromProcess()).toEqual({
            adminPassword: "secret-admin",
            adminSessionSecret: "test-secret",
            shippingFlatFee: 15000,
            bankName: "BCA",
            bankAccountNumber: "1234567890",
            bankAccountHolder: "PT Test",
            s3Bucket: "maranatha",
            s3Region: "ap-southeast-1",
            s3Endpoint: "http://localhost:9000",
            s3PublicBaseUrl: "http://localhost:9000/maranatha",
            awsAccessKeyId: "test",
            awsSecretAccessKey: "test",
        });
    });

    test("default untuk env opsional", () => {
        const env = envFromProcess();
        expect(env.shippingFlatFee).toBe(0);
        expect(env.s3Region).toBe("us-east-1");
        expect(env.s3Endpoint).toBeUndefined();
    });

    test.each(Object.keys(REQUIRED))("%s hilang -> throw", (key) => {
        delete process.env[key];
        expect(() => envFromProcess()).toThrow(`env ${key} is required`);
    });

    test("string kosong dianggap hilang", () => {
        process.env.BANK_NAME = "";
        expect(() => envFromProcess()).toThrow("env BANK_NAME is required");
    });
});
