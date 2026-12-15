import {connect,today} from './db.mjs'
import bcrypt from 'bcrypt'

const db = await connect()
try {
  const {rows} = await db.query("INSERT INTO users(name,email,password_hash) VALUES ('Maya','demo@example.com',$1) ON CONFLICT DO NOTHING RETURNING id",[await bcrypt.hash('SweetyDemo26',12)])
  if (rows.length) {
    for (let i=0;i<42;i++) {
      const date = new Date(today())
      date.setUTCDate(date.getUTCDate()-i)
      for (const [slot,base] of [96,128,137,119].entries()) {
        if (!i && slot===3) continue
        await db.query('INSERT INTO readings(user_id,day,slot,value) VALUES ($1,$2,$3,$4)',
          [rows[0].id,date.toISOString().slice(0,10),slot,base+((i*7+slot*3)%17)-6])
      }
    }
    console.log('Created demo account.')
  } else console.log('Demo email already exists. No changes made.')
} finally {
  if (db.close) await db.close()
  else await db.end()
}
