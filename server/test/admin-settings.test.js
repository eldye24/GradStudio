import assert from 'node:assert/strict';
import {test} from 'node:test';
import request from 'supertest';
import {setup} from '../test-support/g8.js';
import {createApp} from '../src/app.js';
test('S1 S4 G11 atomic persistent studio settings',async t=>{
 const {app,auth,pool,config}=await setup(t);
 const api=(m,b,r='superadmin',target=app)=>{const q=auth(request(target)[m]('/api/admin/settings'),r);return b===undefined?q:q.send(b);};
 const old=(await api('get').expect(200)).body.settings;
 await api('get',undefined,'thao').expect(200);
 for(const r of ['linh','tuan',null])await api('get',undefined,r).expect(r===null?401:403);
 const body={weekdayHours:{openTime:'09:00',closeTime:'18:00'},weekendHours:{openTime:'10:00',closeTime:'17:00'},reminderHoursBefore:1};
 await api('put',body,'thao').expect(403);
 const rows=async table=>(await pool.query(`SELECT to_jsonb(t) AS row FROM gradstudio.${table} t ORDER BY to_jsonb(t)::text`)).rows;
 const tables=['bookings','resource_intervals','reminders','staff_tasks'];const before=await Promise.all(tables.map(rows));
 for(const n of [0,169,1.5,'24',null])await api('put',{...body,reminderHoursBefore:n}).expect(400);
 for(const hours of [{},{openTime:'24:00',closeTime:'20:00'},{openTime:'18:00',closeTime:'08:00'},null])await api('put',{...body,weekdayHours:hours}).expect(400);
 assert.deepEqual((await api('get').expect(200)).body.settings,old);
 for(const n of [1,168]){const saved=(await api('put',{...body,reminderHoursBefore:n}).expect(200)).body.settings;assert.equal(saved.reminderHoursBefore,n);assert.deepEqual(saved.weekdayHours,body.weekdayHours);}
 assert.deepEqual(await Promise.all(tables.map(rows)),before);
 const fresh=createApp({pool,config});assert.equal((await api('get',undefined,'superadmin',fresh).expect(200)).body.settings.reminderHoursBefore,168);
 const other={weekdayHours:{openTime:'07:00',closeTime:'19:00'},weekendHours:{openTime:'06:00',closeTime:'16:00'},reminderHoursBefore:36};
 await Promise.all([api('put',body).expect(200),api('put',other).expect(200)]);
 const {updatedAt,...final}=(await api('get').expect(200)).body.settings;assert.ok(updatedAt);assert.ok([body,other].some(b=>JSON.stringify(b)===JSON.stringify(final)));
});
