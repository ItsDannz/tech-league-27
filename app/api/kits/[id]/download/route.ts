import { NextResponse } from 'next/server';
import { requireUser } from '@/lib/auth/guard';
import { downloadPdfFromStorage } from '@/lib/adapters/storage';
import { getKitById } from '@/lib/kits/service';
import { handleRouteError } from '@/lib/http/response';
import { uuidSchema } from '@/lib/validation/schemas';

export const dynamic = 'force-dynamic';
export const runtime = 'nodejs';

export async function GET(
  _request: Request,
  context: { params: Promise<{ id: string }> },
): Promise<NextResponse> {
  try {
    await requireUser();
    const { id } = await context.params;
    const kitId = uuidSchema.parse(id);
    const kit = await getKitById(kitId);
    const pdf = await downloadPdfFromStorage(kit.lokasi_berkas);
    return new NextResponse(new Uint8Array(pdf), {
      status: 200,
      headers: {
        'Content-Type': 'application/pdf',
        'Content-Disposition': `attachment; filename="kit-${kit.plan_id}-${kit.city_id}.pdf"`,
        'Cache-Control': 'private, no-store',
      },
    });
  } catch (error) {
    return handleRouteError(error);
  }
}
