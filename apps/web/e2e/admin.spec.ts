import { expect, test, type Page } from '@playwright/test';
import { addFirstProductToCart, checkout, open } from './helpers';

async function loginAdmin(page: Page, password: string) {
	await open(page, '/admin');
	await page.getByLabel('Password Admin').fill(password);
	await page.getByRole('button', { name: 'Masuk' }).click();
}

test('password admin salah -> pesan error', async ({ page }) => {
	await loginAdmin(page, 'password-salah-e2e');
	await expect(page.getByText('Password salah.')).toBeVisible();
});

test('login admin -> approve order -> halaman order menampilkan paid', async ({ page }) => {
	// 1. pembeli membuat pesanan
	await addFirstProductToCart(page, 1);
	const code = await checkout(page);
	await expect(page.getByText('Menunggu Pembayaran')).toBeVisible();

	// 2. admin login dan approve pesanan tersebut
	await loginAdmin(page, process.env.ADMIN_PASSWORD!);
	await expect(page.getByRole('button', { name: 'Logout admin' })).toBeVisible();
	const row = page.locator('div.p-4', { hasText: code });
	await expect(row).toBeVisible();
	await row.getByRole('button', { name: 'Approve' }).click();
	await expect(row).toHaveCount(0); // hilang dari daftar pending

	// 3. halaman order publik sekarang "Sudah Dibayar"
	await open(page, `/order/${code}`);
	await expect(page.getByText('Sudah Dibayar')).toBeVisible();
	await expect(page.getByText(/Pembayaran diterima/)).toBeVisible();
	await expect(page.getByRole('heading', { name: 'Instruksi Pembayaran' })).toHaveCount(0);
});
