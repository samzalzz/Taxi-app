import { NextRequest, NextResponse } from 'next/server';
import { getSession } from '@/lib/auth/session';
import { prisma } from '@/persistence/client';
import { generateVoucherPDF } from '@/lib/cpam/generateVoucher';

/**
 * GET /api/bookings/[id]/cpam-voucher/download
 * Download CPAM voucher as HTML/PDF
 */
export async function GET(__request: NextRequest, props: { params: Promise<{ id: string }> }) {
  const params = await props.params;
  try {
    const session = await getSession();
    if (!session || !session.userId) {
      return NextResponse.json(
        { error: 'Unauthorized' },
        { status: 401 }
      );
    }

    const booking = await prisma.booking.findUnique({
      where: { id: params.id },
      include: { cpamVoucher: true, driver: { select: { userId: true } } },
    });

    if (!booking?.cpamVoucher) {
      return NextResponse.json(
        { error: 'Voucher not found' },
        { status: 404 }
      );
    }

    // Check authorization
    // booking.driverId est l'id du modèle Driver, pas celui de l'utilisateur :
    // on compare donc avec driver.userId. Les admins ont aussi accès.
    const isClient = booking.clientId === session.userId;
    const isDriver = booking.driver?.userId === session.userId;
    const isAdmin = session.role === 'ADMIN';
    if (!isClient && !isDriver && !isAdmin) {
      return NextResponse.json(
        { error: 'Forbidden' },
        { status: 403 }
      );
    }

    // Generate HTML content
    const htmlContent = generateVoucherPDF(booking.cpamVoucher);

    // Return as HTML for browser display
    return new NextResponse(htmlContent, {
      headers: {
        'Content-Type': 'text/html; charset=utf-8',
        'Content-Disposition': `inline; filename="bon-transport-${booking.cpamVoucher.voucherNumber}.html"`,
        // Le bon contient des données de santé : jamais de cache partagé, aucun script.
        'Cache-Control': 'private, no-store',
        'Content-Security-Policy': "default-src 'none'; style-src 'unsafe-inline'",
        'X-Content-Type-Options': 'nosniff',
      },
    });
  } catch (error) {
    console.error('[Voucher Download]', error);
    return NextResponse.json(
      { error: 'Failed to generate voucher' },
      { status: 500 }
    );
  }
}
