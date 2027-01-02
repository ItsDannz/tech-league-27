import type {
  ApiErrorCode,
  ApiErrorPayload,
  ApprovalRow,
  AuditLog,
  Brand,
  City,
  DemoResetResult,
  FreightSurgeInput,
  FreightSurgeResult,
  OutboxMessage,
  PlanDetail,
  PlanRow,
  PricingResult,
  PricingSimulateInput,
  ProductWithDocuments,
  Reseller,
  SellThroughSummary,
  SessionUser,
} from './types';

export class ApiClientError extends Error {
  readonly status: number;
  readonly code: ApiErrorCode | string;
  readonly details?: unknown;

  constructor(status: number, payload: ApiErrorPayload) {
    super(payload.message);
    this.name = 'ApiClientError';
    this.status = status;
    this.code = payload.code;
    this.details = payload.details;
  }
}

const CONTRACT_ERROR_HINTS: Record<string, string> = {
  VALIDATION_ERROR: 'Periksa kembali angka dan kolom input yang diisi.',
  UNAUTHENTICATED: 'Sesi login telah berakhir. Silakan masuk kembali.',
  FORBIDDEN: 'Peran aktif Anda tidak memiliki kewenangan untuk aksi ini.',
  NOT_FOUND: 'Data yang diminta tidak ditemukan pada server.',
  GATE_OUT_OF_ORDER:
    'Urutan gerbang harus berurutan (Gerbang 1 → Gerbang 2 → Gerbang 3) pada rencana yang sama.',
  APPROVAL_NOT_PENDING:
    'Gerbang ini tidak lagi berstatus menunggu keputusan (sudah diputuskan atau dicabut).',
  SNAPSHOT_MISMATCH:
    'Snapshot rencana telah berubah sejak gerbang dibuat. Muat ulang data rencana terbaru.',
  GATE_NOT_APPROVED: 'Gerbang persetujuan prasyarat belum disetujui Owner.',
  PLAN_NOT_EXECUTABLE:
    'Rencana ini berstatus superseded atau tidak lagi layak dieksekusi.',
  INSUFFICIENT_STOCK:
    'Stok tersedia tidak mencukupi alokasi; tidak ada perubahan parsial yang disimpan.',
  SCENARIO_NOT_APPLICABLE:
    'Skenario kenaikan ongkir tidak berlaku untuk rencana atau kota yang dipilih.',
  INTERNAL_ERROR: 'Terjadi gangguan pada server. Coba muat ulang beberapa saat lagi.',
};

export function getContractErrorHint(code: string): string {
  return CONTRACT_ERROR_HINTS[code] ?? 'Terjadi kesalahan saat berkomunikasi dengan server.';
}

export function normalizeApiError(error: unknown): {
  code: string;
  message: string;
  hint: string;
  status: number;
} {
  if (error instanceof ApiClientError) {
    return {
      code: error.code,
      message: error.message,
      hint: getContractErrorHint(error.code),
      status: error.status,
    };
  }
  if (error instanceof Error) {
    return {
      code: 'INTERNAL_ERROR',
      message: error.message || 'Gagal terhubung ke server.',
      hint: getContractErrorHint('INTERNAL_ERROR'),
      status: 500,
    };
  }
  return {
    code: 'INTERNAL_ERROR',
    message: 'Kesalahan tidak terduga.',
    hint: getContractErrorHint('INTERNAL_ERROR'),
    status: 500,
  };
}

async function apiFetch<T>(path: string, init?: RequestInit): Promise<T> {
  const response = await fetch(path, {
    ...init,
    credentials: 'include',
    cache: 'no-store',
    headers: {
      Accept: 'application/json',
      ...(init?.body ? { 'Content-Type': 'application/json' } : {}),
      ...(init?.headers ?? {}),
    },
  });

  const contentType = response.headers.get('content-type') ?? '';
  let parsed: { data?: T; error?: ApiErrorPayload } | null = null;

  if (contentType.includes('application/json')) {
    try {
      parsed = (await response.json()) as { data?: T; error?: ApiErrorPayload };
    } catch {
      parsed = null;
    }
  }

  if (!response.ok) {
    const payload: ApiErrorPayload = parsed?.error ?? {
      code: response.status === 401 ? 'UNAUTHENTICATED' : response.status === 403 ? 'FORBIDDEN' : 'INTERNAL_ERROR',
      message: `Permintaan gagal dengan status HTTP ${response.status}.`,
    };
    throw new ApiClientError(response.status, payload);
  }

  if (!parsed || !('data' in parsed)) {
    throw new ApiClientError(500, {
      code: 'INTERNAL_ERROR',
      message: 'Format respons API tidak sesuai kontrak { data }.',
    });
  }

  return parsed.data as T;
}

