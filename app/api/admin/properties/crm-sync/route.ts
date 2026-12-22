import {NextRequest,NextResponse} from 'next/server';
import {getAuthenticatedUser} from '@/lib/next-auth';
import {retryPendingCrmListings} from '@/lib/crm-property-sync';
export const dynamic='force-dynamic';
export async function POST(req:NextRequest){
 const auth=await getAuthenticatedUser(req);
 if(auth?.user.role!=='admin')return NextResponse.json({error:'Administrator access required'},{status:403});
 if((process.env.CRM_PROPERTY_WEBHOOK_SECRET?.trim()||'').length<32)return NextResponse.json({error:'CRM_PROPERTY_WEBHOOK_SECRET is not configured (minimum 32 characters)'},{status:503});
 try{return NextResponse.json(await retryPendingCrmListings());}
 catch{return NextResponse.json({error:'Unable to sync listings'},{status:500});}
}
