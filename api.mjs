import express from 'express'
import cookieParser from 'cookie-parser'
import { auth } from './auth.mjs'
import { today } from './db.mjs'
import { slots } from './client/slots.js'

function dateError(day) {
  if (typeof day !== 'string' || !/^[1-9]\d{3}-\d\d-\d\d$/.test(day) ||
      Number.isNaN(Date.parse(day)) || new Date(day).toISOString().slice(0,10)!==day)
    return 'Please choose a valid date.'
  if (day > today()) return 'Date cannot be in the future.'
}

export function createApp(db) {
  const app = express()
  const api = express.Router()
  app.use('/api',express.json(),cookieParser(),api)
  auth(api,db)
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
    const args = [req.user.id, day, slot, value]
    const id = req.params.id
    try {
      const result = id
        ? await db.query('UPDATE readings SET day=$2,slot=$3,value=$4 WHERE user_id=$1 AND id=$5 RETURNING id',[...args,id])
        : await db.query('INSERT INTO readings(user_id,day,slot,value) VALUES ($1,$2,$3,$4) RETURNING id',args)
      if (!result.rows.length) return res.status(404).json({error:'Reading not found.'})
      res.status(id ? 200 : 201).json(result.rows[0])
    } catch (err) {
      if (err.code !== '23505') throw err
      const existing = await db.query('SELECT id FROM readings WHERE user_id=$1 AND day=$2',[req.user.id,day])
      const full = existing.rows.filter(row=>row.id!==Number(id)).length===4
      res.status(409).json({error:full ? 'You can add only 4 readings per day.' :
        'You already have a reading for '+slots[slot]+' on this date.'})
    }
  }
  api.post('/readings',save)
  api.put('/readings/:id',save)
  api.delete('/readings/:id',async (req,res)=>{
    const {rows} = await db.query('DELETE FROM readings WHERE user_id=$1 AND id=$2 RETURNING id',[req.user.id,req.params.id])
    if (!rows.length) return res.status(404).json({error:'Reading not found.'})
    res.json({})
  })
  api.get('/readings',async (req,res)=>{
    const day = req.query.date ?? today()
    if (dateError(day)) return res.status(400).json({error:dateError(day)})
    const first = day.slice(0,8)+'01'
    const previous = new Date(first)
    previous.setUTCDate(0)
    const end = previous.toISOString().slice(0,10)
    const start = end.slice(0,8)+'01'
    const {rows} = await db.query(`
      SELECT id, to_char(day,'YYYY-MM-DD') AS day, slot, value
      FROM readings WHERE user_id=$1 AND day BETWEEN $2 AND $3 ORDER BY day, slot
    `,[req.user.id,start,day])
    function summary(from,to) {
      const values = rows.filter(r=>r.day>=from && r.day<=to).map(r=>r.value)
      const count = values.length
      return {from,to,count,high:count ? Math.max(...values) : null,
        low:count ? Math.min(...values) : null,
        average:count ? (values.reduce((a,b)=>a+b,0)/count).toFixed(1) : null}
    }
    res.json({day,today:today(),readings:rows.filter(r=>r.day===day),
      reports:[summary(day,day),summary(first,day),summary(start,end)]})
  })
  app.use(express.static('dist'))
  app.use((err,req,res,next)=>{
    if (err.status===400) return res.status(400).json({error:'Invalid request.'})
    console.error(err.code || err.name)
    res.status(500).json({error:'Unable to complete the request.'})
  })
  return app
}
