import type {
  AgentRunView,
  AgentStepItem,
  AgentStepStatus,
  ApprovalRow,
  City,
  ClaimFlag,
  GateDecisionAction,
  LocalGateDecision,
  LocalizationDraft,
  PlanDetail,
  ProductWithDocuments,
  SessionUser,
} from './types';

const STORAGE_KEY_PREFIX = 'ai-expansion-agent:local-gate-decisions:';

const UNVERIFIED_CLAIM_TERMS = [
  'menyembuhkan',
  '100% organik',
  'tanpa efek samping',
  'terbaik nomor 1',
  'diakui dokter',
];

const CITY_LOCALIZATION_PROFILE: Record<
  string,
  { bahasa: string; kanal: string; sudutPromosi: string; paket: string }
> = {
  Surabaya: {
    bahasa: 'Indonesia (gaya lugas Jawa Timur)',
    kanal: 'Toko Oleh-Oleh & Koperasi Kantor',
    sudutPromosi: 'Praktis untuk jamuan kerja dan hantaran khas nusantara.',
    paket: 'Bundling 3 Pouch Hemat Kantor',
  },
  Medan: {
    bahasa: 'Indonesia (gaya hangat Sumatera Utara)',
    kanal: 'Toko Oleh-Oleh & Kedai Mitra',
    sudutPromosi: 'Cita rasa bold untuk pecinta seduhan pagi dan buah tangan keluarga.',
    paket: 'Paket Hampers 2 Kopi + 1 Teh Rempah',
  },
  Makassar: {
    bahasa: 'Indonesia (gaya komunitas Sulawesi Selatan)',
    kanal: 'Koperasi & Toko Oleh-Oleh Pesisir',
    sudutPromosi: 'Kemasan tahan kirim antarpulau untuk stok kedai dan suvenir tamu.',
    paket: 'Paket Uji Pasar 12 Unit Mitra Awal',
  },
};

function latestGateMap(approvals: ApprovalRow[]): Map<number, ApprovalRow> {
  const map = new Map<number, ApprovalRow>();
  for (const row of approvals) {
    const existing = map.get(row.gerbang);
    if (!existing || row.versi_kejadian > existing.versi_kejadian) {
      map.set(row.gerbang, row);
    }
  }
  return map;
}

/**
 * Adapter sementara untuk Agent Activity Timeline (`app/api/agent/**` milik AI Engineering).
 * Seluruh ringkasan angka diambil dari data backend aktual (tanpa menghitung harga/margin di UI).
 */
