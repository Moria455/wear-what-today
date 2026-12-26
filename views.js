import {conditionIcon,hourlyView} from './conditions.js'
import { garment } from './wardrobe-art.js'
import { icon } from './icons.js'
import { advice, recommend } from './recommend.js'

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
        <div class="range"><span>最高 ${Math.round(w.max)}°</span><span>最低 ${Math.round(w.min)}°</span><span>体感 ${Math.round(w.feels)}°</span></div></div></div>`
        : `<div><h2>${loading?'正在获取天气…':'还没有今日天气'}</h2><p>${loading?'正在查询气温和体感温度。':'可以重试，或手动填写温度。'}</p></div>`}
      <div class="weather-actions">${act('refresh',loading?'更新中':manual?'联网更新':'刷新','refresh')}${act('manual','手填温度','edit')}</div>
    </div>
    <div class="yesterday">昨天 · ${y?`最高 ${y.max}°　最低 ${y.min}°　${y.origin==='average'?'平均体感':'记录体感'} ${y.feels}°`:loading?'正在获取气温…':'暂无气温记录'}</div>
    ${hourlyView(w,period,expanded)}
    ${w && !manual?`<div class="credit"><span>${w.hourly?.length?'水滴表示降水概率':'暂无逐小时预报'}</span><span>${clock(w.updatedAt)} 更新 · ${source}</span></div>`:''}
  </section>${error ? `<p class="notice">${esc(error)}${w?' 目前显示上次保存的数据。':''}</p>`:''}`
}

function suggestion({w,example}) {
  const sample = !w
  const rec = advice(w || {feels:example})
  return `<section class="card base">
    ${cardTitle('sparkle',sample?'穿搭参考':'基础穿搭建议',sample?'<small>示例 · 非实时天气</small>':`<small>按体感 ${Math.round(w.feels)}℃</small>`)}
    ${sample ? `<div class="samples">${[8,15,21,25,30].map(t=>act('sample',t+'℃','',t===example?'chip active':'chip',t)).join('')}</div>`:''}
    <div class="looks">${rec.items.map(k=>`<div>${garment(k)}</div>`).join('')}</div>
    <h3>${rec.title}</h3><p>${rec.detail}</p>
  </section>`
}

const thumb = (item,clothes) => `<div class="thumb">${picture(clothes.find(c=>c.id===item.id)||item)}</div>`
function personal({w,logs,clothes,date}) {
  const {matches,days} = recommend(w||{date},logs,clothes)
  let html
  if (matches.length) {
    html = matches.map(l=>`<div class="match">
      <div class="mini">${l.items.map(i=>thumb(i,clothes)).join('')}</div>
      <h3>${l.items.map(i=>esc(i.name)).join(' · ')}</h3>
      <p>${esc(l.date)} · ${l.origin==='average'?'日均体感':'体感'} ${l.weather.feels}℃ · 合适<br>与今天相差 ${Number(Math.abs(w.feels-l.weather.feels).toFixed(1))}℃</p>
      ${act('reuse','今天穿这套','check','outline',l.id)}</div>`).join('')
  } else {
    const total = new Set(logs.filter(l=>l.date<=date).map(l=>l.date)).size
    const detail = !w && days>=3 ? '更新天气或手填温度，就能对比以前的穿搭。'
      : days>=3 ? '暂无体感相差 4℃ 以内、评价合适且衣物齐全的搭配。今天可以参考基础建议。'
      : '记录满 3 天后，从下一天开始，优先推荐相近温度下穿得合适的那一套。'
    html = `<div class="progress-box">
      <div class="progress-symbol">${icon('hanger',46)}${icon('heart',19)}</div>
      <h3>${days>=3?'还没有相似的搭配':`已记录 ${Math.min(3,total)} / 3 天`}</h3>
      ${days<3?`<div class="meter">${[0,1,2].map(i=>`<i class="${total>i?'filled':''}"></i>`).join('')}</div>`:''}
      <p>${detail}</p>
      ${clothes.length?act('log','记录或补记','plus','outline'):act('new','添加第一件衣物','plus','outline')}
    </div>`
  }
  return `<section class="card history">${cardTitle('heart','专属推荐',act('demo','体验推荐','','plain demo'))}${html}</section>`
}

