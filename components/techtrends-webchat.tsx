'use client';
import {useEffect,useRef,useState} from 'react';
import {MessageCircle,Send,X,RotateCcw} from 'lucide-react';
import {CHAT_WHATSAPP_URL} from '@/lib/botpress-edge';
type Message={id:string;sender:'visitor'|'ai'|'agent';text:string;sentAt:string;status:string};
async function chat(body?:object){
 const controller=new AbortController();const timer=setTimeout(()=>controller.abort(),35000);
 try{
  const r=await fetch('/api/customer-chat',{cache:'no-store',signal:controller.signal,...(body?{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(body)}:{})});
  const d=await r.json();if(!r.ok)throw new Error(d.error||'Chat unavailable');return d;
 }catch(e){console.warn('[customer-chat] request failed',{operation:body?'write':'poll',reason:controller.signal.aborted?'timeout':'request_failed'});if(controller.signal.aborted)throw new Error('Chat request timed out');throw e;}finally{clearTimeout(timer);}
}
export function TechtrendsWebchat(){
 const [open,setOpen]=useState(false),[messages,setMessages]=useState<Message[]>([]),[status,setStatus]=useState('ai'),[text,setText]=useState(''),[error,setError]=useState(''),[warning,setWarning]=useState(''),[busy,setBusy]=useState(false);
 const pending=useRef(false),end=useRef<HTMLDivElement>(null),launcher=useRef<HTMLButtonElement>(null),input=useRef<HTMLTextAreaElement>(null);
 const apply=(d:any)=>{setMessages(d.messages||[]);setStatus(d.status||'ai');setWarning(d.warning||'');};
 useEffect(()=>{if(!open)return;let active=true;const refresh=async()=>{if(pending.current||document.visibilityState!=='visible')return;pending.current=true;try{const d=await chat();if(active){apply(d);setError('');}}catch(e){if(active)setError((e as Error).message);}finally{pending.current=false;}};void refresh();const t=setInterval(refresh,3000);input.current?.focus();return()=>{active=false;clearInterval(t);};},[open]);
 useEffect(()=>{end.current?.scrollIntoView({block:'nearest'});},[messages.length,open]);
 async function send(e:React.FormEvent){e.preventDefault();if(!text.trim()||busy)return;if(pending.current){setError('Chat is updating. Please try again in a moment.');return;}setBusy(true);pending.current=true;setError('');const message=text.trim();setText('');try{apply(await chat({text:message,id:crypto.randomUUID()}));}catch(e){setError((e as Error).message+' — check the conversation before resending.');setText(message);}finally{pending.current=false;setBusy(false);}}
 async function reset(){if(!window.confirm('Start a new conversation? Previous messages remain in the support history.'))return;if(pending.current)return;pending.current=true;setBusy(true);try{apply(await chat({action:'reset'}));setError('');setText('');}catch(e){setError((e as Error).message);}finally{pending.current=false;setBusy(false);}}
 const close=()=>{setOpen(false);launcher.current?.focus();};
 return <div className="fixed bottom-5 right-5 z-[70]">
 {open&&<section aria-label="Property support chat" className="fixed bottom-24 right-3 flex h-[min(610px,calc(100dvh-120px))] w-[min(390px,calc(100vw-24px))] flex-col overflow-hidden rounded-2xl border bg-white text-slate-900 shadow-2xl sm:right-5" onKeyDown={e=>{if(e.key==='Escape')close();}}>
 <header className="flex items-center gap-3 bg-emerald-950 p-4 text-white"><MessageCircle className="h-6 w-6"/><div className="min-w-0 flex-1"><h2 className="font-semibold">Property assistant</h2><p className="text-xs text-emerald-100">{status==='human'?'Connected to a support agent':status==='closed'?'Conversation closed':'AI-powered support'}</p></div><button type="button" aria-label="Start new conversation" className="rounded p-2 hover:bg-white/10" onClick={reset} disabled={busy}><RotateCcw className="h-4 w-4"/></button><button type="button" aria-label="Close chat" onClick={close} className="rounded p-2 hover:bg-white/10"><X className="h-5 w-5"/></button></header>
 <div role="log" aria-live="polite" className="flex flex-1 flex-col gap-3 overflow-auto bg-slate-50 p-4">{!messages.length&&<p className="self-start rounded-xl bg-white p-3 text-sm shadow-sm">Hello! How can we help with your property enquiry today?</p>}{messages.map(m=><div key={m.id} className={'max-w-[85%] rounded-xl p-3 text-sm '+(m.sender==='visitor'?'self-end bg-emerald-900 text-white':'self-start bg-white shadow-sm')}><div className={'mb-1 text-[11px] '+(m.sender==='visitor'?'text-emerald-100':'text-slate-500')}>{m.sender==='visitor'?'You':m.sender==='agent'?'Support agent':'AI assistant'}{m.status==='unknown'?' · delivery uncertain':''}</div><p className="whitespace-pre-wrap break-words">{m.text}</p></div>)}<div ref={end}/></div>
 {(error||warning)&&<p role="alert" className="bg-amber-50 px-3 py-2 text-xs text-amber-900">{error||warning} <a href={CHAT_WHATSAPP_URL} target="_blank" rel="noopener noreferrer" className="font-semibold underline">Chat on WhatsApp</a></p>}
 <form onSubmit={send} className="flex items-end gap-2 border-t p-3"><textarea ref={input} aria-label="Chat message" value={text} onChange={e=>setText(e.target.value)} placeholder={status==='closed'?'Start a new conversation':'Type your message…'} disabled={busy||status==='closed'} rows={2} maxLength={4000} className="min-w-0 flex-1 resize-none rounded-lg border p-2 text-sm" onKeyDown={e=>{if(e.key==='Enter'&&!e.shiftKey){e.preventDefault();e.currentTarget.form?.requestSubmit();}}}/><button type="submit" aria-label="Send message" disabled={busy||!text.trim()||status==='closed'} className="rounded-lg bg-emerald-900 p-3 text-white disabled:opacity-50"><Send className="h-4 w-4"/></button></form>
 <footer className="border-t bg-white px-3 py-2 text-center text-xs text-slate-600"><a href="https://techtrendsprofile1.vercel.app/" target="_blank" rel="noopener noreferrer" className="font-medium underline decoration-slate-300 underline-offset-2 hover:text-emerald-900">Powered by Techtrends Nigeria</a></footer>
 </section>}
 <button ref={launcher} type="button" onClick={()=>open?close():setOpen(true)} aria-label={open?'Close property chat':'Open property chat'} aria-expanded={open} className="flex h-14 w-14 items-center justify-center rounded-full bg-emerald-950 text-white shadow-lg hover:bg-emerald-800 focus-visible:ring-4 focus-visible:ring-emerald-400">{open?<X className="h-6 w-6"/>:<MessageCircle className="h-6 w-6"/>}</button>
 </div>;
}
