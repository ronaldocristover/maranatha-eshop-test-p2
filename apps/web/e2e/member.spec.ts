import { expect, test, type Page } from '@playwright/test';
import { open } from './helpers';

const nav = (page: Page) => page.getByRole('navigation');

test('register member -> login -> logout', async ({ page }) => {
	const name = `Member E2E ${Date.now()}`;
	const email = `e2e-${Date.now()}@example.com`;
	const password = 'rahasia123';

	// register -> otomatis login, kembali ke home
	await open(page, '/register');
	await page.getByLabel('Nama').fill(name);
	await page.getByLabel('Email').fill(email);
	await page.getByLabel('Password').fill(password);
	await page.getByRole('button', { name: 'Daftar' }).click();
	await expect(page).toHaveURL(/\/$/);
	await expect(nav(page).getByText(name)).toBeVisible();

	// logout
	await nav(page).getByRole('button', { name: 'Logout' }).click();
	await expect(nav(page).getByRole('link', { name: 'Login' })).toBeVisible();
	await expect(nav(page).getByText(name)).toHaveCount(0);

	// login lagi dengan akun yang sama
	await open(page, '/login');
	await page.getByLabel('Email').fill(email);
	await page.getByLabel('Password').fill(password);
	await page.getByRole('button', { name: 'Login' }).click();
	await expect(page).toHaveURL(/\/$/);
	await expect(nav(page).getByText(name)).toBeVisible();

	// sesi bertahan setelah reload (cookie member_session)
	await page.reload({ waitUntil: 'networkidle' });
	await expect(nav(page).getByText(name)).toBeVisible();

	// logout terakhir
	await nav(page).getByRole('button', { name: 'Logout' }).click();
	await expect(nav(page).getByRole('link', { name: 'Login' })).toBeVisible();
});

test('login dengan password salah -> pesan error', async ({ page }) => {
	await open(page, '/login');
	await page.getByLabel('Email').fill('tidak-ada@example.com');
	await page.getByLabel('Password').fill('salah12345');
	await page.getByRole('button', { name: 'Login' }).click();
	await expect(page.getByText('Email atau password salah.')).toBeVisible();
});

test('register dengan email yang sudah dipakai -> pesan error', async ({ page }) => {
	// email member demo dari seed
	await open(page, '/register');
	await page.getByLabel('Nama').fill('Duplikat');
	await page.getByLabel('Email').fill('demo@maranatha.dev');
	await page.getByLabel('Password').fill('rahasia123');
	await page.getByRole('button', { name: 'Daftar' }).click();
	await expect(page.getByText('Email sudah terdaftar.')).toBeVisible();
});
