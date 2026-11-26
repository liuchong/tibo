import {test,expect} from 'bun:test';
import {mkdir,mkdtemp,writeFile,rm} from 'node:fs/promises';
import {join,resolve} from 'node:path';
import {spawnSync} from 'node:child_process';
import {snapshot} from '../helpers/fixture.mjs';

test('CLI forecast drops old freshly fetched incidents, closes incomplete update histories and describes recovery monitoring accurately',async()=>{
 await mkdir(resolve('.tibo'),{recursive:true});
 const dir=await mkdtemp(resolve('.tibo/incident-report-'));
 try{
  const old={id:'old-outage',name:'Codex service errors',status:'monitoring',created_at:'2026-09-01T00:00:00Z',updated_at:'2026-09-25T00:00:00Z',incident_updates:[{status:'monitoring',created_at:'2026-09-01T00:00:00Z',body:'Codex errors'}]};
  const closed={id:'closed-outage',name:'Codex request errors',status:'resolved',created_at:'2026-09-24T21:00:00Z',updated_at:'2026-09-24T23:00:00Z',resolved_at:'2026-09-24T23:00:00Z',incident_updates:[{status:'investigating',created_at:'2026-09-24T21:00:00Z',body:'Investigating Codex errors'}]};
  const monitoring={id:'recovering-outage',name:'Codex elevated error rates',status:'monitoring',created_at:'2026-09-24T22:00:00Z',updated_at:'2026-09-24T23:30:00Z',incident_updates:[{status:'identified',created_at:'2026-09-24T22:00:00Z',body:'Codex errors identified'},{status:'monitoring',created_at:'2026-09-24T23:30:00Z',body:'Mitigation applied, monitoring Codex recovery'}]};
  const file=join(dir,'snapshot.json');
  await writeFile(file,JSON.stringify(snapshot({sources:[{name:'status',ok:true,at:'2026-09-25T00:00:00Z',body:JSON.stringify({incidents:[old,closed,monitoring]})}]})));
  const r=spawnSync(process.execPath,['--no-install','bin/tibo.mjs','forecast','--snapshot',file,'--no-ai'],{encoding:'utf8',timeout:10000,env:{...process.env,TIBO_CONFIG_FILE:join(dir,'absent.env'),TIBO_STATE_DIR:join(dir,'state'),TIBO_AI_FEATURES:''}});
  expect(r.status).toBe(0);expect(r.stderr).toBe('');
  expect(r.stdout).toMatch(/24h：\d+%/);expect(r.stdout).toMatch(/48h：\d+%/);
  expect(r.stdout).toContain('恢复观察中');expect(r.stdout).toContain('相关服务已恢复');
  expect(r.stdout).not.toContain('old-outage');expect(r.stdout).not.toContain('仍在处理中');
  expect(r.stdout).not.toContain('Investigating Codex errors');
 }finally{await rm(dir,{recursive:true,force:true});}
});
