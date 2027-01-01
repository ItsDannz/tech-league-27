# Kontrak Data & API — Lintasara Nasional

> Dokumen ini akan dilengkapi bertahap. Rujukan utama: `docs/backend-plan.md` dan `docs/diagrams/cdm.drawio`.
> Data 100% sintetis; uang rupiah integer; persen basis points (bps).

## 1. `reseller_terms` (disetujui pada Gerbang 3)

Skema komisi/konsinyasi per reseller untuk satu versi rencana.

| Field | Tipe | Keterangan |
|---|---|---|
| `id` | UUID | Identifier |
| `plan_id` | UUID | FK `launch_plans(id)` |
| `reseller_id` | UUID | FK `resellers(id)` |
| `skema` | enum | `komisi` atau `konsinyasi` |
| `komisi_bps` | integer? | Wajib bila `skema = komisi` (0–10000); `null` untuk konsinyasi |
| `catatan` | text? | Catatan tambahan |
| `status` | enum | `draft`, `approved`, `superseded` |

Aturan:
- Unik per `(plan_id, reseller_id)`.
- Dibuat oleh `prepareResellerAllocation(planId)` bersama `reseller_scores` dan `stock_allocations` preview.
- Masuk snapshot Gerbang 3; status menjadi `approved` setelah Gerbang 3 disetujui, dan `superseded` bila rencana digantikan/dicabut.
- Hanya untuk reseller yang direkomendasikan pada plan tersebut; validasi dilakukan service backend.

### Bentuk JSON di `GET /api/plans/:id`

```json
{
  "data": {
    "artifacts": {
      "reseller_terms": [
        {
          "id": "uuid",
          "reseller_id": "uuid",
          "skema": "komisi",
          "komisi_bps": 1250,
          "catatan": "Sintetis",
          "status": "approved"
        }
      ]
    }
  }
}
```

### Payload `createGate(planId, 3, payload)`

```json
{
  "reseller_terms": [
    { "reseller_id": "uuid", "skema": "komisi", "komisi_bps": 1250, "catatan": "Sintetis" }
  ],
  "reseller_scores": [],
  "stock_allocations": []
}
```

`reseller_scores` dan `stock_allocations` mengikuti artefak yang disimpan `prepareResellerAllocation`; `reseller_terms` di payload harus sama dengan data tersimpan (hash snapshot mencakup ketiganya).
