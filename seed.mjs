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
  // Never grant a demo doctor access to a pre-existing account.
  const doctorEmail = 'doctor@example.com'
  const patientEmail = 'patient@example.com'
  if (!await db.user.count({where:{email:{in:[doctorEmail,patientEmail]}}})) {
    const doctorHash = await bcrypt.hash('DoctorDemo26',12)
    const patientHash = await bcrypt.hash('PatientDemo26',12)
    await db.$transaction(async tx=>{
      const patient = await tx.user.create({data:{
        name:'Asha',email:patientEmail,passwordHash:patientHash,readings:{createMany:{data:readings}}
      }})
      await tx.user.create({data:{
        name:'Dr Rao',role:'doctor',email:doctorEmail,passwordHash:doctorHash,
        patients:{create:{patientId:patient.id}}
      }})
    })
  }
  console.log('Demo seed complete. Existing accounts are unchanged.')
} finally {
  if (db.close) await db.close()
  else await db.$disconnect()
}
