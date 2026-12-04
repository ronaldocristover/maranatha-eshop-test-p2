import { expect, test } from '@playwright/test';
import { productCards } from './helpers';

// JavaScript dimatikan: kalau kartu produk tetap muncul, berarti HTML-nya dari SSR.
test.describe('SSR katalog produk', () => {
	test.use({ javaScriptEnabled: false });

	test('home menampilkan kartu produk terbaru', async ({ page }) => {
		await page.goto('/');
		await expect(page.getByRole('heading', { name: 'Produk Terbaru' })).toBeVisible();
		const cards = productCards(page);
		await expect(cards.first()).toBeVisible();
		expect(await cards.count()).toBeGreaterThan(0);
		expect(await cards.count()).toBeLessThanOrEqual(4);
	});

	test('halaman produk menampilkan kartu dengan nama, gambar, dan harga', async ({ page }) => {
		await page.goto('/products');
		await expect(page.getByRole('heading', { name: 'Semua Produk' })).toBeVisible();
		const cards = productCards(page);
		await expect(cards.first()).toBeVisible();
		expect(await cards.count()).toBeGreaterThan(0);

		const first = cards.first();
		await expect(first.locator('h3')).not.toBeEmpty();
		await expect(first.locator('img')).toHaveAttribute('src', /^https?:\/\//);
		await expect(first).toContainText('Rp');
	});

	test('klik kartu membuka detail produk', async ({ page }) => {
		await page.goto('/products');
		const first = productCards(page).first();
		const name = (await first.locator('h3').innerText()).trim();
		await first.click();
		await expect(page).toHaveURL(/\/products\/\d+$/);
		await expect(page.getByRole('heading', { level: 1, name })).toBeVisible();
		await expect(page.getByText(/Stok/)).toBeVisible();
	});
});
