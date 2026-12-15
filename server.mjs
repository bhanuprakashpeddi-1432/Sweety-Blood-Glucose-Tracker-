import { connect } from './db.mjs'
import { createApp } from './api.mjs'

const port = Number(process.env.PORT || 3000)
createApp(await connect()).listen(port,'127.0.0.1',()=>console.log('Sweety at http://127.0.0.1:'+port))
