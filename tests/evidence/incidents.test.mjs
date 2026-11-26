import {test,expect} from 'bun:test';
import {incident_timeline,recent_incident_QMARK_,latest_incidents} from '../../dist/src/evidence/incidents.mjs';
import {documents_from} from '../../dist/src/evidence/research.mjs';
const now='2026-09-25T00:00:00Z';
const row=(status,at,body='Codex request errors')=>({status,created_at:at,body});
const item={id:'fixture',name:'Codex request errors',created_at:'2026-09-24T20:00:00Z',updated_at:'2026-09-24T23:00:00Z',status:'resolved',resolved_at:'2026-09-24T23:00:00Z',incident_updates:[row('investigating','2026-09-24T20:00:00Z')]};
test('official resolved state closes incomplete updates without retaining investigating text',()=>{
 const t=incident_timeline(item,now);
 expect(t).toMatchObject({status:'resolved',at:'2026-09-24T23:00:00.000Z',resolvedAt:'2026-09-24T23:00:00.000Z',updates:[],timeGrade:'state-transition'});
 const docs=documents_from({now,sources:[{name:'status',ok:true,at:now,body:JSON.stringify({incidents:[item]})}]});
 expect(docs[0].status).toBe('resolved');expect(docs[0].text).not.toContain('investigating');
});
test('resolved without a recovery timestamp never manufactures a recent recovery from metadata',()=>{
 const old={...item,status:'postmortem',created_at:'2026-09-01T00:00:00Z',updated_at:now,resolved_at:null,incident_updates:[row('investigating','2026-09-01T00:00:00Z')]};
 const t=incident_timeline(old,now);expect(t).toMatchObject({status:'resolved',resolvedAt:null,at:'2026-09-01T00:00:00.000Z',timeGrade:'status-only'});
 expect(documents_from({now,sources:[{name:'status',ok:true,at:now,body:JSON.stringify({incidents:[old]})}]})).toEqual([]);
});
test('historical snapshots ignore future resolution and future metadata; repeated closure keeps its first transition',()=>{
 const future={...item,updated_at:'2026-09-27T00:00:00Z',resolved_at:'2026-09-27T00:00:00Z',incident_updates:[...item.incident_updates,row('resolved','2026-09-27T00:00:00Z')]};
 expect(incident_timeline(future,now)).toMatchObject({status:'investigating',resolvedAt:null});
 const repeated={...item,incident_updates:[...item.incident_updates,row('resolved','2026-09-24T22:00:00Z'),row('postmortem','2026-09-24T23:00:00Z')]};
 expect(incident_timeline(repeated,now)).toMatchObject({at:'2026-09-24T22:00:00.000Z',resolvedAt:'2026-09-24T22:00:00.000Z'});
});
test('an explicit official reopen starts a new lifecycle and clears the earlier resolution',()=>{
 const reopened={...item,status:'monitoring',monitoring_at:'2026-09-24T23:30:00Z',updated_at:'2026-09-24T23:30:00Z',incident_updates:[...item.incident_updates,row('resolved','2026-09-24T22:00:00Z')]};
 expect(incident_timeline(reopened,now)).toMatchObject({status:'monitoring',at:'2026-09-24T23:30:00.000Z',resolvedAt:null});
});
test('fetching an old or future active state does not make it current forecast evidence',()=>{
 const doc={status:'monitoring',at:'2026-09-23T00:00:00Z',collectedAt:now};
 expect(recent_incident_QMARK_(doc,now)).toBe(true);
 expect(recent_incident_QMARK_({...doc,at:'2026-09-22T23:59:59.999Z'},now)).toBe(false);
 expect(recent_incident_QMARK_({...doc,collectedAt:'2026-09-25T00:00:01Z'},now)).toBe(false);
 expect(recent_incident_QMARK_({...doc,collectedAt:null},now)).toBeFalsy();
});
test('newer closure supersedes stale AI copies regardless of order or a later fetch time',()=>{
 const active={type:'incident',url:'https://status.openai.com/incidents/fixture',at:'2026-09-24T20:00:00Z',status:'identified',metadataUpdatedAt:'2026-09-24T20:00:00Z',collectedAt:now};
 const closed={...active,at:'2026-09-24T23:00:00Z',status:'resolved',metadataUpdatedAt:'2026-09-24T23:00:00Z'};
 expect(latest_incidents([active,closed],now)).toEqual([closed]);expect(latest_incidents([closed,active],now)).toEqual([closed]);
});
