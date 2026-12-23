// Playwright E2E smoke tests. Run against a deployed instance:
//   BASE_URL=https://<deployment> npx playwright test tests/e2e.spec.ts
import { test, expect } from '@playwright/test';

const BASE = process.env.BASE_URL || 'http://localhost:4173';

test.describe('Website publik', () => {
  test('beranda menampilkan identitas sekolah dan section utama', async ({ page }) => {
    await page.goto(BASE);
    await expect(page).toHaveTitle(/SMP Negeri 1 Amlapura/);
    await expect(page.getByRole('heading', { level: 1 })).toContainText('SMP Negeri 1 Amlapura');
    await expect(page.getByText('Akses Cepat')).toBeVisible();
    await expect(page.getByText('Berita Terbaru')).toBeVisible();
  });

  test('pencarian global mengembalikan hasil', async ({ page }) => {
    await page.goto(`${BASE}/cari?q=perpustakaan`);
    await expect(page.getByText(/hasil ditemukan/i)).toBeVisible();
  });

  test('halaman CMS placeholder menampilkan label kejujuran konten', async ({ page }) => {
    await page.goto(`${BASE}/halaman/visi-misi`);
    await expect(page.getByText(/Konten menunggu konfirmasi sekolah/i).first()).toBeVisible();
  });

  test('pengaduan publik menghasilkan nomor tiket dan dapat dilacak', async ({ page }) => {
    await page.goto(`${BASE}/informasi/pengaduan`);
    await page.getByPlaceholder('Ringkasan singkat pengaduan').fill('Uji otomatis: lampu ruang kelas mati');
    await page.getByPlaceholder(/Jelaskan apa/).fill('Pengujian end-to-end: mohon periksa lampu di ruang kelas demo karena tidak menyala.');
    await page.getByText('Kirim sebagai anonim').click();
    await page.getByText(/menyetujui pernyataan privasi/i).click();
    await page.getByRole('button', { name: 'Kirim Pengaduan' }).click();
    const ticket = page.locator('p.font-mono').first();
    await expect(ticket).toContainText('ADU-');
    const code = (await ticket.textContent())?.trim() || '';
    await page.getByPlaceholder('ADU-XXXX-2026-XXXX').fill(code);
    await page.getByRole('button', { name: 'Lacak' }).click();
    await expect(page.getByText('Diterima').first()).toBeVisible();
  });

  test('katalog perpustakaan menampilkan buku', async ({ page }) => {
    await page.goto(`${BASE}/perpustakaan`);
    await expect(page.getByText('Laskar Pelangi').first()).toBeVisible();
  });
});

test.describe('Autentikasi & otorisasi', () => {
  test('anonim diarahkan ke login saat membuka /admin', async ({ page }) => {
    await page.goto(`${BASE}/admin`);
    await expect(page).toHaveURL(/\/login/);
  });

  test('super admin dapat membuka Admin Control Center', async ({ page }) => {
    await page.goto(`${BASE}/login`);
    await page.getByLabel('Email').fill('superadmin@demo.amlapura.sch.id');
    await page.locator('input[type="password"]').fill('Admin123!');
    await page.getByRole('button', { name: 'Masuk', exact: true }).click();
    await expect(page).toHaveURL(/\/admin/);
    await expect(page.getByText('Admin Control Center').first()).toBeVisible();
    await page.goto(`${BASE}/admin/cms/news`);
    await expect(page.getByRole('heading', { name: 'Berita' })).toBeVisible();
  });

  test('siswa tidak dapat mengakses Admin Control Center', async ({ page }) => {
    await page.goto(`${BASE}/login`);
    await page.getByLabel('Email').fill('siswa@demo.amlapura.sch.id');
    await page.locator('input[type="password"]').fill('Siswa123!');
    await page.getByRole('button', { name: 'Masuk', exact: true }).click();
    await expect(page).toHaveURL(/\/portal/);
    await page.goto(`${BASE}/admin`);
    await expect(page.getByText('Akses Admin Control Center ditolak')).toBeVisible();
  });

  test('guru dapat mengisi absensi kelas demo melalui portal', async ({ page }) => {
    await page.goto(`${BASE}/login`);
    await page.getByLabel('Email').fill('guru@demo.amlapura.sch.id');
    await page.locator('input[type="password"]').fill('Guru123!');
    await page.getByRole('button', { name: 'Masuk', exact: true }).click();
    await expect(page).toHaveURL(/\/portal/);
    await page.getByRole('tab', { name: 'Absensi' }).click();
    await expect(page.getByText('Isi Absensi Siswa')).toBeVisible();
    await page.getByRole('button', { name: 'Simpan Absensi' }).click();
    await expect(page.getByText(/Absensi tersimpan/)).toBeVisible();
  });
});
