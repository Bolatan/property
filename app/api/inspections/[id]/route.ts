import { NextRequest, NextResponse } from 'next/server';
import { Inspections } from '@/lib/models';
import { getAuthenticatedUser } from '@/lib/next-auth';

export const dynamic = 'force-dynamic';

async function notifyRequester(email: string, title: string, status: string, time?: string) {
  const apiKey = process.env.RESEND_API_KEY;
  const from = process.env.EMAIL_FROM;
  if (!apiKey || !from) return;
  try {
    await fetch('https://api.resend.com/emails', {
      method: 'POST', headers: { Authorization: `Bearer ${apiKey}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({ from, to: [email], subject: `Inspection ${status}: ${title}`, text: `Your inspection request for ${title} was ${status}${time ? ` for ${new Date(time).toLocaleString()}` : ''}.` }),
    });
  } catch (error) { console.error('Inspection update notification failed', error); }
}

export async function PATCH(request: NextRequest, { params }: { params: { id: string } }) {
  const auth = await getAuthenticatedUser(request);
  if (!auth) return NextResponse.json({ error: 'Please sign in to manage inspection requests.' }, { status: 401 });
  if (!['owner', 'agent', 'developer', 'admin'].includes(auth.user.role)) return NextResponse.json({ error: 'Only the responsible agent, owner, or administrator can update requests.' }, { status: 403 });
  try {
    const { status, confirmedAt } = await request.json();
    if (!['approved', 'rejected', 'rescheduled'].includes(status)) return NextResponse.json({ error: 'Choose approved, rejected, or rescheduled.' }, { status: 400 });
    const inspectionCollection = await Inspections();
    const inspection = await inspectionCollection.findOne({ id: params.id });
    if (!inspection) return NextResponse.json({ error: 'Inspection request not found.' }, { status: 404 });
    if (auth.user.role !== 'admin' && inspection.ownerId !== auth.user.id) return NextResponse.json({ error: 'You are not authorized to manage this request.' }, { status: 403 });
    let newTime: string | undefined;
    if (status === 'approved' || status === 'rescheduled') {
      const candidate = typeof confirmedAt === 'string' ? new Date(confirmedAt) : status === 'approved' ? new Date(inspection.preferredAt) : null;
      if (!candidate || Number.isNaN(candidate.getTime()) || candidate.getTime() <= Date.now()) return NextResponse.json({ error: 'Choose a future inspection date and time.' }, { status: 400 });
      newTime = candidate.toISOString();
    }
    const updateFields: { status: typeof status; updatedAt: string; confirmedAt?: string } = { status, updatedAt: new Date().toISOString() };
    if (newTime) updateFields.confirmedAt = newTime;
    await inspectionCollection.updateOne({ id: params.id }, { $set: updateFields });
    await notifyRequester(inspection.requesterEmail, inspection.propertyTitle, status, newTime);
    return NextResponse.json({ ok: true, status, confirmedAt: newTime || null });
  } catch (error) {
    console.error('Inspection request update failed', error);
    return NextResponse.json({ error: 'Unable to update inspection request.' }, { status: 500 });
  }
}
