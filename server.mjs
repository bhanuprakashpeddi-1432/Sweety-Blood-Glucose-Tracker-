import { connect } from './db.mjs'
import { createApp } from './api.mjs'

const port = Number(process.env.PORT || 3000)
const host = process.env.HOST || '127.0.0.1'
createApp(await connect()).listen(port,host,()=>console.log('Sweety at http://'+host+':'+port))
