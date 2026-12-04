Tugas Praktikum
Mahasiswa diminta untuk mempelajari repository aplikasi e-commerce yang telah disediakan.
Adapun tugas yang harus dikerjakan:
a. Analisis Struktur Repository
Pelajari struktur folder dan file pada repository, kemudian identifikasi:
•⁠ ⁠Struktur direktori frontend.
  - Frontend ada di `apps/web` (SvelteKit), dengan kode utama di `apps/web/src`.
  - `src/routes/`: halaman berbasis file routing SvelteKit, yaitu `/` (home), `/products`, `/products/[id]`, `/cart`, `/checkout`, `/order/[code]`, `/login`, `/register`, dan `/admin`, ditambah `+layout.svelte` dan `+error.svelte`.
  - Halaman yang di-render di server (SSR) memakai `+page.server.ts`: home, daftar produk, detail produk, dan halaman order. Halaman lain (cart, checkout, login, register, admin) hanya berjalan di browser.
  - `src/lib/`: kode bersama frontend.
    - `api.ts` berisi semua fungsi pemanggil API.
    - `format.ts` berisi helper format.
    - `components/ProductCard.svelte` adalah komponen kartu produk.
    - `stores/cart.svelte.ts` dan `stores/member.svelte.ts` adalah state keranjang dan member (Svelte 5 runes).
  - `src/hooks.server.ts`: reverse proxy `/api` ke backend saat production.
  - `src/app.html` dan `src/app.css`: template HTML dan CSS (Tailwind).
  - `static/`: file statis seperti `robots.txt`.
  - Konfigurasi: `vite.config.ts` (berisi konfigurasi SvelteKit, Tailwind, dan proxy `/api` saat dev; tidak ada `svelte.config.js`), `tsconfig.json`, `package.json`, dan `Dockerfile`.
•⁠ ⁠Struktur direktori backend.
  - Backend ada di `apps/api` (REST API dengan Hono).
  - `src/index.ts`: entry point. Membaca env, membuat koneksi database, lalu menjalankan server di port 8787.
  - `src/app.ts`: fungsi `buildApp()` yang merangkai semua route di bawah `/api` dan memasang middleware admin.
  - `src/routes/`: modul endpoint, yaitu `products.ts`, `orders.ts`, `member-auth.ts`, `admin-auth.ts`, `admin-orders.ts`, dan `admin-products.ts`.
  - `src/lib/`: logika pendukung.
    - `auth.ts` untuk sesi admin.
    - `member-session.ts` untuk sesi member.
    - `order-code.ts` untuk generator kode order.
    - `s3.ts` untuk presigned upload gambar.
  - `src/db/`: `schema.ts` (definisi tabel), `client.ts` (koneksi), dan `migrate.ts` (menjalankan migrasi).
  - `src/env.ts`: validasi environment variable. `src/seed.ts`: mengisi data produk contoh.
  - `drizzle/`: file migrasi SQL hasil generate drizzle-kit.
  - `tests/`: test dengan `bun:test`. Integration test (pakai MySQL) ada di `tests/*.test.ts`, dan unit test (tanpa DB) di `tests/unit/`.
  - Konfigurasi: `drizzle.config.ts`, `tsconfig.json`, `package.json`, dan `Dockerfile`.
•⁠ ⁠Struktur shared package (jika tersedia).
  - Tersedia di `packages/shared`, dengan nama package `shared`.
  - Isinya hanya satu file, `src/index.ts`. File ini berisi schema validasi zod (misalnya `createOrderSchema` dan `adminProductInputSchema`) beserta tipe TypeScript-nya (`z.infer`).
  - Dipakai bersama oleh `apps/api` dan `apps/web` lewat dependency `"shared": "workspace:*"`. Dengan begitu aturan validasi dan tipe data frontend dan backend selalu sama.
  - Tidak ada proses build. Source `.ts` langsung dipakai oleh Bun dan Vite.
•⁠ ⁠Konfigurasi database.
  - Database MySQL 8, dijalankan lewat Docker (`docker-compose.yml`):
    - service `mysql` untuk development di port 3306, database `maranatha`;
    - service `mysql-test` untuk testing di port 3308, database `maranatha_test`.
  - Koneksi diatur lewat env `DATABASE_URL` (dan `DATABASE_URL_TEST` untuk test) dengan format `mysql://user:pass@host:port/db`.
  - Schema tabel ada di `apps/api/src/db/schema.ts`, berisi tabel `products`, `members`, `orders`, dan `order_items`.
  - `apps/api/drizzle.config.ts` adalah konfigurasi drizzle-kit (dialect mysql, lokasi schema, dan folder output migrasi `./drizzle`).
  - File migrasi SQL ada di `apps/api/drizzle/`. Koneksi pool dibuat di `src/db/client.ts`, dan data awal di `src/seed.ts`.
  - Test memakai DSN `mysql://root:root@localhost:3308/maranatha_test` di `tests/setup.ts`.
