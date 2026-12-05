import { NextRequest, NextResponse } from 'next/server';
import { Properties, Users } from '@/lib/models';
import { getAuthenticatedUser } from '@/lib/next-auth';

export const dynamic = 'force-dynamic';
export async function GET(_request: NextRequest, { params }: { params: { id: string } }) {
  try {
    const user = await (await Users()).findOne({ id: params.id, role: 'agent', isActive: { $ne: false } });
    if (!user) return NextResponse.json({ error: 'Agent profile not found.' }, { status: 404 });
    const listings = await (await Properties()).find({ agentId: user.id }).toArray();
    const profile = { id: user.id, name: user.name, role: user.role, organization: user.organization, verified: user.verified === true, agentProfile: user.agentProfile, ...(user.agentProfile?.publicContact ? { email: user.email, phone: user.phone } : {}) };
    return NextResponse.json({ profile, properties: listings.filter((p) => p.status !== 'sold' && (!p.listingStatus || p.listingStatus === 'available')).map((p) => ({ ...p, _id: String(p._id) })) });
  } catch (error) { console.error('Agent profile read failed', error); return NextResponse.json({ error: 'Unable to load agent profile.' }, { status: 500 }); }
}
export async function PATCH(request: NextRequest, { params }: { params: { id: string } }) {
  const auth = await getAuthenticatedUser(request);
  if (!auth || auth.user.role !== 'agent' || auth.user.id !== params.id) return NextResponse.json({ error: 'Only this signed-in agent can update the profile.' }, { status: auth ? 403 : 401 });
  try {
    const body = await request.json();
    const biography = typeof body.biography === 'string' ? body.biography.trim().slice(0, 3000) : '';
    const agency = typeof body.agency === 'string' ? body.agency.trim().slice(0, 160) : '';
    const photograph = typeof body.photograph === 'string' ? body.photograph.trim().slice(0, 1000) : '';
    if (photograph && !/^https:\/\//i.test(photograph)) return NextResponse.json({ error: 'Photograph must use an https URL.' }, { status: 400 });
    const agentProfile = { biography, agency, photograph, publicContact: body.publicContact === 'on' || body.publicContact === true };
    await (await Users()).updateOne({ id: params.id }, { $set: { agentProfile, organization: agency || null, verified: false } });
    return NextResponse.json({ profile: { ...auth.user, organization: agency || undefined, agentProfile, verified: false } });
  } catch (error) { console.error('Agent profile update failed', error); return NextResponse.json({ error: 'Unable to update agent profile.' }, { status: 500 }); }
}
