import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import crypto from 'crypto';
import { createUser } from '@/persistence/queries/userQueries';
import { prisma } from '@/persistence/client';
import { checkRateLimit, getClientIp } from '@/lib/auth/rateLimit';

const CreateAdminSchema = z.object({
  email: z.string().email('Email invalide'),
  name: z.string().min(2, 'Le nom doit contenir au moins 2 caractères'),
  password: z.string().min(8, 'Le mot de passe doit contenir au moins 8 caractères'),
  adminSecret: z.string().min(1, 'Admin secret required'),
});

/**
 * Create the first admin user in the system
 * Requires ADMIN_SECRET environment variable for security
 * This endpoint should only be used once to bootstrap the system
 */
export async function POST(request: NextRequest): Promise<NextResponse> {
  try {
    // Le secret ne doit pas pouvoir être deviné par essais successifs.
    const ip = getClientIp(request);
    if (!checkRateLimit(`create-first:${ip}`, { maxAttempts: 5, windowMs: 15 * 60 * 1000 })) {
      return NextResponse.json(
        { error: 'Trop de tentatives. Veuillez réessayer dans 15 minutes.' },
        { status: 429, headers: { 'Retry-After': '900' } }
      );
    }

    // Get admin secret from environment
    const ADMIN_SECRET = process.env.ADMIN_SECRET;
    if (!ADMIN_SECRET) {
      return NextResponse.json(
        { error: 'ADMIN_SECRET not configured. Contact your system administrator.' },
        { status: 500 }
      );
    }

    const body = await request.json();
    const { email, name, password, adminSecret } = CreateAdminSchema.parse(body);

    // Verify admin secret
    // Comparaison en temps constant (les empreintes ont toujours la même longueur).
    const digest = (value: string) => crypto.createHash('sha256').update(value).digest();
    if (!crypto.timingSafeEqual(digest(adminSecret), digest(ADMIN_SECRET))) {
      return NextResponse.json(
        { error: 'Invalid admin secret' },
        { status: 403 }
      );
    }

    // Cette route ne sert qu'à l'amorçage : dès qu'un admin existe, elle se ferme.
    // Les admins suivants se créent depuis /admin/utilisateurs.
    const existingAdmins = await prisma.user.count({ where: { role: 'ADMIN' } });
    if (existingAdmins > 0) {
      return NextResponse.json(
        { error: 'Un administrateur existe déjà. Utilisez la gestion des utilisateurs.' },
        { status: 409 }
      );
    }

    // Create user with ADMIN role
    const user = await createUser(email, name, password, undefined, 'ADMIN');

    if (!user) {
      return NextResponse.json(
        { error: 'Failed to create admin' },
        { status: 500 }
      );
    }

    return NextResponse.json(
      {
        success: true,
        message: 'Admin user created successfully',
        user: {
          id: user.id,
          email: user.email,
          name: user.name,
          role: user.role,
        },
      },
      { status: 201 }
    );
  } catch (error) {
    if (error instanceof z.ZodError) {
      const firstError = error.issues[0];
      return NextResponse.json(
        { error: firstError.message },
        { status: 400 }
      );
    }

    console.error('Create admin error:', error);
    return NextResponse.json(
      { error: 'Failed to create admin' },
      { status: 500 }
    );
  }
}