•⁠ ⁠File konfigurasi environment.
  - `.env.example` di root adalah template yang disalin menjadi `.env`. File `.env` tidak di-commit karena masuk `.gitignore`.
  - Variabel yang tersedia:
    - API: `API_PORT`, `DATABASE_URL`, `DATABASE_URL_TEST`.
    - Admin: `ADMIN_PASSWORD`, `ADMIN_SESSION_SECRET`.
    - Pembayaran: `SHIPPING_FLAT_FEE`, `BANK_NAME`, `BANK_ACCOUNT_NUMBER`, `BANK_ACCOUNT_HOLDER`.
    - S3/MinIO: `S3_BUCKET`, `S3_REGION`, `S3_ENDPOINT`, `S3_ACCESS_KEY_ID`, `S3_SECRET_ACCESS_KEY`, `S3_PUBLIC_BASE_URL`.
    - Web: `API_INTERNAL_URL`.
  - `apps/api/src/env.ts` membaca dan memvalidasi env. Kalau ada variabel wajib yang kosong, API berhenti saat start dengan error `env <KEY> is required`.
  - `tsconfig.base.json` adalah konfigurasi TypeScript bersama (strict). Konfigurasi ini di-extend oleh `tsconfig.json` di tiap app dan package.
•⁠ ⁠File konfigurasi Docker.
  - `docker-compose.yml` di root mendefinisikan beberapa service:
    - `mysql` dan `mysql-test` aktif secara default.
    - `minio` dan `minio-init` ada di profile `dev`. Keduanya menyediakan penyimpanan file mirip S3 untuk upload gambar dan membuat bucket-nya.
    - `api`, `web`, dan `migrate-seed` ada di profile `deploy`. Ketiganya menjalankan aplikasi lengkap di dalam container (web di port 3002, api di port 8788), dan `migrate-seed` menjalankan migrasi dan seed.
  - `apps/api/Dockerfile` adalah image backend berbasis `oven/bun:1`.
  - `apps/web/Dockerfile` adalah image frontend. Build SvelteKit dijalankan dengan adapter-bun.
  - Kedua Dockerfile menyalin `package.json` dan `bun.lock` lebih dulu, lalu menjalankan `bun install --frozen-lockfile`, baru kemudian menyalin source, supaya cache layer optimal.
•⁠ ⁠File dokumentasi dan instruksi pengerjaan.
  - `README.md` berisi gambaran proyek dan cara menjalankannya.
  - `AGENTS.md` berisi panduan repository: perintah, arsitektur, alur order, model auth, konvensi kode, dan cara testing.
  - `TASK_FOR_YOU.md` berisi instruksi tugas: unit, integration, dan E2E test (1a–1d), CI/CD dengan GitHub Actions (2), dokumentasi test (3), serta cara pengumpulan.
  - `docs/superpowers/specs/2026-12-02-toko-online-design.md` adalah dokumen desain, dan `docs/superpowers/plans/2026-12-02-toko-online.md` adalah rencana implementasi.
  - `apps/web/README.md` adalah README bawaan template SvelteKit.
  - `scripts/smoke.sh` adalah smoke test E2E berbasis curl untuk alur order, approve admin, sampai status `paid`.

b. Analisis Teknologi yang Digunakan
Identifikasi teknologi, framework, library, dan tools yang digunakan dalam proyek.
Jelaskan fungsi masing-masing teknologi, khususnya:
•⁠ ⁠Teknologi frontend.
  - **SvelteKit 3**: framework web full-stack untuk routing berbasis file, SSR (`+page.server.ts`), dan server hooks (reverse proxy `/api`).
  - **Svelte 5 (runes)**: library UI berbasis komponen. State reaktif ditulis dengan `$state`, `$derived`, `$props`, dan `$effect`.
  - **Vite 8**: dev server (hot reload, proxy `/api` ke backend saat dev) dan bundler untuk build production.
  - **Tailwind CSS v4** (lewat `@tailwindcss/vite`): framework CSS utility-first untuk styling.
  - **TypeScript**: memberi tipe statis pada kode. **svelte-check** dipakai untuk typecheck file Svelte (`bun run check`).
  - **@sveltejs/adapter-bun**: menghasilkan server production SvelteKit yang berjalan di Bun (`build/index.js`).
  - **localStorage**: menyimpan isi keranjang (key `cart`) di browser.
