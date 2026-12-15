export async function api(path,method='GET',body) {
  const res = await fetch('/api/'+path,{method,headers:{'Content-Type':'application/json'},body:JSON.stringify(body)})
  const data = await res.json()
  if (!res.ok) {
    if (res.status===401 && path.startsWith('readings')) location.reload()
    throw Error(data.error)
  }
  return data
}
