export interface OnboardingMessageInput {
  planId: string;
  resellerId: string;
  namaReseller: string;
  kontakMock: string;
  cityId: string;
}

export interface OutboxMessageDraft {
  kanal: string;
  penerima_mock: string;
  subjek: string;
  isi_pesan: string;
  status: 'queued';
}

export function buildOnboardingMessage(input: OnboardingMessageInput): OutboxMessageDraft {
  return {
    kanal: 'email_mock',
    penerima_mock: input.kontakMock,
    subjek: `Onboarding Reseller — Rencana ${input.planId.slice(0, 8)}`,
    isi_pesan: `Halo ${input.namaReseller}, Anda terpilih sebagai mitra reseller untuk rencana peluncuran ${input.planId}. Kit peluncuran dan detail alokasi tersedia di dasbor. (Pesan mock/sintetis, bukan email nyata.)`,
    status: 'queued',
  };
}
