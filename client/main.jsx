import React, {useEffect, useState, useRef} from 'react'
import {createRoot} from 'react-dom/client'
import {Droplet, LogOut, Pencil, Trash2, Plus, Sunrise, Coffee, Sun, Moon, Activity, ArrowUpRight, ArrowDownRight, ListChecks} from 'lucide-react'
import {slots} from './slots'
import {Trend} from './Trend'
import './style.css'

async function api(path,method='GET',body) {
  const res = await fetch('/api/'+path,{method,headers:{'Content-Type':'application/json'},body:JSON.stringify(body)})
  const data = await res.json()
  if (!res.ok) {
    if (res.status===401 && path.startsWith('readings')) location.reload()
    throw Error(data.error)
  }
  return data
}
const logo = <strong className="brand"><Droplet fill="currentColor"/>Sweety</strong>
function Login({onLogin}) {
  const signup = location.pathname==='/register'
  const [error,fail] = useState('')
  async function submit(e) {
    e.preventDefault()
    try {onLogin(await api(signup?'register':'login','POST',Object.fromEntries(new FormData(e.target))))}
    catch(err){fail(err.message)}
  }
  return <main className="login"><form onSubmit={submit}>{logo}
    <h1>{signup?'Create an account':'Welcome back'}</h1>
    <p>{signup?'Start tracking your blood glucose.':'Sign in to your glucose tracker.'}</p>
    {signup && <label>Name<input required name="name"/></label>}
    <label>Email<input required name="email" type="email"/></label>
    <label>Password<input required name="password" type="password" minLength="8" placeholder="At least 8 characters"/></label>
    <p role="alert">{error}</p><button>{signup?'Create account':'Sign in'}</button>
    <a className="text" href={signup?'/login':'/register'}>{signup?'Have an account? Sign in':'New to Sweety? Sign up'}</a>
  </form></main>
}
function Editor({item,close,refresh}) {
  const ref = useRef()
  const [error,fail] = useState('')
  const [busy,setBusy] = useState(false)
  useEffect(()=>{ref.current.showModal()},[])
  async function save(e) {
    e.preventDefault()
    const {day,value,slot} = Object.fromEntries(new FormData(e.target))
    setBusy(true)
    try {
      await api(item.id?'readings/'+item.id:'readings',item.id?'PUT':'POST',{day,slot:Number(slot),value:value.trim()?Number(value):null})
      close()
      refresh(day)
    } catch(err){fail(err.message);setBusy(false)}
  }
  return <dialog ref={ref} onCancel={close}><form onSubmit={save}>
    <h2>{item.id?'Edit':'Add'} reading</h2>
    <label>Date<input name="day" type="date" defaultValue={item.day}/></label>
    <label>Time slot<select name="slot" defaultValue={item.slot}>{slots.map((s,i)=><option key={s} value={i}>{s}</option>)}</select></label>
    <label>Glucose (mg/dl)<input autoFocus type="number" step="any" inputMode="decimal" name="value" placeholder="40–600" defaultValue={item.value}/></label>
    <p role="alert">{error}</p>
    <div className="row"><button type="button" className="text" onClick={close}>Cancel</button><button disabled={busy}>Save reading</button></div>
  </form></dialog>
}
const format = day=>new Date(day+'T12:00:00').toLocaleDateString('en-GB',{day:'numeric',month:'short',year:'numeric'})
const icons = [Sunrise,Coffee,Sun,Moon]
function Dashboard({user,logout}) {
  const [data,setData] = useState()
  const [tab,select] = useState(0)
  const [item,edit] = useState()
  const [error,fail] = useState('')
  const seq = useRef(0)
  async function load(day) {
    const key = ++seq.current
    fail('')
    try {
      const result = await api('readings'+(day?'?date='+day:''))
      if (key===seq.current) setData(result)
    } catch(err){if(key===seq.current) fail(err.message)}
  }
  useEffect(()=>{load()},[])
  async function remove(r) {
    if (!confirm('Delete the '+slots[r.slot]+' reading for '+format(r.day)+'?')) return
    try {await api('readings/'+r.id,'DELETE');load(r.day)}
    catch(err){fail(err.message)}
  }
  if (!data) return <main>{error || 'Loading readings…'}</main>
  const {day,today,readings,reports} = data
  const r = reports[tab]
  const free = slots.findIndex((_,i)=>!readings.some(row=>row.slot===i))
  return <>
    <header><div className="row">{logo}<div className="row"><b>{user.name}</b><button className="text" onClick={logout}><LogOut/>Sign out</button></div></div></header>
    <main><div className="row heading"><h1>Glucose overview</h1>
      <input aria-label="Report date" type="date" value={day} max={today} onChange={e=>e.target.value && load(e.target.value)}/></div>
      <p role="alert">{error}</p>
      <section className="report">
        <div className="row"><nav>{['Daily','Month to date','Previous month'].map((s,i)=>
          <button key={s} aria-pressed={tab===i} onClick={()=>select(i)}>{s}</button>)}</nav>
          <small>{format(r.from)}{tab>0 && ' – '+format(r.to)}</small></div>
        {r.count ? <div className="stats">{[['Average',r.average,Activity],['Highest',r.high,ArrowUpRight],['Lowest',r.low,ArrowDownRight],['Readings',r.count,ListChecks]].map(([label,value,Icon],i)=>
          <article key={label}><span><Icon/>{label}</span><strong>{value}</strong>{i<3 && <small>mg/dl</small>}</article>)}</div>
          : <p className="empty">No readings for this period yet.</p>}
        {tab>0 && r.count>0 && <Trend report={r}/>}
      </section>
      <section className="log"><div className="row"><div><h2>Daily readings</h2><small>{format(day)} · {readings.length} of 4 logged</small></div>
        <button disabled={free<0} onClick={()=>edit({day,slot:free})}><Plus/>{free<0?'Day complete':'Add reading'}</button></div>
        {!readings.length && <p className="empty">Add your first reading for this day.</p>}
        {slots.map((s,i)=>{
          const row = readings.find(x=>x.slot===i)
          const Icon = icons[i]
          return <div className="entry" key={s}><span><i><Icon/></i>{s}</span>
            {row ? <><div><b>{row.value}</b> <small>mg/dl</small></div><div>
              <button className="text" aria-label={'Edit '+s} onClick={()=>edit(row)}><Pencil/></button>
              <button className="text" aria-label={'Delete '+s} onClick={()=>remove(row)}><Trash2/></button></div></>
              : <><small>Not logged</small><button className="text" onClick={()=>edit({day,slot:i})}><Plus/>Add</button></>}
          </div>
        })}
      </section>
      {item && <Editor item={item} close={()=>edit(null)} refresh={load}/>}
    </main></>
}
function App(){
  const [user,setUser] = useState()
  useEffect(()=>{api('me').then(setUser).catch(()=>setUser(null))},[])
  useEffect(()=>{
    if (user===undefined) return
    const route = user ? '/dashboard' : location.pathname==='/register' ? '/register' : '/login'
    if (location.pathname!==route) history.replaceState(null,'',route)
  },[user])
  if (user===undefined) return null
  return user ? <Dashboard user={user} logout={async()=>{await api('logout','POST');setUser(null)}}/> : <Login onLogin={setUser}/>
}
createRoot(document.getElementById('root')).render(<App/>)