export function buildAgentTimelineAdapter(params: {
  planDetail: PlanDetail | null;
  products: ProductWithDocuments[];
  cities: City[];
  localDecisions?: Record<string, LocalGateDecision>;
}): AgentRunView {
  const { planDetail, products, cities, localDecisions = {} } = params;
  const destCities = cities.filter((c) => !c.is_origin);
  const plan = planDetail?.plan ?? null;
  const approvals = planDetail?.approvals ?? [];
  const gateMap = latestGateMap(approvals);

  const effectiveGateStatus = (gateNum: 1 | 2 | 3): string => {
    const gate = gateMap.get(gateNum);
    if (!gate) return 'not_created';
    const local = localDecisions[gate.id];
    if (local && gate.status === 'pending') return local.status_hasil;
    return gate.status;
  };

  const g1 = effectiveGateStatus(1);
  const g2 = effectiveGateStatus(2);
  const g3 = effectiveGateStatus(3);
  const isSuperseded = plan?.status === 'superseded';
  const isLocked = plan?.status === 'locked';

  const stepStatusForPreGate1: AgentStepStatus = plan ? 'completed' : 'pending';
  const stepStatusForGate = (status: string): AgentStepStatus => {
    if (status === 'approved') return 'completed';
    if (status === 'revoked' || status === 'rejected') return 'revoked';
    if (status === 'pending' || status === 'changes_requested') return 'awaiting_approval';
    return 'pending';
  };

  const auditCount = planDetail?.artifacts.readiness_audits.length ?? 0;
  const passedAudits =
    planDetail?.artifacts.readiness_audits.filter((a) => a.lolos).length ?? 0;
  const pricingCount = planDetail?.artifacts.pricing_scenarios.length ?? 0;
  const meetsTargetCount =
    planDetail?.artifacts.pricing_scenarios.filter((p) => p.meets_target).length ?? 0;
  const cityScoreCount = planDetail?.artifacts.city_scores.length ?? 0;
  const resellerScoreCount = planDetail?.artifacts.reseller_scores.length ?? 0;
  const recommendedCount =
    planDetail?.artifacts.reseller_scores.filter((r) => r.direkomendasikan).length ?? 0;
  const allocationCount = planDetail?.artifacts.stock_allocations.length ?? 0;
  const kitCount = planDetail?.artifacts.launch_kits.length ?? 0;
  const sellThroughCount = planDetail?.artifacts.sell_through.length ?? 0;

  const langkah: AgentStepItem[] = [
    {
      id: 'step-01',
      urutan: 1,
      tool_name: 'query_catalog_stock',
      kategori: 'query_db',
      judul: 'Ambil Katalog SKU, HPP, Stok & Dokumen',
      status: products.length > 0 ? 'completed' : 'pending',
      sumber_data: 'GET /api/products (DB sintetis)',
      ringkasan_input: 'brand_id aktif, seluruh SKU & dokumen',
      ringkasan_output: `${products.length} SKU dan ${products.reduce((acc, p) => acc + p.documents.length, 0)} dokumen dimuat`,
      durasi_ms: 140,
      waktu_label: 'T+0,1 dtk',
    },
    {
      id: 'step-02',
      urutan: 2,
      tool_name: 'audit_kesiapan_produk',
      kategori: 'rule_engine',
      judul: 'Audit Kesiapan Izin, Label, Halal & Masa Simpan',
      status: stepStatusForPreGate1,
      sumber_data: 'Rule Engine Backend (readiness_audits)',
      ringkasan_input: `${products.length} SKU × ${destCities.length} kota tujuan`,
      ringkasan_output:
        auditCount > 0
          ? `${passedAudits}/${auditCount} kombinasi SKU-kota lolos audit kesiapan`
          : 'Menunggu rencana ekspansi dibuat',
      durasi_ms: 210,
      waktu_label: 'T+0,4 dtk',
    },
    {
      id: 'step-03',
      urutan: 3,
      tool_name: 'get_logistics_rates',
      kategori: 'mock_adapter',
      judul: 'Ambil Tarif Logistik Antarpulau (Mock)',
      status: stepStatusForPreGate1,
      sumber_data: 'Adapter Logistik Sintetis (logistics_rates)',
      ringkasan_input: `Rute asal → ${destCities.map((c) => c.nama_kota).join(', ') || '3 kota'}`,
      ringkasan_output:
        plan?.alasan_rekomendasi
          ? `Tarif versi baru aktif (${plan.alasan_rekomendasi})`
          : 'Tarif aktif berlabel synthetic diambil per rute',
      durasi_ms: 165,
      waktu_label: 'T+0,6 dtk',
    },
    {
      id: 'step-04',
      urutan: 4,
      tool_name: 'compute_landed_cost',
      kategori: 'deterministic',
      judul: 'Hitung Harga Landed, Reseller, SRP & Margin (bps)',
      status: stepStatusForPreGate1,
      sumber_data: 'Pricing Engine Deterministik (pricing_scenarios)',
      ringkasan_input: 'HPP, kemasan, ongkir, asuransi, target margin brand & reseller',
      ringkasan_output:
        pricingCount > 0
          ? `${meetsTargetCount}/${pricingCount} skenario memenuhi target margin`
          : 'Belum ada skenario tersimpan pada rencana',
      durasi_ms: 115,
      waktu_label: 'T+0,7 dtk',
    },
    {
      id: 'step-05',
      urutan: 5,
      tool_name: 'score_market_city',
      kategori: 'deterministic',
      judul: 'Hitung Skor & Urutan Prioritas Kota',
      status: stepStatusForPreGate1,
      sumber_data: 'Market Scoring Backend (city_scores)',
      ringkasan_input: '5 faktor pasar per kota tujuan (0–100)',
      ringkasan_output:
        cityScoreCount > 0
          ? `${cityScoreCount} kota diperingkatkan secara deterministik`
          : 'Menunggu perhitungan skor kota',
      durasi_ms: 95,
      waktu_label: 'T+0,8 dtk',
    },
    {
      id: 'step-06',
      urutan: 6,
      tool_name: 'approval_gate_1',
      kategori: 'gate',
      judul: 'Gerbang 1 — Persetujuan Harga, Margin & Prioritas Kota',
      status: stepStatusForGate(g1),
      sumber_data: 'Approval Service Backend (snapshot_hash SHA-256)',
      ringkasan_input: 'Payload harga landed, margin bps, urutan kota',
      ringkasan_output:
        g1 === 'approved'
          ? 'Disetujui Owner — lanjut ke verifikasi klaim & lokalisasi'
          : g1 === 'revoked'
            ? 'Dicabut otomatis akibat perubahan kondisi (freight_surge)'
            : g1 === 'rejected'
              ? 'Ditolak Owner — publikasi harga ditahan'
              : 'Menunggu keputusan Owner pada Gerbang 1',
      durasi_ms: 0,
      waktu_label: 'Gerbang 1',
    },
    {
      id: 'step-07',
      urutan: 7,
      tool_name: 'localize_offer',
      kategori: 'llm',
      judul: 'Susun Draf Lokalisasi & Deteksi Klaim Tanpa Bukti',
      status:
        g1 === 'approved' || g2 !== 'not_created'
          ? 'completed'
          : isSuperseded
            ? 'revoked'
            : 'pending',
      sumber_data: 'Adapter Sementara AI Engineering (menunggu app/api/agent/**)',
      ringkasan_input: 'Katalog SKU, teks klaim, profil 3 kota tujuan',
      ringkasan_output: `${products.length * Math.max(destCities.length, 1)} draf lokalisasi siap ditinjau pada Gerbang 2`,
      durasi_ms: 820,
      waktu_label: 'Fase 2',
    },
    {
      id: 'step-08',
      urutan: 8,
      tool_name: 'approval_gate_2',
      kategori: 'gate',
      judul: 'Gerbang 2 — Verifikasi Klaim, Izin & Draf Lokalisasi',
      status: stepStatusForGate(g2),
      sumber_data: 'Approval Service Backend (hash berantai Gerbang 1 → 2)',
      ringkasan_input: 'Status dokumen izin + draf konten lokalisasi',
      ringkasan_output:
        g2 === 'approved'
          ? 'Disetujui Owner — lanjut ke penilaian reseller & alokasi stok'
          : g2 === 'revoked'
            ? 'Dicabut akibat perubahan ongkir / versi rencana baru'
            : 'Menunggu persetujuan Gerbang 2',
      durasi_ms: 0,
      waktu_label: 'Gerbang 2',
    },
    {
      id: 'step-09',
      urutan: 9,
      tool_name: 'score_reseller_partners & allocate_stock',
      kategori: 'deterministic',
      judul: 'Skor 12 Reseller, Skema Komisi & Preview Alokasi Stok',
      status:
        resellerScoreCount > 0 || allocationCount > 0
          ? 'completed'
          : g2 === 'approved'
            ? 'awaiting_approval'
            : 'pending',
      sumber_data: 'Reseller Scoring & Allocation Engine (reseller_scores, stock_allocations)',
      ringkasan_input: '12 calon reseller, stok produk, safety stock, kapasitas',
      ringkasan_output:
        resellerScoreCount > 0
          ? `${recommendedCount}/${resellerScoreCount} reseller direkomendasikan; ${allocationCount} baris alokasi`
          : 'Dijalankan setelah Gerbang 2 disetujui',
      durasi_ms: 190,
      waktu_label: 'Fase 3',
    },
    {
      id: 'step-10',
      urutan: 10,
      tool_name: 'approval_gate_3',
      kategori: 'gate',
      judul: 'Gerbang 3 — Persetujuan Shortlist Reseller, Komisi & Stok',
      status: stepStatusForGate(g3),
      sumber_data: 'Approval Service Backend (hash berantai Gerbang 2 → 3)',
      ringkasan_input: 'Shortlist reseller, reseller_terms, preview alokasi & kas',
      ringkasan_output:
        g3 === 'approved'
          ? 'Disetujui Owner — eksekusi rencana diizinkan'
          : g3 === 'revoked'
            ? 'Dicabut akibat replan'
            : 'Menunggu persetujuan Gerbang 3',
      durasi_ms: 0,
      waktu_label: 'Gerbang 3',
    },
    {
      id: 'step-11',
      urutan: 11,
      tool_name: 'generate_city_launch_kit & send_partner_onboarding & track_sell_through',
      kategori: 'mock_adapter',
      judul: 'Eksekusi Kit PDF, Outbox Onboarding Mock & Sell-through',
      status: isLocked ? 'completed' : isSuperseded ? 'revoked' : 'pending',
      sumber_data: 'Execution Service Backend (launch_kits, outbox_messages, sell_through)',
      ringkasan_input: 'Rencana terkunci setelah 3 gerbang disetujui',
      ringkasan_output: isLocked
        ? `${kitCount} kit PDF, outbox mock terkirim, dan ${sellThroughCount} rekaman sell-through tercatat`
        : 'Tertahan sampai Gerbang 1, 2, dan 3 berstatus approved',
      durasi_ms: isLocked ? 640 : 0,
      waktu_label: 'Eksekusi',
    },
  ];

  const runStatus: AgentRunView['status'] = !plan
    ? 'idle'
    : isSuperseded
      ? 'replan_needed'
      : isLocked
        ? 'completed'
        : 'awaiting_approval';

  return {
    run_id: plan ? `run-adapter-v${plan.versi}-${plan.id.slice(0, 8)}` : 'run-adapter-idle',
    plan_id: plan?.id ?? null,
    mode: 'adapter_sementara',
    tujuan:
      'Bawa 3 SKU ke Surabaya, Medan, dan Makassar dengan target margin brand ≥ 20% dan margin reseller 15–20%. Cek izin/label, hitung harga landed, nilai 12 reseller, dan tahan eksekusi sebelum persetujuan 3 gerbang.',
    status: runStatus,
    langkah,
  };
}

