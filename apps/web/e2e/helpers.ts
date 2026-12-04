import { expect, type Page } from '@playwright/test';

/** Kartu produk (link ke /products/:id), bukan link "Produk" di header. */
export const productCards = (page: Page) => page.locator('main a[href^="/products/"]');

/**
 * Buka halaman dan tunggu sampai JS selesai dimuat (hydration),
 * supaya klik tombol Svelte (onclick) benar-benar diproses.
 */
export async function open(page: Page, url: string) {
	await page.goto(url, { waitUntil: 'networkidle' });
}

/** Buka produk pertama di /products lalu tambahkan ke cart. Return nama produk. */
export async function addFirstProductToCart(page: Page, qty = 1): Promise<string> {
	await open(page, '/products');
	const card = productCards(page).first();
	const name = (await card.locator('h3').innerText()).trim();
	await card.click();
	await expect(page.getByRole('heading', { level: 1, name })).toBeVisible();
	await page.waitForLoadState('networkidle');

	await page.getByLabel('Jumlah').fill(String(qty));
	await page.getByRole('button', { name: 'Tambah ke Cart' }).click();
	await expect(page.getByTestId('cart-badge')).toHaveText(String(qty));
	return name;
}

/** Isi form checkout dan buat pesanan. Return kode order dari URL /order/:code. */
export async function checkout(page: Page): Promise<string> {
	await open(page, '/checkout');
	await page.getByLabel('Nama', { exact: true }).fill('Pembeli E2E');
	await page.getByLabel('Email', { exact: true }).fill('pembeli.e2e@example.com');
	await page.getByLabel('Telepon', { exact: true }).fill('081234567890');
	await page.getByLabel('Alamat Pengiriman').fill('Jl. Playwright No. 1, Bandung');
	await page.getByRole('button', { name: 'Buat Pesanan' }).click();

	await page.waitForURL(/\/order\/ORD-[A-Z0-9]{8}$/);
	return page.url().split('/order/')[1]!;
}
