import { createClient } from '@supabase/supabase-js';

const KITS_BUCKET = 'kits';

function getStorageAdmin() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!url || !serviceKey) {
    throw new Error('Konfigurasi Supabase Storage (URL/service role) belum lengkap.');
  }
  return createClient(url, serviceKey, {
    auth: { autoRefreshToken: false, persistSession: false },
  });
}

export async function ensureKitsBucket(): Promise<void> {
  const admin = getStorageAdmin();
  const existing = await admin.storage.getBucket(KITS_BUCKET);
  if (existing.data && !existing.error) return;
  const created = await admin.storage.createBucket(KITS_BUCKET, { public: false });
  if (created.error && !/already exists/i.test(created.error.message)) {
    throw new Error(`Gagal menyiapkan bucket kits: ${created.error.message}`);
  }
}

export async function uploadPdfToStorage(
  path: string,
  buffer: Buffer,
): Promise<{ path: string }> {
  await ensureKitsBucket();
  const admin = getStorageAdmin();
  const { error } = await admin.storage.from(KITS_BUCKET).upload(path, buffer, {
    contentType: 'application/pdf',
    upsert: true,
  });
  if (error) throw new Error(`Gagal mengunggah PDF ke storage: ${error.message}`);
  return { path };
}

export async function downloadPdfFromStorage(path: string): Promise<Buffer> {
  const admin = getStorageAdmin();
  const { data, error } = await admin.storage.from(KITS_BUCKET).download(path);
  if (error || !data) {
    throw new Error(`Gagal mengunduh PDF dari storage: ${error?.message ?? 'file kosong'}`);
  }
  return Buffer.from(await data.arrayBuffer());
}