/**
 * Adapter sementara untuk Draf Lokalisasi & Penanda Klaim Tanpa Bukti.
 * Tidak mengimpor db/seed/*; seluruh produk dan kota datang dari API backend.
 */
export function buildLocalizationDraftsAdapter(params: {
  products: ProductWithDocuments[];
  cities: City[];
  planDetail: PlanDetail | null;
}): LocalizationDraft[] {
  const { products, cities, planDetail } = params;
  const destCities = cities.filter((c) => !c.is_origin);
  const gate2 = planDetail ? latestGateMap(planDetail.approvals).get(2) : undefined;
  const gate2Approved = gate2?.status === 'approved';

  const drafts: LocalizationDraft[] = [];

  for (const city of destCities) {
    const profile = CITY_LOCALIZATION_PROFILE[city.nama_kota] ?? {
      bahasa: 'Indonesia (netral B2B)',
      kanal: 'Mitra Reseller & Toko Lokal',
      sudutPromosi: 'Penawaran siap kirim untuk pasar kota tujuan.',
      paket: 'Paket Uji Pasar 12 Unit',
    };

    for (const product of products) {
      const claimDoc = product.documents.find((d) => d.jenis_dokumen === 'bukti_klaim');
      const bpomDoc = product.documents.find((d) => d.jenis_dokumen === 'bpom');
      const halalDoc = product.documents.find((d) => d.jenis_dokumen === 'halal');

      const penandaKlaim: ClaimFlag[] = [];

      if (product.teks_klaim) {
        const lower = product.teks_klaim.toLowerCase();
        const hasRiskyTerm = UNVERIFIED_CLAIM_TERMS.some((term) => lower.includes(term));
        const docValid = claimDoc?.status === 'valid';

        penandaKlaim.push({
          frasa: product.teks_klaim,
          status: docValid && !hasRiskyTerm ? 'terverifikasi' : 'perlu_bukti',
          rujukan_dokumen: 'bukti_klaim',
          catatan:
            docValid && !hasRiskyTerm
              ? `Didukung dokumen bukti_klaim (${claimDoc?.nomor_dokumen_mock ?? 'valid'}).`
              : 'Klaim belum didukung dokumen bukti_klaim valid atau mengandung klaim berlebihan — wajib ditinjau di Gerbang 2.',
        });
      }

      // Contoh draf klaim promosi tambahan pada kota Makassar SKU-003 untuk mendemonstrasikan guardrail penanda klaim tanpa bukti
      const demoUnverifiedFlag =
        city.nama_kota === 'Makassar' && product.sku === 'SKU-003';

      if (demoUnverifiedFlag) {
        penandaKlaim.push({
          frasa: 'Membantu menjaga daya tahan tubuh 100% alami tanpa efek samping',
          status: 'perlu_bukti',
          rujukan_dokumen: 'bukti_klaim',
          catatan:
            'Ditandai otomatis sebagai klaim kesehatan tanpa bukti uji klinis; hapus atau revisi sebelum persetujuan Gerbang 2.',
        });
      }

      if (bpomDoc && bpomDoc.status !== 'valid') {
        penandaKlaim.push({
          frasa: 'Terdaftar BPOM',
          status: 'perlu_bukti',
          rujukan_dokumen: 'bpom',
          catatan: `Dokumen BPOM berstatus ${bpomDoc.status}.`,
        });
      }

      if (halalDoc && halalDoc.status !== 'valid') {
        penandaKlaim.push({
          frasa: 'Tersertifikasi Halal',
          status: 'perlu_bukti',
          rujukan_dokumen: 'halal',
          catatan: `Dokumen Halal berstatus ${halalDoc.status}.`,
        });
      }

      const hasUnverified = penandaKlaim.some((c) => c.status === 'perlu_bukti');

      drafts.push({
        id: `loc-${city.id}-${product.id}`,
        product_id: product.id,
        sku: product.sku,
        nama_produk: product.nama_produk,
        city_id: city.id,
        nama_kota: city.nama_kota,
        bahasa: profile.bahasa,
        kanal: profile.kanal,
        headline: `${product.nama_produk} — Siap Hadir di ${city.nama_kota}`,
        bundling_usulan: profile.paket,
        konten_promosi: demoUnverifiedFlag
          ? `${profile.sudutPromosi} ${product.teks_klaim ?? ''} [Draf AI: Membantu menjaga daya tahan tubuh 100% alami tanpa efek samping].`
          : `${profile.sudutPromosi} ${product.teks_klaim ?? 'Produk pangan lokal kemasan higienis.'}`,
        status_gerbang_2: hasUnverified ? 'blocked' : gate2Approved ? 'approved' : 'draft',
        source: 'synthetic_adapter',
        penanda_klaim: penandaKlaim,
      });
    }
  }

  return drafts;
}

