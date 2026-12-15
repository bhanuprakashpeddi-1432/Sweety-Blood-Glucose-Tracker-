import React, {useEffect, useState, useRef} from 'react'
import {createRoot} from 'react-dom/client'
import {Droplet, LogOut, Pencil, Trash2, Plus, Sunrise, Coffee, Sun, Moon, ChevronLeft, ChevronRight, Check, ArrowRight} from 'lucide-react'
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
const logo = <strong className="brand"><Droplet aria-hidden="true" fill="currentColor"/>Sweety</strong>

function Login({onLogin}) {
  const signup = location.pathname==='/register'
  const [error,fail] = useState('')
  const [busy,setBusy] = useState(false)
  async function submit(e) {
    e.preventDefault()
    setBusy(true)
    fail('')
    try {onLogin(await api(signup?'register':'login','POST',Object.fromEntries(new FormData(e.target))))}
    catch(err){fail(err.message);setBusy(false)}
  }
  return <main className="login">
    <form onSubmit={submit}>
      {logo}
      <h1>{signup?'Create an account':'Welcome back'}</h1>
      <p>{signup?'Start your blood glucose journal.':'Sign in to your blood glucose journal.'}</p>
      {signup && <label>Name<input required name="name" autoComplete="name"/></label>}
      <label>Email<input required name="email" type="email" autoComplete="email"/></label>
      <label>Password<input required name="password" type="password" minLength="8"
        autoComplete={signup?'new-password':'current-password'}/></label>
      {signup && <small>At least 8 characters</small>}
      <p role="alert">{error}</p>
      <button disabled={busy}>{busy?'Please wait…':signup?'Create account':'Sign in'} <ArrowRight aria-hidden="true"/></button>
      <a href={signup?'/login':'/register'}>{signup?'Have an account? Sign in':'New to Sweety? Sign up'}</a>
    </form>
    <aside><img src="/journal.svg" width="440" height="345" alt="A teal glucose meter beside a lavender journal and pencil"/></aside>
  </main>
}

function Editor({item,close,refresh}) {
  const ref = useRef()
  const [error,fail] = useState('')
  const [busy,setBusy] = useState(false)
  useEffect(()=>{
    const dialog = ref.current
    dialog.showModal()
    dialog.querySelector('[name="value"]').focus()
  },[])
  function dismiss() {
    ref.current.close()
    close()
  }
  async function save(e) {
    e.preventDefault()
    const {day,value,slot} = Object.fromEntries(new FormData(e.target))
    setBusy(true)
    try {
      await api(item.id?'readings/'+item.id:'readings',item.id?'PUT':'POST',{day,slot:Number(slot),value:value.trim()?Number(value):null})
      dismiss()
      refresh(day)
    } catch(err){fail(err.message);setBusy(false)}
  }
  return <dialog ref={ref} aria-labelledby="editor-title" onCancel={e=>busy ? e.preventDefault() : dismiss()}><form onSubmit={save}>
    <h2 id="editor-title">{item.id?'Edit':'Add'} reading</h2>
    <label>Date<input name="day" type="date" defaultValue={item.day}/></label>
    <label>Time slot<select name="slot" defaultValue={item.slot}>{slots.map((s,i)=><option key={s} value={i}>{s}</option>)}</select></label>
    <label>Glucose (mg/dl)<input type="number" step="any" inputMode="decimal" name="value" placeholder="40–600" defaultValue={item.value}/></label>
    <p role="alert">{error}</p>
    <div className="row"><button type="button" disabled={busy} className="text" onClick={dismiss}>Cancel</button><button disabled={busy}>{busy?"Saving…":"Save reading"}</button></div>
  </form></dialog>
}
const format = day=>new Date(day+'T12:00:00').toLocaleDateString('en-GB',{day:'numeric',month:'short',year:'numeric'})
const icons = [Sunrise,Coffee,Sun,Moon]
function Report({reports,tab,select}) {
  const r = reports[tab]
  return <section className="report" aria-label="Glucose reports">
    <nav aria-label="Report period">
      {['Daily','Month to date','Previous month'].map((s,i)=>
        <button key={s} aria-pressed={tab===i} onClick={()=>select(i)}>{s}</button>)}
    </nav>
    <div className="summary" key={tab + r.to} aria-live="polite">
      <h2>{format(r.from)}{tab>0 && ' – '+format(r.to)}</h2>
      {r.count ? <>
        <div className="average">Average glucose
          <div><strong>{r.average}</strong> mg/dl</div>
        </div>
        <dl>{[['Lowest',r.low],['Highest',r.high],['Readings',r.count]].map(([label,value],i)=>
          <div key={label}><dt>{label}</dt><dd>{value}{i<2 && <small> mg/dl</small>}</dd></div>)}
        </dl>
        {tab>0 && <Trend report={r}/>}
      </> : <p>No readings for this period yet.</p>}
    </div>
  </section>
}

