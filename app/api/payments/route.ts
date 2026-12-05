import { NextResponse } from 'next/server';

export const dynamic = 'force-dynamic';

const disabled = () =>
  NextResponse.json({ error: 'Payments are not available yet.' }, { status: 503 });

export const POST = disabled;
export const GET = disabled;
