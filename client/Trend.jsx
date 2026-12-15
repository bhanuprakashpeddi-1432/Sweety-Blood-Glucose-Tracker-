import React from 'react'

export function Trend({report}) {
  const points = report.trend
  const values = points.map(p=>Number(p.average))
  const min = Math.floor((Math.min(...values)-1)/10)*10
  const max = Math.ceil((Math.max(...values)+1)/10)*10
  const days = Number(report.to.slice(-2))
  const x = day => days===1 ? 50 : 100*(day-1)/(days-1)
  const y = value => 100*(max-value)/(max-min)
  const ticks = [...new Set([1,Math.ceil(days/2),days])]
  return <figure className="trend">
    <figcaption>Daily average <small>mg/dl</small></figcaption>
    <div className="plot">
      {[max,(min+max)/2,min].map(v=><div className="guide" key={v} style={{top:y(v)+'%'}}><small>{v}</small></div>)}
      <svg width="100%" height="100%" role="img" aria-label="Daily averages by day of month">
        {points.map(({day,average},i)=>{
          const n = Number(day.slice(-2))
          const prev = points[i-1]
          const cx = x(n)+'%', cy = y(average)+'%'
          return <g key={day}>
            {prev && Number(prev.day.slice(-2))===n-1 &&
              <line x1={x(n-1)+'%'} y1={y(prev.average)+'%'} x2={cx} y2={cy}/>}
            <circle cx={cx} cy={cy} r="3.5"><title>{day} · {average} mg/dl</title></circle>
          </g>
        })}
      </svg>
      {ticks.map(n=><small className="tick" key={n} style={{left:x(n)+'%'}}>{n}</small>)}
    </div>
    <details>
      <summary>View daily values</summary>
      <table>
        <thead><tr><th>Date</th><th>Average (mg/dl)</th></tr></thead>
        <tbody>{points.map(({day,average})=><tr key={day}>
          <th scope="row">{new Date(day+'T12:00:00').toLocaleDateString('en-GB',{day:'numeric',month:'short',year:'numeric'})}</th>
          <td>{average}</td>
        </tr>)}</tbody>
      </table>
    </details>
  </figure>
}
