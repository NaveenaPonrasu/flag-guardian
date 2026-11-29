import {execFile} from 'node:child_process';
import {promisify} from 'node:util';
import {randomUUID, createHash} from 'node:crypto';
import {existsSync} from 'node:fs';
import {join} from 'node:path';
const exec = promisify(execFile);
function cliBinary(){
  if(process.env.FLAGSMITH_BIN)return process.env.FLAGSMITH_BIN;
  if(process.platform==='win32' && process.env.APPDATA){
    const binary=join(process.env.APPDATA,'npm','node_modules','@flagsmith','cli','node_modules',`@flagsmith/cli_windows_${process.arch==='arm64'?'arm64':'amd64'}`,'flagsmith.exe');
    if(existsSync(binary))return binary;
  }
  return 'flagsmith';
}
export const FLAG='guardian_checkout_v2';
export class Guardian {
  constructor({live=false,run,environment,project,audit=async()=>{},wait=ms=>new Promise(resolve=>setTimeout(resolve,ms))}={}) {
    if(live && (!environment || !project)) throw Error('Live mode requires FLAGSMITH_ENVIRONMENT and FLAGSMITH_PROJECT.');
    this.live=live;this.environment=environment;this.project=project;this.audit=audit;this.wait=wait;this.enabled=false;this.broken=false;this.plans=new Map();this.events=[];
    this.run=run || (async args=>{const {stdout}=await exec(cliBinary(),args,{timeout:20000,maxBuffer:128*1024,windowsHide:true});return JSON.parse(stdout)});
  }
  async cli(args){return this.run([...args,'--environment',this.environment,'--project',this.project,'--json','--no-input']);}
  async state(){
    if(!this.live)return {enabled:this.enabled};
    const data=await this.cli(['evaluate',FLAG]);
    const flag=Array.isArray(data)?data.find(x=>x.feature?.name===FLAG || x.name===FLAG):data;
    const enabled=flag?.enabled ?? flag?.feature_state?.enabled;
    if(typeof enabled!=='boolean')throw Error('Unexpected CLI evaluation response; refusing to guess flag state.');
    return {enabled};
  }
  async log(type,details){const event={time:new Date().toISOString(),type,...details};await this.audit(event);this.events.push(event);}
  async propose(action){
    if(!['enable','rollback'].includes(action))throw Error('Unsupported action');
    const before=await this.state();
    if(before.enabled===(action==='enable'))throw Error(action==='enable'?'Checkout v2 is already enabled. Plan a rollback instead.':'Checkout v2 is already disabled. Plan a release instead.');
    for(const [id,pending] of this.plans){
      await this.log('proposal_superseded',{id,action:pending.action});
    }
    this.plans.clear();
    const command=['flagsmith','flag',action==='enable'?'enable':'disable',FLAG];
    if(this.live)command.push('--yes','--environment',this.environment,'--project',this.project,'--json','--no-input');
    const plan={id:randomUUID(),action,flag:FLAG,environment:this.live?this.environment:'local-rehearsal',project:this.live?this.project:'demo',before:before.enabled,after:action==='enable',expires:Date.now()+300000,command,risk:action==='enable'?'Enables checkout v2 for ALL users in the selected environment. Use an isolated demo environment.':'Disables checkout v2 in this environment and restores the original checkout.'};
    plan.digest=createHash('sha256').update(JSON.stringify(plan)).digest('hex').slice(0,12);this.plans.set(plan.id,plan);await this.log('proposal',{plan});return plan;
  }
  async cancel(id){
    if(this.plans.delete(id))await this.log('proposal_cancelled',{id});
    return {cancelled:true};
  }
  async apply(id,digest){
    const plan=this.plans.get(id);if(!plan || plan.digest!==digest)throw Error('Approval does not match a pending plan');
    this.plans.delete(id);
    if(Date.now()>plan.expires)throw Error('Plan expired. Request a new plan.');
    const before=await this.state();if(before.enabled!==plan.before)throw Error('Flag changed since review. Request a new plan.');
    await this.log('approved',{id,digest});
    const started=Date.now();
    try {
      await this.log('executing',{id,action:plan.action});
      if(this.live)await this.cli(['flag',plan.after?'enable':'disable',FLAG,'--yes']);else this.enabled=plan.after;
      await this.log('verifying',{id,expected:plan.after});
      let after;
      for(let attempt=0;attempt<6;attempt++){
        if(attempt)await this.wait(attempt*1000);
        after=await this.state();
        if(after.enabled===plan.after){await this.log('verified',{id,enabled:after.enabled,reads:attempt+1,elapsedMs:Date.now()-started});return after;}
        if(attempt===0)await this.log('propagation_pending',{id,expected:plan.after,observed:after.enabled});
      }
      throw Error(`Post-change verification failed after 6 reads. Expected enabled=${plan.after}, observed enabled=${after.enabled}. The write was not repeated. Check Flagsmith before retrying.`);
    } catch(error){await this.log('failed',{id,message:'Change or verification failed; inspect Flagsmith before retrying.'});throw error;}
  }
  async checkout(){const {enabled}=await this.state();const failed=enabled&&this.broken;const result={version:enabled?'v2':'original',ok:!failed,total:49,status:failed?'Injected checkout timeout':'Order confirmed'};await this.log('checkout',result);return result;}
}