export function today(s) {
  const has = s.logs.some(l=>l.date===s.date)
  const day = new Date(s.date+'T12:00:00').toLocaleDateString('zh-CN',{weekday:'long'})
  return title('今日穿搭',shortDate(s.date)+' · '+day,act('log',has?'编辑今日穿搭':'记录穿搭',has?'edit':'plus','primary'))
    +weatherView(s)+`<div class="panes">${suggestion(s)}${personal(s)}</div>`
}

export function groups(clothes) {
  return Object.keys(categoriesFor(clothes)).map(kind=>({kind,list:clothes.filter(c=>c.kind===kind)})).filter(g=>g.list.length)
}

export function wardrobe({clothes,filter}) {
  const categories=groups(clothes)
  const labels=categoriesFor(clothes)
  const pills=['',...categories.map(g=>g.kind)].map(k=>
    `<button data-action="filter" data-value="${esc(k)}" class="chip ${k===filter?'active':''}" aria-pressed="${k===filter}">${esc(labels[k])||'全部'}</button>`).join('')
  const shelves=categories.filter(g=>!filter||filter===g.kind).map(({kind,list})=>
    `<section class="shelf" aria-label="${esc(labels[kind])}">
      <div class="card-heading"><h2>${esc(labels[kind])} <small>${list.length} 件</small></h2>
        <button class="add-kind" data-action="new" data-value="${esc(kind)}" aria-label="添加${esc(labels[kind])}">${icon('plus',19)}</button>
      </div>
      <div class="collection" tabindex="0" role="group" aria-label="${esc(labels[kind])}单品">
        ${list.map(c=>act('edit',`<div class="tile">${picture(c)}</div><b>${esc(c.name)}</b>`,'','piece',c.id)).join('')}
      </div>
    </section>`).join('')
  return title('我的衣柜','共 '+clothes.length+' 件衣物',act('new','添加衣物','plus','primary')) +
    (clothes.length ? `<div class="scroll-chips" role="group" aria-label="衣物分类">${pills}</div>${shelves}`
    : `<section class="card empty"><div class="looks">${['shirt','jacket','pants'].map(k=>`<div>${garment(k)}</div>`).join('')}</div>
      <h2>从常穿的那件开始</h2><p>给衣物取个名字，挑一个分类，配上自己的照片。</p>${act('new','添加第一件衣物','plus','outline')}</section>`)
}

export function diary({logs,clothes}) {
  return title('穿搭日记','共记录 '+logs.length+' 天',act('log','记录穿搭','plus','primary')) +
    (logs.length ? `<div class="diary">${logs.map(l=>`<article class="card">
      <div class="card-heading"><h2>${esc(l.date)}</h2>${act('editLog','编辑','edit','plain',l.id)}</div>
      <div class="meta"><span class="tag ${l.feeling}">${feelings[l.feeling]}</span>${esc(l.place)} · ${l.weather.min}° ~ ${l.weather.max}° · ${l.origin==='average'?'日均体感':'体感'} ${l.weather.feels}℃</div>
      <div class="mini">${l.items.map(i=>thumb(i,clothes)).join('')}</div>
      <h3>${l.items.map(i=>esc(i.name)).join(' · ')}</h3>
      ${l.note?`<p>${esc(l.note)}</p>`:''}
      ${l.itemIds.every(id=>clothes.some(c=>c.id===id))?act('reuse','今天穿这套','check','outline',l.id):'<p>有衣物已移出衣柜，这套搭配不再参与推荐。</p>'}
    </article>`).join('')}</div>` :
    `<section class="card empty"><div class="progress-symbol">${icon('book',40)}</div>
    <h2>记下今天的搭配</h2><p>选择衣物和穿着感受，也可以补记以前的穿搭。</p>${act('log','开始记录','plus','outline')}</section>`)
}
