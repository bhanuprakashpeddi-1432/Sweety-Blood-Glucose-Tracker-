import test from 'node:test'
import assert from 'node:assert/strict'
import request from 'supertest'
import {connect} from './db.mjs'
import {createApp} from './api.mjs'

test('Sweety API',async t=>{
  const db = await connect(true)
  t.after(()=>db.close())
  const app = createApp(db)
  const a = request.agent(app), b = request.agent(app)
  const credentials = {name:'Test',email:'a@example.org',password:'testpassword'}
  const path = '/api/readings'
  const reading = {day:'2024-01-15',slot:0,value:100}
  const add = data=>a.post(path).send({...reading,...data})
  const report = path+'?date='+reading.day
  await t.test('private sessions and hashed passwords',async()=>{
    await a.get(path).expect(401)
    await a.post('/api/register').send(credentials).expect(200)
    assert.match((await db.query('SELECT password_hash FROM users')).rows[0].password_hash,/^\$2/)
    await a.post('/api/logout').expect(200)
    await a.post('/api/login').send({...credentials,password:'badpassword'}).expect(401)
    await a.post('/api/login').send(credentials).expect(200)
    await b.post('/api/register').send({...credentials,email:'b@example.org'}).expect(200)
  })
  await t.test('invalid inputs',async()=>{
    for (const value of [null,39,601,41.1,'50']) await add({value}).expect(400)
    for (const day of ['2999-01-01','2024-02-31','']) await add({day}).expect(400)
    await add({slot:4}).expect(400)
  })
  const {body:{id}} = await add({}).expect(201)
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
  await t.test('four slots and deletion',async()=>{
    await add({slot:2}).expect(201)
    await add({slot:3}).expect(201)
    assert.match((await add({}).expect(409)).body.error,/only 4/)
    await a.delete(path+'/'+id).expect(200)
    assert.equal((await a.get(report)).body.readings.length,3)
  })
})
