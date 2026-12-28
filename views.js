import {previousDate} from './backfill.js'
import {conditionIcon,hourlyView,degrees} from './conditions.js'
import { garment } from './wardrobe-art.js'
import { icon } from './icons.js'
import { advice, recommend, styles, comfortLabels, planWeather, caution } from './recommend.js'

export const types = { tee:'短袖',shirt:'长袖',sweater:'针织衫',jacket:'外套',coat:'大衣',pants:'长裤',shorts:'短裤',dress:'裙装',shoes:'鞋子',scarf:'围巾',other:'其他' }
export function classification(name) {
  const label=name.trim()
  if (!label || label.length>16) throw new Error('请填写 1 至 16 个字的分类名称。')
  return Object.keys(types).find(k=>types[k]===label) || 'custom:'+label
}
export function categoriesFor(clothes) {
  const labels={...types}
  for (const {kind} of clothes) if (kind.startsWith('custom:')) labels[kind]=kind.slice(7)
  return labels
}
export const feelings = {cold:'偏冷',fit:'合适',hot:'偏热'}
export const esc = value => String(value??'').replace(/[&<>"']/g, x => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[x]))
export const act = (a,txt,ico='',cls='plain',value='') =>
  `<button type="button" class="${cls}" data-action="${a}" data-value="${esc(value)}">${ico?icon(ico):''}${txt}</button>`
export const shortDate = date => date.split('-').slice(1).map(Number).join(' 月 ')+' 日'
const clock = t => new Date(t).toLocaleTimeString('zh-CN',{hour:'2-digit',minute:'2-digit',hour12:false})
const title = (content, subtitle, btn) => `<div class="page-title"><div><h1>${content}</h1><span>${subtitle}</span></div>${btn}</div>`
const cardTitle = (ico,text,after='') => `<div class="card-heading"><h2>${icon(ico,23)}${text}</h2>${after}</div>`
export const picture = item => item.photo ? `<img src="${item.photo}" alt="">` : '<span class="no-photo">暂未添加图片</span>'
const source = '<a href="https://open-meteo.com/" target="_blank" rel="noopener noreferrer">Open-Meteo</a>'

function weatherView({w,yesterday:y,error,loading,period,expanded}) {
  const manual = w?.manual
  const sky = w?.isDay===false ? 'night' : w?.code>=3 ? 'cloudy' : ''
  const weatherIcon = w && !manual ? conditionIcon(w.code,w.isDay,58) : ''
  const current = w?.temp ?? w?.feels
  return `<section class="sky ${sky}" aria-label="今日天气">
    <div class="weather">
      ${w ? `<div class="current"><strong>${Math.round(current)}°</strong>
        ${weatherIcon}<div><b>${manual?(w.temp==null?'手填体感':'手填气温'):esc(w.summary)}</b>
        <div class="range"><span>最高 ${degrees(w.max)}</span><span>最低 ${degrees(w.min)}</span><span>体感 ${degrees(w.feels)}</span></div></div></div>`
        : `<div><h2>${loading?'正在获取天气…':'还没有今日天气'}</h2><p>${loading?'正在查询气温和体感温度。':'可以重试，或手动填写温度。'}</p></div>`}
      <div class="weather-actions">${act('refresh',loading?'更新中':manual?'联网更新':'刷新','refresh')}${act('manual','手填温度','edit')}</div>
    </div>
    <div class="yesterday">昨天 · ${y?`最高 ${degrees(y.max)}　最低 ${degrees(y.min)}　${y.origin==='average'?'平均体感':'记录体感'} ${degrees(y.feels)}`:loading?'正在获取气温…':'暂无气温记录'}</div>
    ${hourlyView(w,period,expanded)}
    ${w && !manual?`<div class="credit"><span>${w.hourly?.length?'水滴表示降水概率':'暂无逐小时预报'}</span><span>${clock(w.updatedAt)} 更新 · ${source}</span></div>`:''}
  </section>${error ? `<p class="notice">${esc(error)}${w?' 目前显示上次保存的数据。':''}</p>`:''}`
}

function suggestion({w,example,style="neutral",comfort="normal"}) {
  const sample = !w
  const rec = advice(w || {feels:example},style,comfort)
  return `<section class="card base">
    ${cardTitle('sparkle',sample?'穿搭参考':'基础穿搭建议',sample?'<small>示例 · 非实时天气</small>':`<small>${w.forecastDate?"平均体感":"按体感"} ${degrees(w.feels)}</small>`)}
    <div class="style-switch" role="group" aria-label="基础穿搭偏好">${Object.entries(styles).map(([id,label])=>
      `<button type="button" data-action="style" data-value="${id}" aria-pressed="${style===id}">${label}</button>`).join('')}</div>
    <label class="comfort">体感偏好<select data-choice="comfort">${Object.entries(comfortLabels).map(([id,label])=>
      `<option value="${id}" ${comfort===id?'selected':''}>${label}</option>`).join('')}</select></label>
    ${rec.preference?`<small class="pref-note" role="status">${rec.preference}</small>`:''}
    ${sample ? `<div class="samples">${[8,15,21,25,30].map(t=>act('sample',t+'℃','',t===example?'chip active':'chip',t)).join('')}</div>`:''}
    <div class="looks">${rec.items.map(k=>`<div>${garment(k)}</div>`).join('')}</div>
    <h3>${rec.title}</h3><p>${rec.detail}</p>
  </section>`
}

const thumb = (item,clothes) => `<div class="thumb">${picture(clothes.find(c=>c.id===item.id)||item)}</div>`
function feedback(w,l,logs) {
  const warning=caution(w,l,logs)
  if (!warning) return ''
  return `<p class="notice">体感 ${degrees(warning.weather.feels)} 时穿这套曾觉得${warning.feeling==='cold'?'偏冷，建议加一层。':'偏热，建议减一层。'}</p>`
}
function personal({w,logs,clothes,date,plan,storeError,loading,locating}) {
  const card=(status,body)=>`<section class="card history" aria-label="专属推荐">
    ${cardTitle('heart','专属推荐',`<small>${status}</small>`)}${body}</section>`
  if (storeError) return card('读取失败','<p>无法读取穿搭日记，请检查浏览器存储权限后重试。</p>')
  const {days,matches,reason}=recommend(w||{date},logs,clothes)
  if (days<3) {
    const saved=new Set(logs.map(l=>l.date))
    const recorded=saved.has(date)
    let missing=previousDate(date)
    while (saved.has(missing)) missing=previousDate(missing)
    const headline=days===0?'开始记录，解锁你的穿搭推荐':`还差 ${3-days} 天解锁专属推荐`
    const hint=recorded?'今天已计入进度。':'今天保存也算一天。'
    return card(`已记录 ${days}/3 天`,`<div class="history-start">
      <div class="day-meter" aria-hidden="true">${[1,2,3].map(n=>`<i class="${n<=days?'filled':''}"></i>`).join('')}</div>
      <h3>${headline}</h3>
      <p>${hint}满 3 天后，自动推荐相似气温下你穿得合适的搭配。</p>
      <div class="history-links">${recorded?act('diary','查看日记','book','outline'):act('log','记录今天','plus','outline')}
        ${act('editLog','补记往日','','plain',missing)}</div>
    </div>`)
  }
  const progress=days===3?'已记录 3/3 天':`已记录 ${days} 天`
  const scope=plan==='tomorrow'?'截至今天':'今天以前'
  if (!matches.length) {
    const info={
      weather:['等待天气数据',loading||locating?'获取天气后会自动匹配你的穿搭。':'刷新天气或手填温度后，就能匹配你的穿搭。'],
      feeling:[scope+'还没有标为“合适”的穿搭',plan==='tomorrow'?'偏冷或偏热的搭配不会直接推荐。':'今天的搭配可用于明天的推荐。'],
      incomplete:['历史穿搭缺少温度','在日记里补全合适搭配的高低温和体感温度。'],
      unavailable:['搭配里的衣物暂不可用','合适的搭配中有衣物已收纳或移出衣柜。取消收纳后可以重新匹配。'],
      temperature:['暂无相似气温下的合适穿搭',`当前选择的体感约 ${degrees(w?.feels)}，与可用搭配的体感相差都超过了 4℃。`]
    }[reason]
    const link=reason==='unavailable'?act('wardrobe','查看衣柜','shirt','outline'):
      reason==='weather' && !loading && !locating?act('manual','手填温度','edit','outline'):act('diary','查看日记','book','outline')
    return card(progress,`<div class="history-start"><h3>${info[0]}</h3><p>${info[1]}</p>
      <div class="history-links">${link}</div></div>`)
  }
  const html = choices(matches,(l,index)=>`<div class="match">
      ${matches.length>1?`<small class="set-number">搭配 ${index+1} / ${matches.length}</small>`:''}
      <div class="mini">${l.items.map(i=>thumb(i,clothes)).join('')}</div>
      <h3>${l.items.map(i=>esc(i.name)).join(' · ')}</h3>
      <p>${esc(l.date)} · ${l.origin==='average'?'日均体感':'体感'} ${degrees(l.weather.feels)} · 合适<br>与${plan==="tomorrow"?"明天":"今天"}相差 ${degrees(Math.abs(Math.round(w.feels)-Math.round(l.weather.feels)))}</p>
      ${feedback(w,l,logs)}${plan==='tomorrow'?'':act('reuse','今天穿这套','check','outline',l.id)}</div>`)
  return card(`${progress} · 匹配到 ${matches.length} 套`,html)
}

function choices(matches,render) {
  const cards=matches.map(render)
  const first=cards.slice(0,3).join('')
  if (cards.length<=3) return first
  return first+`<details class="more-looks"><summary>查看更多搭配（另有 ${cards.length-3} 套）</summary>${cards.slice(3).join('')}</details>`
}

// 日记只复用单品。晚上气温变化后仍可按日期找回早上看到的搭配。
export function outfitShortcuts({date,logs,clothes,w,plan}) {
  const available=new Map(clothes.filter(c=>!c.archived).map(c=>[c.id,c.name]))
  const past=logs.filter(l=>l.date<date && l.itemIds.length && l.itemIds.every(id=>available.has(id)))
    .sort((a,b)=>b.date.localeCompare(a.date))
  if (!past.length) return ''
  const target=(plan==='day' && planWeather(w,'day')) || w
  const {matches}=recommend(target||{date},logs,clothes)
  const names=l=>l.itemIds.map(id=>esc(available.get(id))).join(' + ')
  const buttons=choices(matches,l=>`<button type="button" class="outline" data-action="copyOutfit" data-value="${esc(l.date)}"
    aria-label="使用 ${esc(l.date)} 的推荐穿搭，${names(l)}"><strong>${shortDate(l.date)}${l.date.slice(0,4)===date.slice(0,4)?'':'（'+l.date.slice(0,4)+'）'}</strong><span>${names(l)}</span></button>`)
  return `<div class="reuse-picker">
    ${buttons?`<div class="reuse-dates"><b>今日推荐 · ${matches.length} 套可选</b>${buttons}</div>`:''}
    <select aria-label="按日期套用往日穿搭" id="outfitDate">
      <option value="">按日期套用往日穿搭（可选）</option>
      ${past.map(l=>`<option value="${esc(l.date)}">${esc(l.date)} · ${names(l)}</option>`).join('')}
    </select>
    <div class="reuse-status" hidden><span role="status"></span>${act('undoOutfit','撤销')}</div>
  </div>`
}

export function today(s) {
  const has = s.logs.some(l=>l.date===s.date)
  const day = new Date(s.date+'T12:00:00').toLocaleDateString('zh-CN',{weekday:'long'})
  const options=[['now','现在'],['day','今天白天'],['tomorrow','明天白天']].map(([id,label])=>({id,label,w:planWeather(s.w,id)}))
  const selected=options.find(o=>o.id===s.plan && o.w) || options[0]
  const target={...s,plan:selected.id,w:selected.w}
  const w=selected.w
  const switcher=options.slice(1).some(o=>o.w) ? `<section class="plan-bar">
    <div class="style-switch" role="group" aria-label="推荐时段">${options.map(o=>
      `<button data-action="plan" data-value="${o.id}" aria-pressed="${o===selected}" ${o.w?'':'disabled'}>${o.label}</button>`).join('')}</div>
    <small>${w.forecastDate?shortDate(w.forecastDate)+' 08–20 时 · 体感 '+degrees(w.low)+(Math.round(w.low)===Math.round(w.high)?'':' 至 '+degrees(w.high)):'按当前体感推荐'}</small>
  </section>` : ''
  return title('今日穿搭',shortDate(s.date)+' · '+day,act('log',has?'编辑今日穿搭':'记录穿搭',has?'edit':'plus','primary'))
    +weatherView(s)+switcher+`<div class="panes">${personal(target)}${suggestion(target)}</div>`
}

export function groups(clothes) {
  return Object.keys(categoriesFor(clothes)).map(kind=>({kind,list:clothes.filter(c=>c.kind===kind)})).filter(g=>g.list.length)
}

function wearCount(logs) {
  const stats=new Map()
  for(const log of logs) for(const id of new Set(log.itemIds)) {
    const entry=stats.get(id) || {count:0,last:''}
    entry.count++
    if(log.date>entry.last) entry.last=log.date
    stats.set(id,entry)
  }
  return stats
}
function statsText(c,stats) {
  const row=stats.get(c.id)
  return (c.archived?'已收纳 · ':'')+(row?'穿过 '+row.count+' 次 · 最近 '+row.last.slice(5).replace('-','/'):'尚未穿过')
}
const searchBox=(name,label,value)=>`<input type="search" data-search="${name}" aria-label="${label}" placeholder="${label}" maxlength="100" value="${esc(value)}">`
export function wardrobe({clothes,filter,logs=[],query=''}) {
  const stats=wearCount(logs)
  const categories=groups(clothes)
  const labels=categoriesFor(clothes)
  const pills=['',...categories.map(g=>g.kind)].map(k=>
    `<button data-action="filter" data-value="${esc(k)}" class="chip ${k===filter?'active':''}" aria-pressed="${k===filter}">${esc(labels[k])||'全部'}</button>`).join('')
  const shelves=categories.filter(g=>!filter||filter===g.kind).map(({kind,list})=>({
    kind,list:list.filter(c=>(c.name+' '+labels[kind]).toLowerCase().includes(query.trim().toLowerCase()))
  })).filter(g=>g.list.length).map(({kind,list})=>
    `<section class="shelf" aria-label="${esc(labels[kind])}">
      <div class="card-heading"><h2>${esc(labels[kind])} <small>${list.length} 件</small></h2>
        <button class="add-kind" data-action="new" data-value="${esc(kind)}" aria-label="添加${esc(labels[kind])}">${icon('plus',19)}</button>
      </div>
      <div class="collection" tabindex="0" role="group" aria-label="${esc(labels[kind])}单品">
        ${list.map(c=>act('edit',`<div class="tile">${picture(c)}</div><b>${esc(c.name)}</b><small>${statsText(c,stats)}</small>`,'','piece',c.id)).join('')}
      </div>
    </section>`).join('')
  return title('我的衣柜','共 '+clothes.length+' 件衣物',act('new','添加衣物','plus','primary')) +
    (clothes.length ? `${searchBox('query','搜索衣物或分类',query)}<div class="scroll-chips" role="group" aria-label="衣物分类">${pills}</div>${shelves||'<p class="no-results">当前分类下没有匹配的衣物。</p>'}`
    : `<section class="card empty"><div class="looks">${['shirt','jacket','pants'].map(k=>`<div>${garment(k)}</div>`).join('')}</div>
      <h2>从常穿的那件开始</h2><p>给衣物取个名字，挑一个分类，配上自己的照片。</p>${act('new','添加第一件衣物','plus','outline')}</section>`)
}

export function diary({logs,clothes,journal='',feelFilter=''}) {
  const visible=logs.filter(l=>(!feelFilter||l.feeling===feelFilter)
    && [l.place,l.date,l.note,...l.items.map(i=>i.name)].join(' ').toLowerCase().includes(journal.trim().toLowerCase()))
  const filters=`<div class="journal-filter">${searchBox('journal','搜索地点、衣物或备注',journal)}
    <select aria-label="筛选穿着感受" data-choice="feelFilter"><option value="">全部感受</option>${Object.entries(feelings).map(([id,name])=>
      `<option value="${id}" ${id===feelFilter?'selected':''}>${name}</option>`).join('')}</select></div>`
  return title('穿搭日记','共记录 '+logs.length+' 天',act('log','记录穿搭','plus','primary')) +
    (logs.length ? `${filters}<div class="diary">${visible.length?"":"没有符合条件的穿搭。"}${visible.map(l=>`<article class="card">
      <div class="card-heading"><h2>${esc(l.date)}</h2>${act('editLog','编辑','edit','plain',l.id)}</div>
      <div class="meta"><span class="tag ${l.feeling}">${feelings[l.feeling]}</span>${esc(l.place)} · ${degrees(l.weather.min)} ~ ${degrees(l.weather.max)} · ${l.origin==='average'?'日均体感':'体感'} ${degrees(l.weather.feels)}</div>
      <div class="mini">${l.items.map(i=>thumb(i,clothes)).join('')}</div>
      <h3>${l.items.map(i=>esc(i.name)).join(' · ')}</h3>
      ${l.note?`<p>${esc(l.note)}</p>`:''}
      ${l.itemIds.every(id=>clothes.some(c=>c.id===id&&!c.archived))?act('reuse','今天穿这套','check','outline',l.id):'<p>有衣物已收纳或移出衣柜，这套搭配暂停推荐。</p>'}
    </article>`).join('')}</div>` :
    `<section class="card empty"><div class="progress-symbol">${icon('book',40)}</div>
    <h2>记下今天的搭配</h2><p>选择衣物和穿着感受，也可以补记以前的穿搭。</p>${act('log','开始记录','plus','outline')}</section>`)
}
