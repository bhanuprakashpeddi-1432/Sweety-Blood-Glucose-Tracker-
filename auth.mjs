import bcrypt from 'bcrypt'
import jwt from 'jsonwebtoken'
import { randomBytes } from 'node:crypto'

const secret = process.env.JWT_SECRET || randomBytes(32)
const options = {httpOnly:true, sameSite:'strict', secure:process.env.NODE_ENV === 'production'}

export function auth(api, db) {
  api.post(['/register','/login'], async (req,res) => {
    const {name, email, password} = req.body || {}
    if (typeof email !== 'string' || !/^\S+@\S+\.\S+$/.test(email.trim()) ||
        typeof password !== 'string' || password.length < 8 || Buffer.byteLength(password)>72)
      return res.status(400).json({error:'Enter a valid email and a password of at least 8 characters (maximum 72 bytes).'})
    const address = email.trim().toLowerCase()
    let user
    if (req.path === '/register') {
      if (typeof name !== 'string' || !name.trim())
        return res.status(400).json({error:'Please enter your name.'})
      const hash = await bcrypt.hash(password, 12)
      user = (await db.query('INSERT INTO users(name,email,password_hash) VALUES ($1,$2,$3) ON CONFLICT DO NOTHING RETURNING id,name',[name.trim(),address,hash])).rows[0]
      if (!user) return res.status(409).json({error:'This email is already registered.'})
    } else {
      user = (await db.query('SELECT * FROM users WHERE email=$1',[address])).rows[0]
      if (!user || !await bcrypt.compare(password,user.password_hash))
        return res.status(401).json({error:'Incorrect email or password.'})
    }
    res.cookie('session',jwt.sign({id:user.id},secret,{expiresIn:'1d'}),options).json({name:user.name})
  })
  api.post('/logout',(_,res)=>res.clearCookie('session',options).json({}))
  api.use(async (req,res,next)=>{
    let id
    try { id = jwt.verify(req.cookies.session,secret).id } catch {}
    const user = id && (await db.query('SELECT id,name FROM users WHERE id=$1',[id])).rows[0]
    if (!user) return res.status(401).json({error:'Please sign in again.'})
    req.user = user
    next()
  })
  api.get('/me',(req,res)=>res.json(req.user))
}