function Dashboard({user,logout}) {
  const [data,setData] = useState()
  const [tab,select] = useState(0)
  const [item,edit] = useState()
  const [error,fail] = useState('')
  const [busy,setBusy] = useState(false)
  const [notice,notify] = useState('')
  const retryDay = useRef()
  const seq = useRef(0)

  async function load(day) {
    const key = ++seq.current
    retryDay.current = day
    setBusy(true)
    fail('')
    try {
      const result = await api('readings'+(day?'?date='+day:''))
      if (key===seq.current) setData(result)
    } catch(err){if(key===seq.current) fail(err.message)}
    finally {if(key===seq.current) setBusy(false)}
  }
  useEffect(()=>{load()},[])
  useEffect(()=>{
    if (!notice) return
    const timer = setTimeout(()=>notify(''),2600)
    return ()=>clearTimeout(timer)
  },[notice])

  async function remove(r) {
    if (!confirm('Delete the '+slots[r.slot]+' reading for '+format(r.day)+'?')) return
    setBusy(true)
    try {
      await api('readings/'+r.id,'DELETE')
      notify('Reading deleted')
      await load(r.day)
    } catch(err){fail(err.message);setBusy(false)}
  }
  const problem = error && <p role="alert">{error} <button className="text" onClick={()=>load(retryDay.current)}>Refresh journal</button></p>
  if (!data) return <main>{problem || <p role="status">Loading readings…</p>}</main>
  const {day,today,readings,reports} = data
  const free = slots.findIndex((_,i)=>!readings.some(row=>row.slot===i))
  function step(offset) {
    const next = new Date(day)
    next.setUTCDate(next.getUTCDate()+offset)
    load(next.toISOString().slice(0,10))
  }
  const add = <button className="primary" disabled={busy || free<0} onClick={()=>edit({day,slot:free})}>
    {free<0 ? <Check/> : <Plus/>}{free<0?'Day complete':'Add reading'}
  </button>
  return <>
    <header><div className="row">{logo}
      <div className="account"><span>{user.name}</span>
        <button className="text" onClick={()=>logout().catch(err=>fail(err.message))}><LogOut/>Sign out</button>
      </div>
    </div></header>
    <main className="journal">
      <div className="heading">
        <h1>Glucose journal</h1>
        <div className="dates">
          {day!==today && <button className="text" onClick={()=>load(today)}>Today</button>}
          <button className="text" aria-label="Previous day" onClick={()=>step(-1)}><ChevronLeft/></button>
          <input aria-label="Report date" type="date" value={day} max={today} onChange={e=>e.target.value && load(e.target.value)}/>
          <button className="text" aria-label="Next day" disabled={day===today} onClick={()=>step(1)}><ChevronRight/></button>
        </div>
      </div>
      {problem}
      <div className="spread" aria-busy={busy}>
        <section className="log">
          <div className="row">
            <div><h2>{day===today?'Today’s readings':'Daily readings'}</h2>
              <div className="progress">
                {slots.map((s,i)=><i key={s} className={i<readings.length?'filled':''}/>)}
                {readings.length} of 4 logged
              </div>
            </div>
            {!!readings.length && add}
          </div>
          {!readings.length ? <div className="empty">
            <img src="/journal.svg" alt="" width="144" height="113"/>
            <p>Add your first reading for this day.</p>{add}
          </div> : slots.map((s,i)=>{
            const row = readings.find(x=>x.slot===i)
            const Icon = icons[i]
            return <div className="entry" key={s}>
              <span><i><Icon/></i>{s}</span>
              {row ? <><div><b>{row.value}</b> <small>mg/dl</small></div><div>
                <button disabled={busy} className="text" aria-label={'Edit '+s} onClick={()=>edit(row)}><Pencil/></button>
                <button disabled={busy} className="text" aria-label={'Delete '+s} onClick={()=>remove(row)}><Trash2/></button></div></>
                : <><small>Not logged</small><button disabled={busy} className="text" aria-label={'Add '+s} onClick={()=>edit({day,slot:i})}><Plus/>Add</button></>}
            </div>
          })}
        </section>
        <Report reports={reports} tab={tab} select={select}/>
      </div>
      <div role="status">{(busy || notice) && <span key={busy?'loading':notice} className="toast">{busy?'Updating journal…':notice}</span>}</div>
      {item && <Editor item={item} close={()=>edit(null)} refresh={date=>{notify('Reading saved');load(date)}}/>}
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
  if (user===undefined) return <main role="status">Opening journal…</main>
  return user ? <Dashboard user={user} logout={async()=>{await api('logout','POST');setUser(null)}}/> : <Login onLogin={setUser}/>
}
createRoot(document.getElementById('root')).render(<App/>)
