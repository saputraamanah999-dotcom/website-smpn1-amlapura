-- ============================================================================
-- MIGRASI v8 — Warna dasar hero (pilihan admin) — SMP Negeri 1 Amlapura
-- ============================================================================
-- Jalankan di Supabase Dashboard → SQL Editor → paste seluruh isi file → Run.
-- IDEMPOTENT: aman dijalankan berulang.
--
-- Latar hero kini bisa dipilih admin: FOTO atau WARNA (dua warna gradien).
-- Nilai default mengikuti tampilan navy klasik yang sudah dipakai situs,
-- sehingga tidak ada perubahan visual sampai admin mengubahnya.
-- ============================================================================

insert into site_settings (key, value, label, group_name, description)
select * from (values
  ('hero_warna_1','#0A2038','Warna dasar hero — utama','beranda','Warna pertama gradien latar hero. Terlihat di belakang foto/pola dan saat foto belum diunggah. Atur dari Admin → CMS Beranda → Latar Hero.'),
  ('hero_warna_2','#1A4A78','Warna dasar hero — kedua','beranda','Warna kedua gradien latar hero. Atur dari Admin → CMS Beranda → Latar Hero.')
) v(key,value,label,group_name,description)
where not exists (select 1 from site_settings s where s.key = v.key);

-- Rapikan label baris lama (sisa istilah candi diganti pola halus).
update site_settings
set label = 'Opasitas pola halus (0-100)', description = 'Pola geometris halus di latar hero (tanpa gambar bangunan). 0 = polos.'
where key = 'hero_ornamen_opacity' and label ilike '%candi%';

-- Selesai. Setelah migrasi ini: deploy ulang situs; pengaturan warna hero
-- tersedia di Admin → CMS Beranda → Latar Hero Beranda.
-- ============================================================================
