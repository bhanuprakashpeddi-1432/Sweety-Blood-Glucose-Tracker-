import { cachedReport } from './cache.mjs'
import express from 'express'
import cookieParser from 'cookie-parser'
import { resolve } from 'node:path'
import { auth } from './auth.mjs'
import { today } from './db.mjs'
import { slots } from './client/slots.js'

function dateError(day) {
  if (typeof day !== 'string' || !/^[1-9]\d{3}-\d\d-\d\d$/.test(day) ||
      Number.isNaN(Date.parse(day)) || new Date(day).toISOString().slice(0,10)!==day)
    return 'Please choose a valid date.'
  if (day > today()) return 'Date cannot be in the future.'
}

export function createApp(db,cache=null) {
  const app = express()
  const api = express.Router()
  app.use('/api',(_req,res,next)=>{
    res.set('Cache-Control','no-store')
    next()
  },express.json(),cookieParser(),api)
  auth(api,db)
  api.get('/me/doctors',async (req,res)=>{
    if (req.user.role !== 'patient') return res.status(403).json({error:'Patient account required.'})
    const doctors = await db.user.findMany({
      where:{role:'doctor',patients:{some:{patientId:req.user.id}}},
      select:{name:true,email:true},
      orderBy:[{name:'asc'},{email:'asc'}]
    })
    res.json({doctors})
  })
  api.use('/readings',(req,res,next)=>{
    if (req.user.role !== 'patient') return res.status(403).json({error:'Patient account required.'})
    next()
  })
  api.use('/patients',(req,res,next)=>{
    if (req.user.role !== 'doctor') return res.status(403).json({error:'Doctor account required.'})
    next()
  })
  const assignedTo = doctorId=>({role:'patient',doctors:{some:{doctorId}}})
  api.get('/patients',async (req,res)=>{
    const patients = await db.user.findMany({
      where:assignedTo(req.user.id),select:{id:true,name:true},orderBy:[{name:'asc'},{id:'asc'}]
    })
    res.json({patients})
  })
  api.get('/patients/:patientId/reports',async (req,res)=>{
    const id = req.params.patientId
    if (!/^[1-9]\d*$/.test(id) || Number(id)>2147483647)
      return res.status(400).json({error:'Invalid patient ID.'})
    const patient = await db.user.findFirst({
      where:{id:Number(id),...assignedTo(req.user.id)},select:{id:true,reportVersion:true}
    })
    if (!patient) return res.status(404).json({error:'Assigned patient not found.'})
    const day = req.query.date ?? today()
    if (dateError(day)) return res.status(400).json({error:dateError(day)})
    const report = await cachedReport(cache,patient,day,()=>buildReport(db,patient.id,day))
    res.json({...report,today:today()})
  })
  api.param('id',(req,res,next,id)=>{
    if (!/^[1-9]\d*$/.test(id) || Number(id)>2147483647)
      return res.status(400).json({error:'Invalid reading ID.'})
    next()
  })

  async function save(req,res) {
    const {day,slot,value} = req.body || {}
    const invalid = error => res.status(400).json({error})
    if (dateError(day)) return invalid(dateError(day))
    if (!Number.isInteger(slot) || !slots[slot]) return invalid('Choose a time slot.')
    if (value == null || value === '') return invalid('Please enter a glucose value.')
    if (!Number.isInteger(value) || value<40 || value>600)
      return invalid('Enter a whole number between 40 and 600 mg/dl.')
    const userId = req.user.id
    const id = Number(req.params.id)
    const data = {day:new Date(day),slot,value}
    try {
      const select = {id:true}
      const result = id
        ? await db.reading.update({where:{id,userId},data,select})
        : await db.reading.create({data:{...data,userId},select})
      res.status(id ? 200 : 201).json(result)
    } catch (err) {
      if (err.code === 'P2025') return res.status(404).json({error:'Reading not found.'})
      if (err.code !== 'P2002') throw err
      const full = await db.reading.count({
        where:{userId, day:data.day, ...(id ? {id:{not:id}} : {})}
      }) === 4
      res.status(409).json({error:full ? 'You can add only 4 readings per day.' :
        'You already have a reading for '+slots[slot]+' on this date.'})
    }
  }
  api.post('/readings',save)
  api.put('/readings/:id',save)
  api.delete('/readings/:id',async (req,res)=>{
    const {count} = await db.reading.deleteMany({where:{userId:req.user.id,id:Number(req.params.id)}})
    if (!count) return res.status(404).json({error:'Reading not found.'})
    res.json({})
  })
  api.get('/readings',async (req,res)=>{
    const day = req.query.date ?? today()
    if (dateError(day)) return res.status(400).json({error:dateError(day)})
    if (req.query.page !== undefined || req.query.limit !== undefined) {
      const {page='1',limit='20'} = req.query
      const positive = n=>typeof n==='string' && /^[1-9]\d*$/.test(n)
      if (!positive(page) || !positive(limit) || Number(limit)>100 || (page-1)*limit>2147483647)
        return res.status(400).json({error:'Use a positive page number and a limit from 1 to 100.'})
      const where = {userId:req.user.id}
      if (req.query.date) where.day = new Date(day)
      const [total,records] = await db.$transaction([
        db.reading.count({where}),
        db.reading.findMany({
          where,skip:(page-1)*limit,take:Number(limit),
          orderBy:[{day:'desc'},{slot:'desc'}],
          select:{id:true,day:true,slot:true,value:true}
        })
      ])
      return res.json({
        page:Number(page),limit:Number(limit),total,totalPages:Math.ceil(total/limit),
        readings:records.map(row=>({...row,day:row.day.toISOString().slice(0,10)}))
      })
    }
    const report = await cachedReport(cache,req.user,day,()=>buildReport(db,req.user.id,day))
    res.json({...report,today:today()})
  })
  app.use(express.static('dist'))
  app.get(['/login','/register','/dashboard'],(_,res)=>res.sendFile(resolve('dist/index.html')))
  app.use((err,req,res,next)=>{
    if (err.status===400) return res.status(400).json({error:'Invalid request.'})
    console.error(err.code || err.name)
    res.status(500).json({error:'Unable to complete the request.'})
  })
  return app
}

async function buildReport(db,userId,day) {
  const first = day.slice(0,8)+'01'
  const previous = new Date(first)
  previous.setUTCDate(0)
  const end = previous.toISOString().slice(0,10)
  const start = end.slice(0,8)+'01'
  const records = await db.reading.findMany({
    where:{userId,day:{gte:new Date(start),lte:new Date(day)}},
    orderBy:[{day:'asc'},{slot:'asc'}],
    select:{id:true,day:true,slot:true,value:true}
  })
  const rows = records.map(row=>({...row,day:row.day.toISOString().slice(0,10)}))
  function summary(from,to) {
    const values = rows.filter(r=>r.day>=from && r.day<=to).map(r=>r.value)
    const count = values.length
    const daily = new Map()
    for (const row of rows) {
      if (row.day < from || row.day > to) continue
      const bucket = daily.get(row.day) ?? []
      bucket.push(row.value)
      daily.set(row.day,bucket)
    }
    const trend = Array.from(daily,([day,items])=>({
      day, average:(items.reduce((a,b)=>a+b,0)/items.length).toFixed(1)
    }))
    return {from,to,count,trend,high:count ? Math.max(...values) : null,
      low:count ? Math.min(...values) : null,
      average:count ? (values.reduce((a,b)=>a+b,0)/count).toFixed(1) : null}
  }
  return {day,readings:rows.filter(r=>r.day===day),
    reports:[summary(day,day),summary(first,day),summary(start,end)]}
}
