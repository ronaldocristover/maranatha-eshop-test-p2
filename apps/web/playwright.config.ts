import { defineConfig, devices } from '@playwright/test';
import { existsSync, readFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const webDir = path.dirname(fileURLToPath(import.meta.url));
const rootDir = path.resolve(webDir, '../..');

// Muat .env di root repo (tanpa menimpa env yang sudah di-set, mis. dari CI).
// Nilai ini diwarisi oleh webServer (api + web) dan oleh file test (ADMIN_PASSWORD, BANK_NAME).
const envFile = path.join(rootDir, '.env');
if (existsSync(envFile)) {
	for (const line of readFileSync(envFile, 'utf8').split(/\r?\n/)) {
		const m = line.match(/^\s*([A-Z0-9_]+)\s*=\s*(.*?)\s*$/);
		if (m && process.env[m[1]!] === undefined) {
			process.env[m[1]!] = m[2]!.replace(/^(['"])(.*)\1$/, '$2');
		}
	}
}

// Default sama dengan .env.example, supaya jalan tanpa .env (mis. di CI)
const defaults: Record<string, string> = {
	DATABASE_URL: 'mysql://root:root@localhost:3306/maranatha',
	ADMIN_PASSWORD: 'admin123',
	ADMIN_SESSION_SECRET: 'e2e-session-secret',
	SHIPPING_FLAT_FEE: '15000',
	BANK_NAME: 'BCA',
	BANK_ACCOUNT_NUMBER: '1234567890',
	BANK_ACCOUNT_HOLDER: 'PT Maranatha',
	S3_BUCKET: 'maranatha',
	S3_ENDPOINT: 'http://localhost:9000',
	S3_ACCESS_KEY_ID: 'minioadmin',
	S3_SECRET_ACCESS_KEY: 'minioadmin',
	S3_PUBLIC_BASE_URL: 'http://localhost:9000/maranatha'
};
for (const [key, value] of Object.entries(defaults)) process.env[key] ??= value;

const isCI = !!process.env.CI;

export default defineConfig({
	testDir: './e2e',
	// semua skenario memakai satu database yang sama -> jalankan berurutan
	fullyParallel: false,
	workers: 1,
	forbidOnly: isCI,
	retries: isCI ? 2 : 0,
	reporter: isCI ? [['list'], ['html', { open: 'never' }]] : 'list',
	timeout: 60_000,
	use: {
		baseURL: 'http://localhost:5173',
		trace: 'retain-on-failure',
		screenshot: 'only-on-failure'
	},
	projects: [{ name: 'chromium', use: { ...devices['Desktop Chrome'] } }],
	// Nyalakan api + web jika belum jalan. Kalau `bun run dev` sudah jalan, server itu dipakai ulang.
	webServer: [
		{
			command: 'bun run dev',
			cwd: path.join(rootDir, 'apps/api'),
			url: 'http://localhost:8787/health',
			reuseExistingServer: !isCI,
			timeout: 120_000
		},
		{
			command: 'bun run dev',
			cwd: webDir,
			url: 'http://localhost:5173',
			reuseExistingServer: !isCI,
			timeout: 120_000
		}
	]
});
