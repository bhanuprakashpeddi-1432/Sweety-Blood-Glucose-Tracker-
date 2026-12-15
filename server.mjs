import { connect } from './db.mjs'
import { createApp } from './api.mjs'
import { reportCache } from './cache.mjs'
import { startReminders } from './reminders.mjs'

const port = Number(process.env.PORT || 3000)
const host = process.env.HOST || '127.0.0.1'
const db = await connect()
const url = process.env.REDIS_URL
createApp(db,reportCache(url)).listen(port,host,()=>console.log('Sweety at http://'+host+':'+port))
if (url) startReminders(db,url).scheduled.catch(()=>console.warn('Could not schedule daily reminders.'))
