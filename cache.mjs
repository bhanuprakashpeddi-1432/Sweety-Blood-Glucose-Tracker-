import Redis from 'ioredis'

export function reportCache(url) {
  if (!url) return null
  const client = new Redis(url,{
    enableOfflineQueue:false, maxRetriesPerRequest:1, commandTimeout:750
  })
  client.on('error',()=>{}) // The API falls back to uncached reports during outages.
  return client
}

export async function cachedReport(cache,patient,day,compute) {
  if (!cache || cache.status !== 'ready') return compute()
  const key = 'sweety:report:'+patient.id+':'+patient.reportVersion+':'+day
  try {
    const value = await cache.get(key)
    if (value) return JSON.parse(value)
  } catch { return compute() }

  const result = await compute()
  // Superseded versions are unreachable immediately and expire within five minutes.
  try { await cache.set(key,JSON.stringify(result),'EX',300) } catch {}
  return result
}
