import React, {useRef, useState, useEffect} from 'react'
import {slots} from './slots'
import {api} from './api'

export function Editor({item,close,refresh}) {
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
