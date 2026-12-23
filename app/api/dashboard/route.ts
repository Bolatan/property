import { NextRequest, NextResponse } from 'next/server';
import { Inquiries, Inspections, Properties, Users } from '@/lib/models';
import { getAuthenticatedUser } from '@/lib/next-auth';

export const dynamic = 'force-dynamic';
export async function GET(request: NextRequest) {
  const auth = await getAuthenticatedUser(request);
  if (!auth) return NextResponse.json({ error: 'Please sign in to view your dashboard.' }, { status: 401 });
  try {
    const [properties, inquiries, inspections, users] = await Promise.all([Properties(), Inquiries(), Inspections(), Users()]);
    const role = auth.user.role;
    if (role === 'admin' || role === 'business') {
      const [listingDocs, leadDocs, inspectionDocs, userCount] = await Promise.all([properties.find({}).toArray(), inquiries.find({}).sort({ createdAt: -1 }).toArray(), inspections.find({}).sort({ createdAt: -1 }).toArray(), users.countDocuments({})]);
      const available = listingDocs.filter((item) => item.status !== 'sold' && (!item.listingStatus || item.listingStatus === 'available'));
      return NextResponse.json({ role, metrics: { users: userCount, activeListings: available.length, totalLeads: leadDocs.length, inspectionRequests: inspectionDocs.length, pendingListings: listingDocs.filter((item) => item.listingStatus === 'pending' || item.verificationStatus === 'pending').length }, inquiries: leadDocs.slice(0, 5), inspections: inspectionDocs.slice(0, 5) });
    }
    const allInquiries = await inquiries.find({}).toArray();
    const allInspections = await inspections.find({}).toArray();
    const isSeeker = ['buyer', 'tenant', 'seeker'].includes(role);
    const myInquiries = allInquiries.filter((item) => isSeeker ? item.requesterId === auth.user.id || item.email === auth.user.email : item.ownerId === auth.user.id);
    const myInspections = allInspections.filter((item) => isSeeker ? item.requesterId === auth.user.id || item.requesterEmail === auth.user.email : item.ownerId === auth.user.id);
    const myListings = role === 'owner' || role === 'agent' || role === 'developer' ? await properties.find({}).toArray() : [];
    const ownListings = myListings.filter((item) => item.ownerId === auth.user.id || item.agentId === auth.user.id);
    return NextResponse.json({ role, metrics: isSeeker ? { savedProperties: (auth.user.savedPropertyIds || []).length, inquiries: myInquiries.length, inspections: myInspections.length } : { listings: ownListings.length, leads: myInquiries.length, inspections: myInspections.length, profileVerified: auth.user.verified === true }, inquiries: myInquiries.slice(-10).reverse(), inspections: myInspections.slice(-10).reverse(), savedPropertyIds: auth.user.savedPropertyIds || [] });
  } catch (error) {
    console.error('Dashboard load failed', error);
    return NextResponse.json({ error: 'Unable to load your dashboard.' }, { status: 500 });
  }
}