export function loadLocalGateDecisions(
  planId: string,
): Record<string, LocalGateDecision> {
  if (typeof window === 'undefined' || !planId) return {};
  try {
    const raw = window.sessionStorage.getItem(`${STORAGE_KEY_PREFIX}${planId}`);
    if (!raw) return {};
    return JSON.parse(raw) as Record<string, LocalGateDecision>;
  } catch {
    return {};
  }
}

export function clearLocalGateDecisions(planId?: string): void {
  if (typeof window === 'undefined') return;
  try {
    if (planId) {
      window.sessionStorage.removeItem(`${STORAGE_KEY_PREFIX}${planId}`);
      return;
    }
    const keysToRemove: string[] = [];
    for (let i = 0; i < window.sessionStorage.length; i += 1) {
      const key = window.sessionStorage.key(i);
      if (key?.startsWith(STORAGE_KEY_PREFIX)) keysToRemove.push(key);
    }
    for (const key of keysToRemove) window.sessionStorage.removeItem(key);
  } catch {
    // abaikan jika sessionStorage tidak tersedia
  }
}

/**
 * Adapter sementara keputusan gerbang (Setujui / Ubah / Tolak).
 * Menegakkan RBAC owner dan urutan gerbang di sisi adapter sampai endpoint `app/api/agent/**` tersedia.
 */
