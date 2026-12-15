import {Queue, Worker} from 'bullmq'
import Redis from 'ioredis'
import {today} from './db.mjs'

export async function logReminders(db, day=today(), log=console.log) {
  const users = await db.user.findMany({
    where:{role:'patient'},
    select:{id:true,_count:{select:{readings:{where:{day:new Date(day)}}}}}
  })
  let count = 0
  for (const user of users) {
    if (user._count.readings >= 4) continue
    log('Daily journal reminder', {day,userId:user.id})
    count++
  }
  return count
}

export function startReminders(db,url,{name='sweety-reminders',log}={}) {
  const connection = new Redis(url,{maxRetriesPerRequest:null})
  const queue = new Queue(name,{connection})
  const worker = new Worker(name,()=>logReminders(db,today(),log),{connection})
  let reported = false
  function unavailable() {
    if (!reported) console.warn('Reminder queue unavailable. Retrying Redis connection.')
    reported = true
  }
  for (const source of [connection,queue,worker]) source.on('error',unavailable)
  connection.on('ready',()=>{reported=false})
  worker.on('failed',()=>console.warn('Daily reminder job failed.'))
  const scheduled = queue.upsertJobScheduler('daily-journal',{
    pattern:'0 20 * * *',tz:process.env.TZ
  },{name:'daily-check',opts:{removeOnComplete:7,removeOnFail:7}})
  return {queue,worker,scheduled,async close(){
    await worker.close()
    await queue.close()
    connection.disconnect()
  }}
}
