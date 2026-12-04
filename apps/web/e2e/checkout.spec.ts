import { expect, test } from '@playwright/test';
import { addFirstProductToCart, checkout } from './helpers';

test('checkout -> redirect ke /order/:code -> status pending + instruksi transfer', async ({ page }) => {
	const name = await addFirstProductToCart(page, 1);
	const code = await checkout(page);

	await expect(page.getByRole('heading', { name: `Pesanan ${code}` })).toBeVisible();
	await expect(page.getByText('Menunggu Pembayaran')).toBeVisible();
	await expect(page.getByRole('heading', { name: 'Instruksi Pembayaran' })).toBeVisible();
	await expect(page.getByText(process.env.BANK_NAME!, { exact: false }).first()).toBeVisible();
	await expect(page.getByText(process.env.BANK_ACCOUNT_NUMBER!, { exact: false })).toBeVisible();
	await expect(page.getByText(`${name} × 1`)).toBeVisible();

	// cart dikosongkan setelah pesanan dibuat
	await expect(page.getByTestId('cart-badge')).toHaveCount(0);
});

test('checkout dengan cart kosong menampilkan pesan', async ({ page }) => {
	await page.goto('/checkout', { waitUntil: 'networkidle' });
	await expect(page.getByText('Cart kosong.')).toBeVisible();
	await expect(page.getByRole('button', { name: 'Buat Pesanan' })).toHaveCount(0);
});
