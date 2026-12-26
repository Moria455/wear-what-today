// 每枚天气图标共享同一套几何形状，白天和夜晚分别使用太阳与月亮。
export function conditionIcon(code, isDay, size=30) {
  const night = isDay === false
  const wet = code >= 51 && code <= 67 || code >= 80 && code <= 82
  const snow = code >= 71 && code <= 77 || code === 85 || code === 86
  const storm = code >= 95
  const fog = code===45 || code===48
  const disk = night ? '<path fill="#fff4cf" d="M19 4a17 17 0 1 0 20 23A17 17 0 0 1 19 4Z"/><path d="m32 3 1.5 4L38 9l-4.5 1.5-1.5 4.5-1.5-4.5L26 9l4.5-2Z" fill="white"/>'
    : '<circle cx="22" cy="22" r="13.5" fill="#ffcb46"/><circle cx="20" cy="19" r="10.5" fill="#ffdc5b"/>'
      +'<path stroke="#ffca38" stroke-width="3.2" stroke-linecap="round" d="M22 1v3m0 36v3M1 22h3m36 0h3M7 7l2 2m26 26 2 2M7 37l2-2M35 9l2-2"/>'
  let sky=''
  if (code===0) sky = '<g transform="translate(6 5)">'+disk+'</g>'
  else {
    if (code===1||code===2) sky+='<g transform="translate(1 1) scale(.76)">'+disk+'</g>'
    const y = wet || snow || storm || fog ? -8 : code===3 ? -2 : 1
    sky+='<g transform="translate(0 '+y+')"><path fill="#e3f2ff" d="M12 43a10 10 0 0 1 0-20 17 17 0 0 1 32 1 9.5 9.5 0 1 1 0 19Z"/><path fill="#fff" d="M13 40a8 8 0 0 1 0-16 16 16 0 0 1 30 1 8 8 0 0 1-1 15Z"/></g>'
    if (wet) sky+='<path d="M17 40l-4 8m16-8-5 10m17-10-4 8" stroke="#a7e1ff" stroke-linecap="round" stroke-width="4"/>'
    if (storm) sky+='<path d="m27 29-8 14h8l-3 10 15-17h-9l5-7Z" fill="#ffce38"/>'
    if (snow) sky+='<g fill="white"><circle cx="15" cy="42" r="3"/><circle cx="28" cy="47" r="3"/><circle cx="41" cy="42" r="3"/></g>'
    if (fog) sky+='<path d="M11 41h31m-26 6h32" stroke="#f1f8ff" stroke-linecap="round" stroke-width="3"/>'
  }
  return '<svg class="condition" width="'+size+'" height="'+size+'" viewBox="0 0 56 54" aria-hidden="true">'+sky+'</svg>'
}

export const degrees = value => Math.round(value)+'℃'
function byHour(w, range) {
  const rows=w?.hourly || []
  if (range==='today') return rows.filter(h=>h.time.startsWith(w.date))
  if (range==='tomorrow') return rows.filter(h=>!h.time.startsWith(w.date))
  return rows.filter(h=>h.upcoming).slice(0,24)
}

export function hourlyView(w,range='next',expanded=false) {
  if (!w?.hourly?.length) return ''
  const rows=byHour(w,range)
  const controls=[['next','未来 24 小时'],['today','今天'],['tomorrow','明天']]
  const tabs=controls.map(([id,label])=>`<button data-action="hours" data-value="${id}" aria-pressed="${id===range}">${label}</button>`).join('')
  return `<div class="forecast"><div class="forecast-head">
      <div class="periods" role="group" aria-label="逐小时预报时段">${tabs}</div>
      <button class="expand" data-action="expand" aria-expanded="${expanded}">${expanded?'收起':'展开'}</button>
    </div>
    ${rows.length ? `<div class="hours ${expanded?'expanded':''}" tabindex="0" role="region" aria-label="逐小时天气预报">
      ${rows.map(h=>{
        const hour=h.time.slice(11,13)
        const time=range==='next'&&hour==='00'&&!h.time.startsWith(w.date)?'明天 0时':Number(hour)+'时'
        return `<div class="hour ${h.current?'present':''}">
          <time datetime="${h.time}">${time}</time>${conditionIcon(h.code,h.isDay)}
          <b>${degrees(h.temp)}</b><span>${h.summary}</span>
          <small>${h.feels==null?'体感 —':'体感 '+degrees(h.feels)}</small>
          <small class="rain"><svg aria-hidden="true" width="11" height="14" viewBox="0 0 12 15"><path fill="currentColor" d="M6 0C5 3 1 6 1 9a5 5 0 0 0 10 0C11 6 7 3 6 0Z"/></svg>${h.rain==null?'—':h.rain+'%'}</small>
        </div>`
      }).join('')}</div>`:'<p>该时段暂无预报。</p>'}
  </div>`
}
