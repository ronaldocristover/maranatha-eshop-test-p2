import { expect, test } from '@playwright/test';
import { addFirstProductToCart, open } from './helpers';

test('tambah ke cart -> badge bertambah -> qty tersimpan setelah reload', async ({ page }) => {
	// context Playwright selalu baru, jadi cart (localStorage) mulai kosong
	await open(page, '/');
	await expect(page.getByTestId('cart-badge')).toHaveCount(0);

	const name = await addFirstProductToCart(page, 2);
	const badge = page.getByTestId('cart-badge');
	await expect(badge).toHaveText('2');

	// tambah 1 lagi -> badge jadi 3
	await page.getByLabel('Jumlah').fill('1');
	await page.getByRole('button', { name: 'Tambah ke Cart' }).click();
	await expect(badge).toHaveText('3');

	// reload: cart dibaca ulang dari localStorage
	await page.reload({ waitUntil: 'networkidle' });
	await expect(badge).toHaveText('3');

	await open(page, '/cart');
	await expect(page.getByText(name, { exact: true })).toBeVisible();
	await expect(page.getByRole('spinbutton')).toHaveValue('3');

	// hapus item -> cart kosong, badge hilang
	await page.getByRole('button', { name: 'Hapus' }).click();
	await expect(page.getByText('Cart kosong.')).toBeVisible();
	await expect(badge).toHaveCount(0);
});