•⁠ ⁠Teknologi backend.
  - **Hono 4**: web framework ringan untuk membuat REST API (routing, middleware, cookie, response JSON). App bisa dites in-process dengan `app.request()`.
  - **Zod 4**: validasi input request. Schema-nya berasal dari package `shared`, dan input tidak valid dijawab `400 VALIDATION`.
  - **AWS SDK v3** (`@aws-sdk/client-s3`, `@aws-sdk/s3-presigned-post`): membuat presigned POST supaya browser bisa upload gambar langsung ke S3/MinIO.
  - **node:crypto** (HMAC-SHA256, `timingSafeEqual`): membuat dan memverifikasi token cookie sesi admin dan member.
  - **Bun.password**: hashing password member.
  - **bun:test**: framework testing untuk unit dan integration test.
  - **TypeScript**: tipe statis, dijalankan langsung oleh Bun tanpa compile.
•⁠ ⁠Database yang digunakan.
  - **MySQL 8**, database relasional untuk menyimpan produk, member, order, dan item order.
  - Dijalankan sebagai container Docker: `mysql` (dev, port 3306) dan `mysql-test` (test, port 3308), supaya data test terpisah dari data development.
  - Transaksi dan `SELECT … FOR UPDATE` dipakai saat admin meng-approve order, supaya pengurangan stok aman dari race condition.
  - Uang disimpan sebagai integer rupiah, tidak pernah float.
  - **MinIO/S3** (tambahan, bukan database relasional): object storage untuk file gambar produk.
•⁠ ⁠ORM atau library untuk mengakses database.
  - **Drizzle ORM** (`drizzle-orm`): ORM type-safe untuk mendefinisikan tabel di TypeScript (`schema.ts`), menulis query, dan menjalankan transaksi. Kolom camelCase di TS dipetakan ke snake_case di MySQL (contoh `imageUrl` ↔ `image_url`).
  - **drizzle-kit**: CLI untuk meng-generate file migrasi SQL dari schema ke folder `apps/api/drizzle/`.
  - **mysql2**: driver MySQL untuk Node/Bun. Drizzle memakainya di balik layar untuk membuat connection pool dan mengirim query.
•⁠ ⁠Runtime dan package manager.
  - **Bun** (`engines.bun >= 1.1`) dipakai sebagai:
    - runtime JavaScript/TypeScript yang menjalankan file `.ts` langsung tanpa compile;
    - test runner (`bun test`);
    - bundler (`bun build`);
    - package manager (`bun install`).
  - Repo berbentuk **monorepo dengan Bun workspaces** (`apps/*`, `packages/*`). Satu `bun install` memasang dependency semua workspace, dan versinya dikunci di satu file `bun.lock` yang ikut di-commit.
  - `bun run --filter '*' dev` menjalankan script `dev` di semua workspace sekaligus (API di port 8787 dan web di port 5173).
  - Proyek hanya memakai Bun sebagai package manager, tidak memakai npm/yarn/pnpm.
•⁠ ⁠Docker dan fungsinya dalam proyek.
  - **Docker** menjalankan layanan pendukung di container, jadi tidak perlu meng-install MySQL atau MinIO langsung di laptop. Lingkungannya sama untuk setiap developer.
  - **Docker Compose** (`docker-compose.yml`) menjalankan beberapa service sekaligus dan membaginya dengan profile:
    - Default: `mysql` untuk development dan `mysql-test` untuk test. Contoh: `docker compose up -d mysql-test`.
    - `dev`: `minio` dan `minio-init` untuk upload gambar saat development.
    - `deploy`: `api`, `web`, dan `migrate-seed` untuk menjalankan seluruh aplikasi di container. Perintahnya `docker compose --profile deploy up -d`.
  - **Dockerfile** (`apps/api/Dockerfile`, `apps/web/Dockerfile`): membuat image aplikasi berbasis `oven/bun:1` untuk deployment.
  - **Volume** (contoh `mysql_data`) menyimpan data database supaya tidak hilang saat container dimatikan.
  - **Network** `maranatha-net` membuat container bisa saling terhubung lewat nama service, misalnya `api` ke `mysql`.