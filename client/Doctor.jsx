import React, {useEffect,useState} from 'react'
import {LogOut} from 'lucide-react'
import {api} from './api'
import {slots} from './slots'

export function Doctor({user,logout,logo,Report}) {
  const [patients,setPatients] = useState()
  const [patient,setPatient] = useState('')
  const [date,setDate] = useState('')
  const [data,setData] = useState()
  const [error,setError] = useState('')
  const [tab,select] = useState(0)

  useEffect(()=>{
    api('patients').then(({patients})=>{
      setPatients(patients)
      if (patients.length) setPatient(String(patients[0].id))
    }).catch(err=>setError(err.message))
  },[])

  useEffect(()=>{
    if (!patient) return
    let current = true
    api('patients/'+patient+'/reports'+(date?'?date='+date:''))
      .then(result=>{if (current) setData(result)})
      .catch(err=>{if (current) setError(err.message)})
    return ()=>{current=false}
  },[patient,date])

  function change(setter,value) {
    setError('')
    setData(null)
    setter(value)
  }
  return <>
    <header><div className="row">{logo}
      <div className="account"><span>{user.name}</span>
        <button className="text" onClick={()=>logout().catch(err=>setError(err.message))}><LogOut/>Sign out</button>
      </div>
    </div></header>
    <main className="doctor">
      <div className="heading">
        <div><h1>Patient reports</h1><p>Read-only access to assigned journals</p></div>
        {data && <div className="dates">
          {data.day!==data.today && <button className="text" onClick={()=>change(setDate,'')}>Today</button>}
          <input type="date" aria-label="Report date" value={data.day} max={data.today}
            onChange={e=>{if(e.target.value && e.target.value!==data.day) change(setDate,e.target.value)}}/>
        </div>}
      </div>
      {error && <p role="alert">{error} <button className="text" onClick={()=>location.reload()}>Retry</button></p>}
      {patients?.length===0 ? <p>No patients are assigned to you yet.</p> :
       <div className="spread">
        <section className="log">
          {patient && <label>Assigned patient
            <select value={patient} onChange={e=>change(setPatient,e.target.value)}>
              {patients.map(p=><option key={p.id} value={p.id}>{p.name} · #{p.id}</option>)}
            </select>
          </label>}
          {data ? <>
            <h2>Daily readings</h2>
            {data.readings.length ? <table>
              <thead><tr><th>Time slot</th><th>mg/dl</th></tr></thead>
              <tbody>{data.readings.map(r=><tr key={r.id}><th scope="row">{slots[r.slot]}</th><td>{r.value}</td></tr>)}</tbody>
            </table> : <p>No readings on this date.</p>}
          </> : !error && <p role="status">Loading reports…</p>}
        </section>
        {data && <Report reports={data.reports} tab={tab} select={select}/>}
       </div>}
    </main>
  </>
}
