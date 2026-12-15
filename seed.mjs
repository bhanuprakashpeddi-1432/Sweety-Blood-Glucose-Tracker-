import {connect,today} from './db.mjs'
import bcrypt from 'bcrypt'

const db = await connect()
try {
  const readings = []
  const anchor = today()
  for (let i=0;i<42;i++) {
    const day = new Date(anchor)
    day.setUTCDate(day.getUTCDate()-i)
    for (const [slot,base] of [96,128,137,119].entries()) {
      if (!i && slot===3) continue
      readings.push({day,slot,value:base+((i*7+slot*3)%17)-6})
    }
  }
  await db.user.upsert({
    where:{email:'demo@example.com'},
    update:{},
    create:{
      email:'demo@example.com',name:'Maya',
      passwordHash:await bcrypt.hash('SweetyDemo26',12),
      readings:{createMany:{data:readings}}
    }
  })
  console.log('Demo seed complete. Existing accounts are unchanged.')
} finally {
  if (db.close) await db.close()
  else await db.$disconnect()
}
