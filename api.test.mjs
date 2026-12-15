import test from 'node:test'
import assert from 'node:assert/strict'
import request from 'supertest'
import {connect} from './db.mjs'
import {createApp} from './api.mjs'
import {reportCache} from './cache.mjs'
import {once} from 'node:events'
import {logReminders,startReminders} from './reminders.mjs'
import {today} from './db.mjs'
import {randomUUID} from 'node:crypto'

test('Sweety API',async t=>{
  const db = await connect(true)
  t.after(()=>db.close())
  const redis = reportCache(process.env.TEST_REDIS_URL)
  if (redis) {
    t.after(()=>redis.disconnect())
    await once(redis,'ready',{signal:AbortSignal.timeout(5000)})
  }
  const store = redis || new Map()
  let hits = 0
  const cache = {
    status:'ready',
    async get(key) {
      const value = await store.get(key)
      if (value) hits++
      return value
    },
    set:(...args)=>store.set(...args)
  }
  const app = createApp(db,cache)
  const a = request.agent(app), b = request.agent(app)
  const credentials = {name:'Test',email:'a@example.org',password:'testpassword'}
  const path = '/api/readings'
  const reading = {day:'2024-01-15',slot:0,value:100}
  const add = data=>a.post(path).send({...reading,...data})
  const report = path+'?date='+reading.day
  await t.test('private sessions and hashed passwords',async()=>{
    await a.get(path).expect(401)
    await a.get(path).set('Cookie','session=invalid').expect(401)
    await a.post(path).send(reading).expect(401)
    await a.put(path+'/1').send(reading).expect(401)
    await a.delete(path+'/1').expect(401)
    const session = await a.post('/api/register').send(credentials).expect(200)
    assert.match(session.headers['set-cookie'][0],/HttpOnly.*SameSite=Strict/)
    await a.get(path).expect('Cache-Control','no-store')
    assert.match((await db.user.findFirstOrThrow()).passwordHash,/^\$2/)
    await a.post('/api/logout').expect(200)
    await a.post('/api/login').send({...credentials,password:'badpassword'}).expect(401)
    await a.post('/api/login').send(credentials).expect(200)
    const registration = await b.post('/api/register').send({...credentials,email:'b@example.org',role:'doctor'}).expect(200)
    assert.equal(registration.body.role,'patient')
  })
  await t.test('invalid inputs',async()=>{
    await a.post(path).send({day:reading.day,slot:0}).expect(400,{error:'Please enter a glucose value.'})
    await a.get(path+'?date=2024-02-30').expect(400)
    await a.get(path+'?date=2999-01-01').expect(400)
    for (const value of [null,39,601,41.1,'50']) await add({value}).expect(400)
    for (const day of ['2999-01-01','2024-02-31','']) await add({day}).expect(400)
    await add({slot:4}).expect(400)
  })
  const {body:{id}} = await add({}).expect(201)
  await t.test('cached reports refresh on create, move and delete, including offline writes',async()=>{
    const view = async()=> (await a.get(report).expect(200)).body.reports[0].count
    assert.equal(await view(),1)
    const before = hits
    assert.equal(await view(),1)
    assert.equal(hits,before+1)
    const extra = (await add({slot:3}).expect(201)).body.id
    assert.equal(await view(),2)
    cache.status = 'offline'
    await a.put(path+'/'+extra).send({...reading,day:'2024-01-14'}).expect(200)
    cache.status = 'ready'
    assert.equal(await view(),1)
    assert.equal((await a.get(report)).body.reports[1].count,2)
    await a.delete(path+'/'+extra).expect(200)
    assert.equal((await a.get(report)).body.reports[1].count,1)
  })
  await t.test('ownership and updates',async()=>{
    assert.equal((await b.get(report)).body.readings.length,0)
    await b.put(path+'/'+id).send(reading).expect(404)
    await b.delete(path+'/'+id).expect(404)
    await a.put(path+'/'+id).send({...reading,value:101}).expect(200)
    await add({}).expect(409)
  })
  await t.test('inclusive reports and year rollover',async()=>{
    await add({day:'2023-12-31',value:600}).expect(201)
    await add({day:'2024-01-01',value:40}).expect(201)
    await add({day:'2024-01-16'}).expect(201)
    await add({slot:1,value:102}).expect(201)
    const {reports} = (await a.get(report).expect(200)).body
    assert.deepEqual(reports.map(r=>[r.count,r.average]),[[2,'101.5'],[3,'81.0'],[1,'600.0']])
    assert.equal(reports[1].low,40)
    assert.equal(reports[0].high,102)
    assert.equal(reports[2].from,'2023-12-01')
  })
  await t.test('another account sees empty summaries and can use the same slot',async()=>{
    const {reports} = (await b.get(report).expect(200)).body
    assert.equal(reports.length,3)
    for (const r of reports) {
      assert.deepEqual(r.trend,[])
      assert.deepEqual([r.count,r.low,r.high,r.average],[0,null,null,null])
    }
    await b.post(path).send({...reading,value:500}).expect(201)
    const own = (await a.get(report).expect(200)).body
    assert.deepEqual(own.readings.map(r=>[r.slot,r.value]),[[0,101],[1,102]])
    assert.equal(own.reports[1].high,102)
    assert.deepEqual(own.reports[1].trend.at(-1),{day:reading.day,average:'101.5'})
  })
  await t.test('edits reject invalid values and occupied slots without changing the reading',async()=>{
    await a.put(path+'/'+id).send({...reading,value:601}).expect(400)
    await a.put(path+'/'+id).send({...reading,slot:1}).expect(409)
    assert.equal((await a.get(report)).body.readings[0].value,101)
  })
  await t.test('previous month includes leap day and excludes adjacent dates',async()=>{
    await add({day:'2024-02-01',value:91}).expect(201)
    await add({day:'2024-02-29',value:112}).expect(201)
    await add({day:'2024-03-01',value:500}).expect(201)
    const {reports} = (await a.get(path+'?date=2024-03-01').expect(200)).body
    assert.deepEqual(reports[2],{from:'2024-02-01',to:'2024-02-29',count:2,low:91,high:112,average:'101.5',
      trend:[{day:'2024-02-01',average:'91.0'},{day:'2024-02-29',average:'112.0'}]})
  })
  await t.test('four slots and deletion',async()=>{
    await add({slot:2}).expect(201)
    await add({slot:3}).expect(201)
    assert.match((await add({}).expect(409)).body.error,/only 4/)
    await a.delete(path+'/'+id).expect(200)
    assert.equal((await a.get(report)).body.readings.length,3)
  })
  await t.test('history is newest first, scoped to the user and optionally filtered by day',async()=>{
    const first = (await a.get(path+'?page=1&limit=2').expect(200)).body
    assert.deepEqual(first.readings.map(r=>r.day),['2024-03-01','2024-02-29'])
    const second = (await a.get(report+'&page=2&limit=2').expect(200)).body
    assert.equal(second.total,3)
    assert.equal(second.totalPages,2)
    assert.deepEqual(second.readings.map(r=>r.slot),[1])
    assert.equal((await b.get(path+'?page=1')).body.total,1)
    assert.deepEqual((await a.get(path+'?page=99')).body.readings,[])
    for (const q of ['page=0','page=-2','limit=101','limit=1.5','page=1&page=2'])
      await a.get(path+'?'+q).expect(400)
  })
  await t.test('reminders include zero and partial days and exclude completed days',async()=>{
    const logs = []
    const log = (_,row)=>logs.push(row)
    assert.equal(await logReminders(db,today(),log),2)
    for (let slot=0;slot<4;slot++) await add({slot,day:today()}).expect(201)
    await b.post(path).send({...reading,day:today()}).expect(201)
    logs.length = 0
    if (redis) {
      const jobs = startReminders(db,process.env.TEST_REDIS_URL,{name:'test-'+randomUUID(),log})
      try {
        await jobs.scheduled
        assert.equal((await jobs.queue.getJobScheduler('daily-journal')).pattern,'0 20 * * *')
        const done = once(jobs.worker,'completed',{signal:AbortSignal.timeout(10000)})
        await jobs.queue.add('manual',{}, {removeOnComplete:true})
        await done
        await jobs.queue.removeJobScheduler('daily-journal')
      } finally { await jobs.close() }
    } else await logReminders(db,today(),log)
    assert.deepEqual(logs,[{userId:(await b.get('/api/me')).body.id,day:today()}])
  })
  await t.test('only assigned doctors can read reports and revocation takes effect before cache lookup',async()=>{
    const doctor = request.agent(app)
    const user = await db.user.findUnique({where:{email:credentials.email}})
    const other = (await b.get('/api/me')).body.id
    const email = 'doctor@example.org'
    const account = await db.user.create({data:{
      email,name:'Doctor',passwordHash:user.passwordHash,role:'doctor',
      patients:{create:{patientId:user.id}}
    }})
    await doctor.post('/api/login').send({email,password:credentials.password}).expect(200)
    const directory = '/api/me/doctors'
    await request(app).get(directory).expect(401)
    await doctor.get(directory).expect(403)
    await b.get(directory+'?patientId='+user.id).expect(200,{doctors:[]})
    await a.get(directory).expect(200,{doctors:[{name:'Doctor',email}]})
    const second = await db.user.create({data:{
      name:'Avery',email:'avery@example.org',role:'doctor',passwordHash:user.passwordHash,
      patients:{create:{patientId:user.id}}
    }})
    await a.get(directory).expect(200,{doctors:[{name:'Avery',email:second.email},{name:'Doctor',email}]})
    await db.assignment.deleteMany({where:{doctorId:second.id}})
    const route = '/api/patients/'+user.id+'/reports?date='+reading.day
    await a.get('/api/patients').expect(403)
    await b.get(route).expect(403)
    await doctor.get('/api/patients').expect(200,{patients:[{id:user.id,name:user.name}]})
    await doctor.get('/api/patients/'+other+'/reports').expect(404)
    const own = (await a.get(report)).body
    await doctor.get(route).expect(200,own)
    await doctor.post(path).send(reading).expect(403)
    await doctor.put(path+'/'+own.readings[0].id).send(reading).expect(403)
    await doctor.delete(path+'/'+own.readings[0].id).expect(403)
    await db.assignment.deleteMany({where:{doctorId:account.id}})
    await a.get(directory).expect(200,{doctors:[]})
    await doctor.get(route).expect(404)
    await doctor.get('/api/patients').expect(200,{patients:[]})
    assert.equal(await logReminders(db,today(),()=>{}),1)
  })
})
