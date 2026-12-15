import React, {useEffect, useState} from 'react'
import {Check, Stethoscope} from 'lucide-react'
import {api} from './api'

export function MyDoctor() {
  const [doctors,setDoctors] = useState(null)
  const [error,setError] = useState(false)
  const [attempt,retry] = useState(0)

  useEffect(()=>{
    let version = 0
    async function refresh() {
      if (document.hidden) return
      const current = ++version
      try {
        const result = await api('me/doctors')
        if (current!==version) return
        setDoctors(result.doctors)
        setError(false)
      } catch {
        if (current!==version) return
        setDoctors(null)
        setError(true)
      }
    }
    refresh()
    window.addEventListener('focus',refresh)
    document.addEventListener('visibilitychange',refresh)
    const timer = setInterval(refresh,60000)
    return ()=>{
      version++
      clearInterval(timer)
      window.removeEventListener('focus',refresh)
      document.removeEventListener('visibilitychange',refresh)
    }
  },[attempt])

  const multiple = doctors?.length>1
  return <section className="care" aria-labelledby="care-title">
    <h2 id="care-title"><Stethoscope aria-hidden="true"/>{multiple?'My Doctors':'My Doctor'}</h2>
    {error ? <p role="alert">Couldn’t load doctor details.
      <button className="text" onClick={()=>{setError(false);retry(n=>n+1)}}>Retry</button>
    </p> : !doctors ? <p role="status">Loading doctor details…</p>
      : doctors.length===0 ? <p>No doctor assigned yet.</p>
      : <>
        <ul>{doctors.map(({name,email})=><li key={email}>
          <div><strong>{name}</strong><small>{email}</small></div>
          <span><Check aria-hidden="true"/>Assigned</span>
        </li>)}</ul>
        <p>{multiple?'These doctors have':'Your doctor has'} read-only access to your glucose reports.</p>
      </>}
  </section>
}
