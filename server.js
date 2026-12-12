/** Butterfly Personal OS — dependency-free Node 22+ / SQLite backend. */
import http from 'node:http';
import { readFile, mkdir } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { randomBytes, createHash, scrypt as scryptCallback, timingSafeEqual, randomUUID } from 'node:crypto';
import { promisify } from 'node:util';
import { DatabaseSync } from 'node:sqlite';

const scrypt = promisify(scryptCallback);
const ROOT = path.dirname(fileURLToPath(import.meta.url));
const PORT = Number(process.env.PORT || 3000);
const DIR = process.env.DATA_DIR || path.join(ROOT, 'data');
await mkdir(DIR, { recursive: true });
const db = new DatabaseSync(path.join(DIR, 'butterfly.sqlite'));
db.exec(`PRAGMA journal_mode=WAL; PRAGMA busy_timeout=5000; PRAGMA foreign_keys=ON;
CREATE TABLE IF NOT EXISTS users(id TEXT PRIMARY KEY, username TEXT NOT NULL UNIQUE, name TEXT NOT NULL, pass_hash TEXT NOT NULL, salt TEXT NOT NULL, data_json TEXT NOT NULL, version INTEGER NOT NULL DEFAULT 0, created_at TEXT NOT NULL);
CREATE TABLE IF NOT EXISTS sessions(hash TEXT PRIMARY KEY, user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE, expires_at INTEGER NOT NULL);
CREATE TABLE IF NOT EXISTS photos(id TEXT PRIMARY KEY, user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE, filename TEXT NOT NULL, mime TEXT NOT NULL, album TEXT NOT NULL, bytes BLOB NOT NULL, created_at TEXT NOT NULL);
CREATE INDEX IF NOT EXISTS idx_photos_owner ON photos(user_id);`);
const defaultData = name => ({profile:{name,theme:'dark',budget:10000,startDate:'',semester:1,semesterGpa:[],title:'Your personal space for growth',affirmation:'Every day I am becoming who I want to be.'},tasks:[],events:[],habits:[{id:randomUUID(),title:'Drink water'},{id:randomUUID(),title:'Read for 20 minutes'},{id:randomUUID(),title:'Move your body'}],habitLogs:{},transactions:[],journal:[],notes:[],goals:[],albums:['My memories'],focusSessions:0,waterLogs:{},identity:{whys:[],values:[]}});
const json=(res,status,body,headers={})=>reply(res,status,JSON.stringify(body),{'Content-Type':'application/json; charset=utf-8',...headers});
const reply=(res,status,body,extra={})=>{res.writeHead(status,{'X-Content-Type-Options':'nosniff','Referrer-Policy':'strict-origin-when-cross-origin','X-Frame-Options':'DENY','Cache-Control':'no-store',...extra});res.end(body)};
const parseCookies=req=>Object.fromEntries((req.headers.cookie||'').split(';').map(v=>v.trim().split('=')).filter(p=>p.length===2));
const sha=s=>createHash('sha256').update(s).digest('hex');
const auth=req=>{const token=parseCookies(req).butterfly_sid;if(!token||!/^[a-f0-9]{64}$/.test(token))return null;const user=db.prepare('SELECT u.id,u.name,u.username,u.data_json,u.version,s.expires_at FROM sessions s JOIN users u ON u.id=s.user_id WHERE s.hash=?').get(sha(token));return user&&user.expires_at>Date.now()?user:null};
const encodeSession=(res,userId)=>{const token=randomBytes(32).toString('hex');db.prepare('INSERT INTO sessions(hash,user_id,expires_at) VALUES(?,?,?)').run(sha(token),userId,Date.now()+30*24*3600*1000);return `butterfly_sid=${token}; HttpOnly; Path=/; SameSite=Lax; Max-Age=${30*24*3600}${process.env.NODE_ENV==='production'?'; Secure':''}`};
const passwordHash=async(pass,salt)=>Buffer.from(await scrypt(pass,salt,64)).toString('hex');
const safeText=(v,max=200)=>typeof v==='string'?v.trim().slice(0,max):'';
const failed=new Map();
const aiRequests=new Map();
const rateLimit=req=>{const ip=(req.socket.remoteAddress||'unknown');const now=Date.now();let hits=(failed.get(ip)||[]).filter(t=>t>now-15*60*1000);hits.push(now);failed.set(ip,hits);return hits.length>30};
async function readJSON(req,max=24_000_000){let chunks=[],size=0;for await(const c of req){size+=c.length;if(size>max){const e=new Error('Request too large');e.status=413;throw e}chunks.push(c)}try{return JSON.parse(Buffer.concat(chunks).toString('utf8')||'{}')}catch{const e=new Error('Invalid JSON');e.status=400;throw e}}
function validData(d){if(!d||typeof d!=='object'||Array.isArray(d))return false;for(const k of ['tasks','events','habits','transactions','journal','notes','goals','albums'])if(!Array.isArray(d[k])||d[k].length>10000)return false;if(!d.profile||typeof d.profile!=='object'||!d.habitLogs||typeof d.habitLogs!=='object'||!d.waterLogs||typeof d.waterLogs!=='object')return false;return true}
function originAllowed(req){if(['GET','HEAD','OPTIONS'].includes(req.method))return true;const origin=req.headers.origin;if(!origin)return true;try{const u=new URL(origin),h=req.headers.host;return u.host===h}catch{return false}}
const publicFiles={'/dates.pdf':'dates.pdf','/syllabus.pdf':'syllabus.pdf','/campus.js':'campus.js','/wing.svg':'wing.svg','/my-feature.js':'my-feature.js','/learning.js':'learning.js','/':'index.html','/index.html':'index.html','/app.js':'app.js','/style.css':'style.css','/manifest.webmanifest':'manifest.webmanifest','/favicon.svg':'favicon.svg'};
const mime={'.pdf':'application/pdf','.html':'text/html; charset=utf-8','.js':'text/javascript; charset=utf-8','.css':'text/css; charset=utf-8','.svg':'image/svg+xml','.webmanifest':'application/manifest+json'};
const server=http.createServer(async(req,res)=>{try{
 const u=new URL(req.url,'http://localhost'),route=u.pathname;
 if(!originAllowed(req))return json(res,403,{error:'Cross-site request denied'});
 if(route==='/health')return json(res,200,{ok:true,service:'Butterfly Personal OS'});
 if(route.endsWith('.pdf')&&!auth(req))return json(res,401,{error:'Please sign in first'});
 if(!route.startsWith('/api/')){const file=publicFiles[route];if(!file)return json(res,404,{error:'Not found'});const body=await readFile(path.join(ROOT,'public',file));return reply(res,200,body,{'Content-Type':mime[path.extname(file)],'Cache-Control':file==='index.html'?'no-cache':'no-cache','Content-Security-Policy':"default-src 'self'; connect-src 'self'; img-src 'self' data: blob:; script-src 'self'; style-src 'self' 'unsafe-inline' https://fonts.googleapis.com; font-src 'self' https://fonts.gstatic.com; object-src 'none'; base-uri 'self'; form-action 'self'; frame-ancestors 'none'"})}
 if(route==='/api/register'&&req.method==='POST'){
  if(rateLimit(req))return json(res,429,{error:'Too many attempts; retry later'});
  const b=await readJSON(req);if(route==='/api/register'&&(!process.env.INVITE_CODE||b.invite!==process.env.INVITE_CODE))return json(res,403,{error:'Registration closed or incorrect invite code'});const username=safeText(b.username,40).toLowerCase(),name=safeText(b.name,70),pass=b.password;
  if(!/^[a-z0-9_.-]{3,40}$/.test(username)||name.length<2||typeof pass!=='string'||pass.length<10||pass.length>256)return json(res,400,{error:'Use a name, 3–40 character username, and password of at least 10 characters.'});
  if(db.prepare('SELECT id FROM users WHERE username=?').get(username))return json(res,409,{error:'Username already exists'});
  const salt=randomBytes(16).toString('hex'),passHash=await passwordHash(pass,salt),id=randomUUID();const state=defaultData(name);
  db.prepare('INSERT INTO users(id,username,name,pass_hash,salt,data_json,created_at) VALUES(?,?,?,?,?,?,?)').run(id,username,name,passHash,salt,JSON.stringify(state),new Date().toISOString());
  return json(res,201,{user:{id,username,name},state,version:0},{'Set-Cookie':encodeSession(res,id)});
 }
 if(route==='/api/login'&&req.method==='POST'){
  if(rateLimit(req))return json(res,429,{error:'Too many attempts; retry later'});
  const b=await readJSON(req),username=safeText(b.username,40).toLowerCase();const urow=db.prepare('SELECT * FROM users WHERE username=?').get(username);const computed=await passwordHash(String(b.password||''),urow?.salt||randomBytes(16).toString('hex'));
  if(!urow||!timingSafeEqual(Buffer.from(computed,'hex'),Buffer.from(urow.pass_hash,'hex')))return json(res,401,{error:'Incorrect username or password'});
  return json(res,200,{user:{id:urow.id,username:urow.username,name:urow.name},state:JSON.parse(urow.data_json),version:urow.version},{'Set-Cookie':encodeSession(res,urow.id)});
 }
 const user=auth(req);
 if(route==='/api/me'&&req.method==='GET')return json(res,200,user?{user:{id:user.id,username:user.username,name:user.name},state:JSON.parse(user.data_json),version:user.version}:{user:null});
 if(!user)return json(res,401,{error:'Sign in to continue'});
 if(route==='/api/logout'&&req.method==='POST'){const tok=parseCookies(req).butterfly_sid;db.prepare('DELETE FROM sessions WHERE hash=?').run(sha(tok));return json(res,200,{ok:true},{'Set-Cookie':'butterfly_sid=; HttpOnly; Path=/; SameSite=Lax; Max-Age=0'})}
 if(route==='/api/state'&&req.method==='PUT'){
  const b=await readJSON(req);if(!validData(b.state))return json(res,400,{error:'Invalid workspace data'});
  if(JSON.stringify(b.state).length>12_000_000)return json(res,413,{error:'Workspace is too large'});
  if(!Number.isInteger(b.version))return json(res,400,{error:'Missing workspace version'});
  const result=db.prepare('UPDATE users SET data_json=?,version=version+1,name=? WHERE id=? AND version=?').run(JSON.stringify(b.state),safeText(b.state.profile.name,70)||user.name,user.id,b.version);
  if(!result.changes){const fresh=db.prepare('SELECT data_json,version FROM users WHERE id=?').get(user.id);return json(res,409,{error:'Workspace was changed in another tab or device. Reload to get the latest data.',state:JSON.parse(fresh.data_json),version:fresh.version})}
  return json(res,200,{ok:true,version:b.version+1});
 }
 if(route==='/api/password'&&req.method==='POST'){
  const b=await readJSON(req),urow=db.prepare('SELECT salt,pass_hash FROM users WHERE id=?').get(user.id);
  if(typeof b.current!=='string'||typeof b.next!=='string'||b.next.length<10||b.next.length>256)return json(res,400,{error:'New password must be at least 10 characters'});
  const old=await passwordHash(b.current,urow.salt);if(!timingSafeEqual(Buffer.from(old,'hex'),Buffer.from(urow.pass_hash,'hex')))return json(res,403,{error:'Current password is incorrect'});
  const salt=randomBytes(16).toString('hex');db.prepare('UPDATE users SET salt=?,pass_hash=? WHERE id=?').run(salt,await passwordHash(b.next,salt),user.id);
  db.prepare('DELETE FROM sessions WHERE user_id=? AND hash!=?').run(user.id,sha(parseCookies(req).butterfly_sid));return json(res,200,{ok:true});
 }
 if(route==='/api/account'&&req.method==='DELETE'){
  const b=await readJSON(req);const row=db.prepare('SELECT pass_hash,salt FROM users WHERE id=?').get(user.id);const hash=await passwordHash(String(b.password||''),row.salt);
  if(!timingSafeEqual(Buffer.from(hash,'hex'),Buffer.from(row.pass_hash,'hex')))return json(res,403,{error:'Password required to delete account'});
  db.prepare('DELETE FROM users WHERE id=?').run(user.id);return json(res,200,{ok:true},{'Set-Cookie':'butterfly_sid=; HttpOnly; Path=/; SameSite=Lax; Max-Age=0'});
 }
 if(route==='/api/photos'&&req.method==='GET'){
  const rows=db.prepare('SELECT id,filename,mime,album,length(bytes) AS size,created_at FROM photos WHERE user_id=? ORDER BY created_at DESC').all(user.id);
  return json(res,200,{photos:rows});
 }
 if(route==='/api/photos'&&req.method==='POST'){
  const b=await readJSON(req,12_000_000),mimes=['image/jpeg','image/png','image/webp','image/gif'];
  if(!mimes.includes(b.mime)||typeof b.base64!=='string'||b.base64.length>11_000_000)return json(res,400,{error:'Only JPEG, PNG, WebP or GIF images, up to 8MB'});
  const bytes=Buffer.from(b.base64,'base64');if(bytes.length>8_000_000||bytes.length===0)return json(res,413,{error:'Photo must be under 8MB'});
  const magic={ 'image/jpeg':bytes[0]===255&&bytes[1]===216,'image/png':bytes.subarray(0,8).equals(Buffer.from([137,80,78,71,13,10,26,10])),'image/gif':bytes.subarray(0,3).toString()==='GIF','image/webp':bytes.subarray(0,4).toString()==='RIFF'&&bytes.subarray(8,12).toString()==='WEBP'};
  if(!magic[b.mime])return json(res,415,{error:'Invalid image file'});
  const used=db.prepare('SELECT coalesce(sum(length(bytes)),0) as n FROM photos WHERE user_id=?').get(user.id).n;
  if(used+bytes.length>200_000_000)return json(res,413,{error:'Photo storage limit: 200MB per account'});
  const id=randomUUID();db.prepare('INSERT INTO photos(id,user_id,filename,mime,album,bytes,created_at) VALUES(?,?,?,?,?,?,?)').run(id,user.id,safeText(b.filename,130)||'photo',b.mime,safeText(b.album,70)||'My memories',bytes,new Date().toISOString());
  return json(res,201,{ok:true,id});
 }
 const photoMatch=route.match(/^\/api\/photos\/([a-f0-9-]{36})$/);
 if(photoMatch){const p=db.prepare('SELECT id,mime,bytes,filename FROM photos WHERE id=? AND user_id=?').get(photoMatch[1],user.id);
  if(!p)return json(res,404,{error:'Photo not found'});
  if(req.method==='GET')return reply(res,200,p.bytes,{'Content-Type':p.mime,'Cache-Control':'private, max-age=300'});
  if(req.method==='DELETE'){db.prepare('DELETE FROM photos WHERE id=? AND user_id=?').run(p.id,user.id);return json(res,200,{ok:true})}
 }
 if(route==='/api/mentor'&&req.method==='POST'){
  const now=Date.now(),hits=(aiRequests.get(user.id)||[]).filter(t=>t>now-600_000);if(hits.length>=10)return json(res,429,{error:'Butterfly AI is limited to 10 messages every 10 minutes.'});hits.push(now);aiRequests.set(user.id,hits);
  const b=await readJSON(req,50_000),message=safeText(b.message,4000);
  if(!message)return json(res,400,{error:'Write a message first'});
  if(!process.env.OPENAI_API_KEY)return json(res,503,{error:'Live Butterfly AI is not configured. The app administrator must set OPENAI_API_KEY in the server environment.'});
  const history=Array.isArray(b.history)?b.history.slice(-10).filter(v=>v&&['user','assistant'].includes(v.role)&&typeof v.content==='string').map(v=>({role:v.role,content:v.content.slice(0,4000)})):[];
  const prompt='You are Butterfly, a supportive practical productivity and study mentor. Ask what the learner tried first. Give a single small clue at a time. Encourage a fresh independent example and a practical connection to Butterfly. Give a full solution only on explicit request. Be truthful, actionable, concise, and never imply you can access data beyond the user context provided. Avoid promising future notifications.';
  const ctrl=new AbortController(),timer=setTimeout(()=>ctrl.abort(),23000);
  try{const upstream=await fetch('https://api.openai.com/v1/chat/completions',{method:'POST',headers:{Authorization:`Bearer ${process.env.OPENAI_API_KEY}`,'Content-Type':'application/json'},body:JSON.stringify({model:process.env.OPENAI_MODEL||'gpt-4o-mini',messages:[{role:'system',content:prompt},...history,{role:'user',content:message}],max_tokens:750}),signal:ctrl.signal});const response=await upstream.json();if(!upstream.ok)throw Error('AI provider returned '+upstream.status);return json(res,200,{reply:response.choices?.[0]?.message?.content||'No reply available'})}
  catch(e){return json(res,502,{error:'AI service unavailable: '+e.message})}finally{clearTimeout(timer)}
 }
 return json(res,404,{error:'Endpoint not found'});
}catch(e){console.error('Request error:',e);if(!res.headersSent)json(res,e.status||500,{error:e.status?e.message:'Unexpected server error'});else res.end()}});
setInterval(()=>{db.prepare('DELETE FROM sessions WHERE expires_at<?').run(Date.now())},3600_000).unref();
server.listen(PORT,'0.0.0.0',()=>console.log(`🦋 Butterfly OS running at http://0.0.0.0:${PORT}`));
for(const sig of ['SIGTERM','SIGINT'])process.on(sig,()=>server.close(()=>{db.close();process.exit(0)}));
