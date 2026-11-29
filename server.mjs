import http from 'node:http';
import {readFile,mkdir,appendFile} from 'node:fs/promises';
import {randomBytes} from 'node:crypto';
import {Guardian} from './lib/guardian.mjs';
const port=Number(process.env.PORT||3000),origin=`http://127.0.0.1:${port}`,token=randomBytes(24).toString('hex');
await mkdir('.guardian',{recursive:true});
let context={};
if(process.env.GUARDIAN_MODE==='live'){
  try{context=JSON.parse(await readFile(process.env.FLAGSMITH_CONFIG_PATH || 'flagsmith.json','utf8'));}
  catch(error){if(error.code!=='ENOENT')throw error;}
}
const guardian=new Guardian({live:process.env.GUARDIAN_MODE==='live',environment:process.env.FLAGSMITH_ENVIRONMENT || context.environment,project:String(process.env.FLAGSMITH_PROJECT || context.project || ''),audit:event=>appendFile('.guardian/audit.jsonl',JSON.stringify(event)+'\n')});
const files={'/':['index.html','text/html'],'/app.js':['app.js','text/javascript'],'/styles.css':['styles.css','text/css']};
let busy=false;
http.createServer(async(req,res)=>{
  res.setHeader('Cache-Control','no-store');res.setHeader('X-Content-Type-Options','nosniff');res.setHeader('Content-Security-Policy',"default-src 'self'; script-src 'self'; style-src 'self'; connect-src 'self'; frame-ancestors 'none'");
  const send=(code,data)=>{res.writeHead(code,{'Content-Type':'application/json'});res.end(JSON.stringify(data));};
  try{
    if(files[req.url]&&req.method==='GET'){const [file,type]=files[req.url];res.writeHead(200,{'Content-Type':type});return res.end(await readFile(new URL('./public/'+file,import.meta.url)));}
    if(req.url==='/api/activity'&&req.method==='GET')return send(200,{events:guardian.events.slice(-60),busy});
    if(req.url==='/api/evidence'&&req.method==='GET')return send(200,{exportedAt:new Date().toISOString(),mode:guardian.live?'LIVE FLAGSMITH':'LOCAL REHEARSAL',scope:'Current server session',events:guardian.events});
    if(req.url==='/api/status'&&req.method==='GET')return send(200,{mode:guardian.live?'LIVE FLAGSMITH':'LOCAL REHEARSAL',project:guardian.live?guardian.project:'Local sandbox',environment:guardian.live?guardian.environment:'Rehearsal',...await guardian.state(),broken:guardian.broken,events:guardian.events.slice(-60),token});
    if(req.method!=='POST')return send(404,{error:'Not found'});
    if(req.headers.origin!==origin || req.headers['x-guardian-token']!==token)return send(403,{error:'Open the app on '+origin});
    if(busy)return send(409,{error:'Another operation is running'});busy=true;
    try{
      let body='';for await(const chunk of req){body+=chunk;if(body.length>8192)throw Error('Request too large');}const data=JSON.parse(body||'{}');
      if(req.url==='/api/plan')return send(200,await guardian.propose(data.action));
      if(req.url==='/api/cancel')return send(200,await guardian.cancel(data.id));
      if(req.url==='/api/approve')return send(200,await guardian.apply(data.id,data.digest));
      if(req.url==='/api/fault'){guardian.broken=!guardian.broken;await guardian.log('fault_injection',{broken:guardian.broken});return send(200,{broken:guardian.broken});}
      if(req.url==='/api/checkout')return send(200,await guardian.checkout());
      send(404,{error:'Not found'});
    }finally{busy=false;}
  }catch(error){console.error(error.message);send(400,{error:guardian.live?'Flagsmith operation failed. Check terminal details and credentials; review current state before retrying.':error.message});}
}).on('error',error=>{
  if(error.code==='EADDRINUSE'){
    console.error(`Port ${port} is already in use. If Flag Guardian is already running, open ${origin}.`);
    console.error(`To run another instance in PowerShell: $env:PORT='3001'; npm start`);
  }else console.error(`Server could not start: ${error.message}`);
  process.exitCode=1;
}).listen(port,'127.0.0.1',()=>console.log(`Flag Guardian: ${origin} (${guardian.live?'live':'local rehearsal'})`));
