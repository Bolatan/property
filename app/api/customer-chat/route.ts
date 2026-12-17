import { randomBytes } from 'node:crypto';
import { NextRequest, NextResponse } from 'next/server';

export const runtime='nodejs';
export const dynamic='force-dynamic';
const COOKIE='property_chat_session';
const valid=(v?:string)=>Boolean(v&&/^[A-Za-z0-9_-]{43}$/.test(v));
const json=(body:unknown,status=200)=>NextResponse.json(body,{status,headers:{'Cache-Control':'no-store'}});
function session(res:NextResponse,token:string){
 res.cookies.set(COOKIE,token,{httpOnly:true,secure:process.env.NODE_ENV==='production',sameSite:'lax',path:'/api/customer-chat',maxAge:60*60*24*30});
 return res;
}
function configured(){return process.env.CRM_CHAT_ENABLED==='true'&&Boolean(process.env.BOTPRESS_BRIDGE_SECRET&&process.env.BOTPRESS_BRIDGE_SECRET.length>=32);}
async function forward(token:string,body?:unknown){
 const origin=new URL(process.env.CRM_CHAT_URL||'https://crm-eight-sigma-12.vercel.app/');
 if(origin.protocol!=='https:'&&process.env.NODE_ENV==='production')return json({error:'Chat connection is not configured'},503);
 try{
  const r=await fetch(new URL('/backend/v1/oik/chat/visitor',origin),{method:body?'POST':'GET',headers:{'x-chat-bridge-key':process.env.BOTPRESS_BRIDGE_SECRET!,'x-chat-visitor':token,...(body?{'Content-Type':'application/json'}:{})},body:body?JSON.stringify(body):undefined,cache:'no-store',redirect:'error',signal:AbortSignal.timeout(25000)});
  const result=await r.json();return json(result,r.status);
 }catch{return json({error:'Chat service temporarily unavailable'},502);}
}
export async function GET(req:NextRequest){
 if(!configured())return json({error:'Chat connection is disabled'},503);
 const token=req.cookies.get(COOKIE)?.value;
 if(!valid(token))return json({status:'ai',messages:[]});
 return forward(token!);
}
export async function POST(req:NextRequest){
 if(!configured())return json({error:'Chat connection is disabled'},503);
 const origin=req.headers.get('origin');
 // Browser requests must originate from this site; reject cross-site form/fetch attempts.
 if(origin&&origin!==req.nextUrl.origin)return json({error:'Cross-site request blocked'},403);
 if(!req.headers.get('content-type')?.includes('application/json'))return json({error:'JSON required'},415);
 let body:any;
 try{const raw=await req.text();if(raw.length>20000)return json({error:'Request too large'},413);body=JSON.parse(raw);}catch{return json({error:'Invalid request'},400);}
 const prior=req.cookies.get(COOKIE)?.value;
 if(body?.action==='reset')return session(json({status:'ai',messages:[]}),randomBytes(32).toString('base64url'));
 if(typeof body?.text!=='string'||!body.text.trim()||body.text.length>4000||typeof body.id!=='string'||!/^[0-9a-f-]{36}$/i.test(body.id))return json({error:'Enter a valid message'},400);
 const token=valid(prior)?prior!:randomBytes(32).toString('base64url');
 return session(await forward(token,{text:body.text.trim(),id:body.id}),token);
}