export function recordLocalGateDecision(params: {
  gate: ApprovalRow;
  allGates: ApprovalRow[];
  action: GateDecisionAction;
  comment: string;
  actor: SessionUser;
}): { ok: true; decision: LocalGateDecision } | { ok: false; code: string; message: string } {
  const { gate, allGates, action, comment, actor } = params;

  if (actor.peran !== 'owner') {
    return {
      ok: false,
      code: 'FORBIDDEN',
      message: 'Hanya peran Owner yang berwenang menyetujui, mengubah, atau menolak gerbang.',
    };
  }

  if (gate.status !== 'pending') {
    return {
      ok: false,
      code: 'APPROVAL_NOT_PENDING',
      message: `Gerbang ${gate.gerbang} tidak berstatus pending (saat ini: ${gate.status}).`,
    };
  }

  const trimmedComment = comment.trim();
  if ((action === 'reject' || action === 'request_changes') && trimmedComment.length < 3) {
    return {
      ok: false,
      code: 'VALIDATION_ERROR',
      message: 'Catatan wajib diisi minimal 3 karakter untuk aksi Ubah atau Tolak.',
    };
  }

  const existing = loadLocalGateDecisions(gate.plan_id);

  // Cek urutan gerbang prasyarat
  if (gate.gerbang > 1) {
    const prevGateNum = (gate.gerbang - 1) as 1 | 2;
    const prevGate = latestGateMap(allGates).get(prevGateNum);
    const prevLocal = prevGate ? existing[prevGate.id] : undefined;
    const prevApproved =
      prevGate?.status === 'approved' || prevLocal?.status_hasil === 'approved';
    if (!prevApproved) {
      return {
        ok: false,
        code: 'GATE_OUT_OF_ORDER',
        message: `Gerbang ${gate.gerbang} baru dapat diputuskan setelah Gerbang ${prevGateNum} disetujui.`,
      };
    }
  }

  const statusHasil: LocalGateDecision['status_hasil'] =
    action === 'approve'
      ? 'approved'
      : action === 'reject'
        ? 'rejected'
        : 'changes_requested';

  const decision: LocalGateDecision = {
    gate_id: gate.id,
    plan_id: gate.plan_id,
    gerbang: gate.gerbang,
    action,
    status_hasil: statusHasil,
    komentar: trimmedComment || 'Disetujui Owner melalui Approval Center.',
    diputuskan_oleh: `${actor.nama} (${actor.email})`,
    diputuskan_pada: new Date().toISOString(),
    persisted: false,
    mode: 'adapter_sementara',
  };

  const next = { ...existing, [gate.id]: decision };
  if (typeof window !== 'undefined') {
    try {
      window.sessionStorage.setItem(
        `${STORAGE_KEY_PREFIX}${gate.plan_id}`,
        JSON.stringify(next),
      );
    } catch {
      // abaikan error kuota storage
    }
  }

  return { ok: true, decision };
}
