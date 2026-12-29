// One teacher inbox, one server-selected private thread per verified Google subject.
// Engine.IO v4 WebSocket transport and Socket.IO default namespace only.
export type Peer={admin:boolean;session:string;expires:number;id:string;name:string;email:string};
type State=Peer&{sid:string;connected:boolean;pong:number;start:number;count:number};
type ChatSocket=WebSocket & {serializeAttachment(value:State):void;deserializeAttachment():State};
type Entry={thread:string;id:string;body:string;at:string;admin:number};
function event(socket:WebSocket,name:string,value:unknown){
 if(socket.readyState===1)socket.send('42'+JSON.stringify([name,value]));
}
export class CourseChat{
 private sql:SqlStorage;
 constructor(private ctx:DurableObjectState){
  this.sql=ctx.storage.sql;
  this.sql.exec('CREATE TABLE IF NOT EXISTS threads(id TEXT PRIMARY KEY,name TEXT,email TEXT,last TEXT,at TEXT)');
  this.sql.exec('CREATE TABLE IF NOT EXISTS messages(seq INTEGER PRIMARY KEY,thread TEXT,id TEXT,body TEXT,at TEXT,admin INTEGER,UNIQUE(thread,admin,id))');
  this.sql.exec('CREATE INDEX IF NOT EXISTS history ON messages(thread,seq)');
 }
 private sockets(tag?:string){return this.ctx.getWebSockets(tag) as ChatSocket[]}
 async fetch(req:Request){
  const url=new URL(req.url);
  if(url.pathname==='/disconnect'){
   const session=await req.text();
   for(const ws of this.sockets('session:'+session))ws.close(1000,'Signed out');
   return new Response(null,{status:204});
  }
  if(req.headers.get('Upgrade')?.toLowerCase()!=='websocket')return new Response(null,{status:426});
  const peer=JSON.parse(req.headers.get('x-peer')!) as Peer;
  if(this.sockets('session:'+peer.session).length>=6)return new Response(null,{status:429});
  const pair=new WebSocketPair();
  const server=pair[1] as ChatSocket;
  this.ctx.acceptWebSocket(server,[peer.admin?'owner':'user:'+peer.id,'session:'+peer.session]);
  const sid=crypto.randomUUID(),now=Date.now();
  server.serializeAttachment({...peer,sid,connected:false,pong:now,start:now,count:0});
  server.send('0'+JSON.stringify({sid,upgrades:[],pingInterval:25000,pingTimeout:20000,maxPayload:12288}));
  if(await this.ctx.storage.getAlarm()===null)await this.ctx.storage.setAlarm(now+20000);
  return new Response(null,{status:101,webSocket:pair[0]});
 }
 async alarm(){
  const now=Date.now();
  for(const ws of this.sockets()){
   const state=ws.deserializeAttachment();
   if(now>state.expires||now-state.pong>45000)ws.close(1000,'Reconnect');
   else if(ws.readyState===1)ws.send('2');
  }
  if(this.sockets().length)await this.ctx.storage.setAlarm(now+20000);
 }
 private threads(ws:WebSocket){
  event(ws,'threads',this.sql.exec('SELECT * FROM threads ORDER BY at DESC').toArray());
 }
 private history(ws:WebSocket,id:string){
  const rows=this.sql.exec<Entry>('SELECT thread,id,body,at,admin FROM messages WHERE thread=? ORDER BY seq DESC LIMIT 150',id).toArray();
  event(ws,'history',{id,messages:rows.reverse().map(row=>({...row,admin:!!row.admin}))});
 }
 webSocketMessage(ws:ChatSocket,packet:string|ArrayBuffer){
  const state=ws.deserializeAttachment(),now=Date.now();
  if(now>=state.expires||typeof packet!=='string'||packet.length>12288){ws.close(1008,'Invalid session or message');return}
  if(packet==='3'){state.pong=now;ws.serializeAttachment(state);return}
  if(packet==='41'||packet==='1'){ws.close(1000);return}
  if(!state.connected){
   if(packet!=='40'&&packet!=='40{}'){ws.close(1008);return}
   state.connected=true;ws.serializeAttachment(state);
   ws.send('40'+JSON.stringify({sid:state.sid}));
   if(state.admin)this.threads(ws);else this.history(ws,state.id);
   return;
  }
  if(!packet.startsWith('42'))return;
  if(now-state.start>=60000){state.start=now;state.count=0}
  state.count++;ws.serializeAttachment(state);
  if(state.count>(state.admin?180:35)){event(ws,'notice','Please wait a minute before sending more.');return}
  let data:unknown;
  try{data=JSON.parse(packet.slice(2))}catch{return}
  if(!Array.isArray(data))return;
  const [name,payload]=data;
  if(name==='open'&&state.admin&&typeof payload==='string'&&/^[a-f0-9]{64}$/.test(payload)){
   this.history(ws,payload);return;
  }
  if(name!=='send'||!payload)return;
  const thread=state.admin?payload.thread:state.id;
  const body=typeof payload.body==='string'?payload.body.trim():'';
  const id=payload.id;
  if(!body||body.length>2000||typeof thread!=='string'||typeof id!=='string'||!/^[a-f0-9-]{36}$/i.test(id)){
   event(ws,'notice','Send a text message of up to 2,000 characters.');return;
  }
  if(state.admin&&!this.sql.exec('SELECT id FROM threads WHERE id=?',thread).toArray().length){
   event(ws,'notice','Open an existing conversation.');return;
  }
  const at=new Date(now).toISOString();
  const saved=this.ctx.storage.transactionSync(()=>{
   const result=this.sql.exec('INSERT OR IGNORE INTO messages(thread,id,body,at,admin) VALUES(?,?,?,?,?)',thread,id,body,at,+state.admin);
   if(!result.rowsWritten)return false;
   this.sql.exec('INSERT INTO threads(id,name,email,last,at) VALUES(?,?,?,?,?) ON CONFLICT(id) DO UPDATE SET last=excluded.last,at=excluded.at',thread,state.name,state.email,body.slice(0,100),at);
   return true;
  });
  if(!saved){this.history(ws,thread);return}
  const message={thread,id,body,at,admin:state.admin};
  for(const socket of [...this.sockets('owner'),...this.sockets('user:'+thread)]){
   const peer=socket.deserializeAttachment();
   if(!peer.connected||peer.expires<=now)continue;
   event(socket,'message',message);
   if(peer.admin)this.threads(socket);
  }
 }
 webSocketClose(ws:ChatSocket,code:number){if(ws.readyState<2)ws.close(code===1000?1000:1001)}
}
export function hub(ns:DurableObjectNamespace){return ns.get(ns.idFromName('teacher-inbox'))}
export function upgrade(ns:DurableObjectNamespace,peer:Peer){
 return hub(ns).fetch('https://private/chat',{headers:{Upgrade:'websocket','x-peer':JSON.stringify(peer).replace(/[^\x20-\x7e]/g,c=>'\\u'+c.charCodeAt(0).toString(16).padStart(4,'0'))}});
}
export async function disconnect(ns:DurableObjectNamespace,session:string){
 await hub(ns).fetch('https://private/disconnect',{method:'POST',body:session});
}