export const authApi = {
  login: (email: string, password: string) =>
    apiFetch<{ user: SessionUser }>('/api/auth/login', {
      method: 'POST',
      body: JSON.stringify({ email, password }),
    }),
  logout: () =>
    apiFetch<{ ok: boolean }>('/api/auth/logout', {
      method: 'POST',
    }),
  me: () => apiFetch<SessionUser>('/api/auth/me'),
};

export const catalogApi = {
  getBrand: () => apiFetch<Brand>('/api/brand'),
  getCities: () => apiFetch<City[]>('/api/cities'),
  getProducts: () => apiFetch<ProductWithDocuments[]>('/api/products'),
  getResellers: () => apiFetch<Reseller[]>('/api/resellers'),
};

export const pricingApi = {
  simulate: (input: PricingSimulateInput) =>
    apiFetch<PricingResult>('/api/pricing/simulate', {
      method: 'POST',
      body: JSON.stringify(input),
    }),
};

export const plansApi = {
  list: () => apiFetch<PlanRow[]>('/api/plans'),
  getDetail: (planId: string) => apiFetch<PlanDetail>(`/api/plans/${planId}`),
  getApprovals: (planId: string) =>
    apiFetch<ApprovalRow[]>(`/api/plans/${planId}/approvals`),
};

export const monitoringApi = {
  getSellThrough: (planId: string) =>
    apiFetch<SellThroughSummary>(
      `/api/sell-through?plan_id=${encodeURIComponent(planId)}`,
    ),
  getOutbox: (planId?: string) =>
    apiFetch<OutboxMessage[]>(
      planId ? `/api/outbox?plan_id=${encodeURIComponent(planId)}` : '/api/outbox',
    ),
  getAuditLogs: (planId?: string) =>
    apiFetch<AuditLog[]>(
      planId
        ? `/api/audit-logs?plan_id=${encodeURIComponent(planId)}`
        : '/api/audit-logs',
    ),
};

export const kitsApi = {
  async download(kitId: string, fallbackFileName = `launch-kit-${kitId}.pdf`): Promise<void> {
    const response = await fetch(`/api/kits/${encodeURIComponent(kitId)}/download`, {
      credentials: 'include',
      cache: 'no-store',
    });

    if (!response.ok) {
      let payload: ApiErrorPayload = {
        code: response.status === 404 ? 'NOT_FOUND' : 'INTERNAL_ERROR',
        message: 'Gagal mengunduh file Kit Peluncuran PDF.',
      };
      try {
        const json = (await response.json()) as { error?: ApiErrorPayload };
        if (json.error) payload = json.error;
      } catch {
        // biarkan fallback payload
      }
      throw new ApiClientError(response.status, payload);
    }

    const blob = await response.blob();
    const disposition = response.headers.get('content-disposition') ?? '';
    const match = disposition.match(/filename="?([^"]+)"?/i);
    const filename = match?.[1] ?? fallbackFileName;
    const url = URL.createObjectURL(blob);
    const anchor = document.createElement('a');
    anchor.href = url;
    anchor.download = filename;
    document.body.appendChild(anchor);
    anchor.click();
    anchor.remove();
    URL.revokeObjectURL(url);
  },
};

export const scenariosApi = {
  applyFreightSurge: (input: FreightSurgeInput = {}) =>
    apiFetch<FreightSurgeResult>('/api/scenarios/freight-surge', {
      method: 'POST',
      body: JSON.stringify(input),
    }),
};

export const demoApi = {
  reset: () =>
    apiFetch<DemoResetResult>('/api/demo/reset', {
      method: 'POST',
    }),
};
