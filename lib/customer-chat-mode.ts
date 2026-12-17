// Native Viber is the default; enabling the old flag alone must not replace it.
export function chatApiBridgeEnabled(env:Record<string,string|undefined>=process.env){
  return env.CRM_CHAT_PROVIDER==='chat-api'&&env.CRM_CHAT_ENABLED==='true'&&Boolean(env.BOTPRESS_BRIDGE_SECRET&&env.BOTPRESS_BRIDGE_SECRET.length>=32);
}
