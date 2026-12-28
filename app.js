import { refine } from './refine.js'
import { cutout } from './cutout.js'
import { garment } from './wardrobe-art.js'
import { requestTemperatures, matchKey, previousDate, priorWeather } from './backfill.js'
import { recommend, styles, comfortLabels } from './recommend.js'
import { DEFAULT_PLACE, searchPlaces, shouldLocate, locate, labelPosition, forecast, resolvePlace, weatherOnDate } from './weather.js'
import { icon } from './icons.js'
import { today, wardrobe, diary, outfitShortcuts, esc, act, types, feelings, picture, groups, classification, categoriesFor } from './views.js'
import { loadAll, save, setPref, remove, photo, restore, validateBackup, mergePlan } from './storage.js'

const $ = q => document.querySelector(q)
const main = $('#app'), modal = $('dialog'), panel = $('#panel')
const pages = {today, wardrobe, diary}
const tabs = [['today','今日推荐','sun'],['wardrobe','我的衣柜','shirt'],['diary','穿搭日记','book']]
const localDate = () => {
  const d = new Date()
  return new Date(d.getTime()-d.getTimezoneOffset()*60000).toISOString().slice(0,10)
}
let s = {page:'today',plan:'now',comfort:'normal',query:'',journal:'',feelFilter:'', period:'next', expanded:false, date:localDate(), place:DEFAULT_PLACE, filter:'', example:21, logs:[], clothes:[]}
let toastTimer, requestId=0, modalId=0, lastFetch=0, day=localDate()
let locationVersion=0
let places=[], clothing, draft, backup, confirmAction
const logAt = date => s.logs.find(l=>l.date===date)
const find = id => s.clothes.find(c=>c.id===id)

function toast(message) {
  const el = $('#toast')
  el.textContent = message
  el.hidden = false
  clearTimeout(toastTimer)
  toastTimer = setTimeout(()=>{el.hidden=true},3500)
}
function fail(error) {
  const msg = error.message||'操作没有完成，请重试。'
  if (modal.open && $('#error')) $('#error').textContent = msg
  else toast(msg)
  if (modal.open && $('#error')?.textContent) $('#error').scrollIntoView({block:'nearest'})
}
function show(title,content) {
  modalId++
  panel.innerHTML = `<div class="modal-head"><h2 id="dialogTitle">${title}</h2>
    <button type="button" data-action="close" aria-label="关闭" class="round">${icon('close')}</button></div>
    <div class="body">${content}<p role="alert" id="error"></p></div>`
  if (!modal.open) modal.showModal()
  modal.scrollTop = 0
}
function confirmBox(title,text,button,fn) {
  confirmAction=fn
  show(title,`<p>${esc(text)}</p><div class="actions">${act('close','取消','','outline')}${act('confirm',button,'','primary')}</div>`)
}
// 手机端导航占据单独一行，整页在其上方滚动。桌面端仍放在顶栏。
const nav=$('nav'), screenArea=document.createElement('div')
screenArea.id='screenArea'
main.before(screenArea)
screenArea.append($('header'),main)
nav.innerHTML=tabs.map(([id,name,i])=>act(id,name,i,'nav-off')).join('')
const compact=matchMedia('(max-width:780px)')
function positionNav() {
  if (compact.matches) screenArea.after(nav)
  else $('.controls').before(nav)
}
positionNav()
compact.addEventListener('change',positionNav)

function render() {
  nav.style.setProperty('--tab',tabs.findIndex(([id])=>id===s.page))
  for (const button of nav.children) {
    const active=button.dataset.action===s.page
    button.className=active?'nav-on':'nav-off'
    if (active) button.setAttribute('aria-current','page')
    else button.removeAttribute('aria-current')
  }
  $('#place').setAttribute('aria-label','更换地点，'+(s.locating?'正在定位':s.place.name))
  $('#place').innerHTML = icon('pin',18)+'<span>'+esc(s.locating?'正在定位…':s.place.name)+'</span>'+icon('down',15)
  $('[data-action="settings"]').innerHTML = icon('settings')
  const warn=s.storeError?'<div class="notice">暂时无法读取本地数据，请检查浏览器的网站存储权限。'+act('retryStore','重试读取')+'</div>':''
  const help=(!s.storeError && s.page==='wardrobe')?
    '<div class="backup-line"><span>'+esc(location.protocol==='file:'?'本地文件版 · 数据保存在此浏览器':'数据保存在此浏览器')+'</span>'+act('settings',s.clothes.length?'备份与恢复':'找回以前的衣物')+'</div>':''
  main.innerHTML = warn+pages[s.page](s)+help
  if (s.page==='wardrobe') {
    const bar=$('.scroll-chips'), selected=$('.scroll-chips .active')
    if (bar && selected) bar.scrollLeft=selected.offsetLeft-bar.offsetLeft-(bar.clientWidth-selected.clientWidth)/2
  }
}
function go(page) {
  if (s.page!==page) $('#toast').hidden=true
  s.page=page
  render()
  screenArea.scrollTop=0
  window.scrollTo(0,0)
}
async function reload(message) {
  const {clothes,logs} = await loadAll()
  s.clothes=clothes
  s.logs=logs
  s.filter=''
  modal.close()
  render()
  if (message) toast(message)
}
const cacheKey = () => [s.place.lat,s.place.lon].join(',')
function lastDay(cache) {
  const log=logAt(previousDate(s.date))
  return priorWeather(s.date,cacheKey(),cache,log?.place===s.place.name && log.place!=='当前位置'?log:null)
}
async function cacheWeather() {
  await setPref('weather',{place:cacheKey(),day:localDate(),value:s.w,yesterday:s.yesterday})
}
async function update() {
  const id=++requestId
  s.loading=true
  s.error=''
  lastFetch=Date.now()
  if (s.page==='today') render()
  try {
    const result = await forecast(s.place)
    if (id!==requestId) return
    s.date=result.date
    s.yesterday=result.yesterday || lastDay({place:cacheKey(),value:s.w,yesterday:s.yesterday})
    s.w=result
    await cacheWeather().catch(fail)
  } catch(e) {
    if (id===requestId) s.error=e.message
  } finally {
    if (id===requestId) {s.loading=false; if(s.page==='today') render()}
  }
}
function tick() {
  if (document.hidden || s.locating) return
  if (day!==localDate()) {
    day=localDate()
    s.plan='now'
    s.date=day
    s.yesterday=lastDay({place:cacheKey(),value:s.w})
    s.w=null
    update()
  } else if (!s.loading && !s.w?.manual && Date.now()-lastFetch>(s.w?900000:300000)) update()
}
async function startLocation() {
  const version=++locationVersion
  s.locating=true
  render()
  try {
    const place=labelPosition(await locate())
    if (version!==locationVersion) return
    if (cacheKey()===[place.lat,place.lon].join(',')) return
    await changePlace(place,true,true)
  } catch (e) {
    if (version===locationVersion) toast(e.message+' 暂用'+s.place.name+'。')
  } finally {
    if (version===locationVersion) {
      s.locating=false
      render()
      if (!s.w?.manual) update()
    }
  }
}
function cancelLocation() {
  if (!s.locating) return
  locationVersion++
  s.locating=false
  render()
  if (!s.w?.manual) update()
}
async function changePlace(place,auto=false,background=false) {
  locationVersion++
  s.locating=false
  requestId++
  s.plan='now'
  s.period="next"
  s.expanded=false
  s.place=place
  s.date=localDate()
  s.w=null
  s.yesterday=lastDay(null)
  if (!background) {modal.close(); go('today')}
  else render()
  await setPref('place',{...place,auto}).catch(fail)
  update()
}
function placeList(list) {
  places=list
  $('#locations').innerHTML=list.length?list.map((p,i)=>act('choose',esc(p.name),'pin','location-row',i)).join(''):'未找到地点，请尝试城市名或拼音。'
}
function locationPanel() {
  cancelLocation()
  show('更换地点',`<form id="search" novalidate><div class="actions"><input aria-label="搜索城市" aria-describedby="searchError" name="term" required maxlength="60" placeholder="搜索城市或区县"><button class="primary">搜索</button></div><p role="alert" id="searchError"></p></form>
    ${act('gps','使用当前位置','locate','wide outline')}
    <p class="hint">选择城市后会固定使用该地点。点“使用当前位置”恢复每次打开时定位，只发送近似坐标给 Open-Meteo 查询天气。</p>
    <div id="locations" aria-live="polite"></div>`)
  const shortcuts=[DEFAULT_PLACE,{name:'广州市',lat:23.13,lon:113.26},{name:'深圳市',lat:22.54,lon:114.06},
    {name:'北京市',lat:39.9,lon:116.4},{name:'上海市',lat:31.23,lon:121.47},{name:'成都市',lat:30.66,lon:104.07}]
  placeList(shortcuts)
}

const temps = w => `<div class="fields">${[['min','最低'],['max','最高'],['feels','体感']].map(([key,label])=>
  `<label>${label} ℃<input name="${key}" type="number" step="0.1" min="-100" max="100" value="${w?.[key]??''}" required></label>`).join('')}</div>`
function temperatures(form) {
  const w=Object.fromEntries(['min','max','feels'].map(k=>[k,Number(form.get(k))]))
  if (w.min>w.max) throw new Error('最低温不能高于最高温。')
  return w
}
function manualPanel() {
  cancelLocation()
  show('手填今日温度',`<p class="hint">${esc(s.place.name)} · ${s.date}。可参考手机天气应用填写。系统会根据你填写的体感温度推荐穿搭。手填数据当天有效，点击“联网更新”可恢复实时天气和逐小时预报。</p>
    <form id="manual">
    <label>当前气温 ℃（选填）<input type="number" name="temp" step="0.1" min="-100" max="100" placeholder="不填时显示体感温度" value="${s.w?.temp??''}"></label>
    ${temps(s.w)}<button class="primary wide">查看穿搭建议</button></form>`)
}

function editClothing(item,fromLog=false,kind='jacket') {
  clothing = {...item,fromLog,original:item?.photo||''}
  show(item?'编辑衣物':'添加衣物',`<form id="garment">
    <div class="upload"><div class="thumb" id="preview"></div><div>
      <label class="outline file">${icon('photo')} 选择照片<input type="file" id="image" accept="image/*"></label>
      <label class="outline file camera">拍照<input type="file" id="camera" accept="image/*" capture="environment"></label>
      ${act('clearPhoto','移除照片','','plain danger')}</div></div>
    <div class="photo-tools">
      <div id="photoButtons" hidden></div>
      <small role="status" id="photoHint"></small>
    </div>
    <label>衣物名称<input name="name" required maxlength="40" value="${esc(item?.name)}" placeholder="为这件衣物取个名字"></label>
    <fieldset><legend>分类</legend><div class="choices">${Object.entries(categoriesFor(s.clothes)).map(([k,v])=>
      `<label><input type="radio" name="kind" value="${esc(k)}" ${k===(item?.kind||kind)?'checked':''}><span>${esc(v)}</span></label>`).join('')}
      <label><input type="radio" name="kind" value="+"><span>＋ 自定义分类</span></label></div>
      <input hidden id="newCategory" name="category" maxlength="16" aria-label="新分类名称" placeholder="分类名称，例如 羽绒服"></fieldset>
    ${item?`<label class="archive"><input type="checkbox" name="archived" ${item.archived?'checked':''}>收纳这件衣物，暂停推荐并保留日记</label>`:''}
    <div class="actions">${item?act('removeCloth','删除衣物','','plain danger'):''}<button type="submit" class="primary">保存衣物</button></div>
  </form>`)
  preview()
}
modal.addEventListener('close',()=>{
  if (!modal.open) {
    clothing?.job?.abort()
    clothing=null
  }
})

function preview(message='') {
  const {photo,job,processed}=clothing
  $('#preview').innerHTML=picture({photo})
  $('[data-action="clearPhoto"]').hidden=!photo || !!job
  $('#image').disabled=$('#camera').disabled=$('#garment button[type="submit"]').disabled=!!job
  const bar=$('#photoButtons')
  bar.hidden=!photo
  if (job) bar.innerHTML=act('cancelCut','取消抠图','','outline')
  else if (processed) {
    bar.innerHTML=['原图','抠图'].map((name,i)=>`<button type="button" data-action="choosePhoto" data-value="${i}" aria-pressed="${(processed===photo)===!!i}">${name}</button>`).join('')
  } else bar.innerHTML=act('cut','智能抠图','sparkle','outline')
  if (photo && !job) bar.insertAdjacentHTML('beforeend',act('refine',processed?'调整边界':'手动修边','edit','outline'))
  $('#photoHint').textContent=message || (processed?'可调整抠图边界或切换对比。保存后只保留选中版本。':
    photo?'本机去背景并自动居中，首次需加载约 7.5 MB。单件衣物平铺效果更好。':'照片选填，仅保存在当前浏览器。')
}

async function removeBackground() {
  const current=clothing, job=new AbortController()
  current.job=job
  preview('正在本机抠图，首次加载可能需要一些时间…')
  try {
    const result=await cutout(current.original,job.signal)
    if (!job.signal.aborted) {
      // 兼容浏览器暂时缓存的旧版抠图模块。
      current.photo=current.processed=result.photo || result
      current.autoLayer=result.layer
      current.editedLayer=null
    }
  } catch (err) {
    if (!job.signal.aborted) current.message=(/^[\u4e00-\u9fff]/.test(err.message)?err.message:'照片处理失败，请换张照片重试。')+' 原图已保留。'
  } finally {
    if (current.job===job && current===clothing && modal.open && $('#garment')) {
      current.job=null
      preview(current.message)
      current.message=''
    }
  }
}
async function saveCloth(form) {
  const name=form.get('name').trim()
  if (!name) throw new Error('请给这件衣物取个名字。')
  const id=clothing.id||('c'+Date.now().toString(36)+Math.random().toString(36).slice(2,9))
  const item={id,name,...(form.has('archived')?{archived:true}:{}),kind:form.get('kind')==='+'?classification(form.get('category')):form.get('kind'),photo:clothing.photo||'',created:clothing.created||Date.now()}
  const fromLog=clothing.fromLog
  await save('clothes',item)
  await reload()
  if (fromLog) {
    draft.itemIds.push(id)
    logForm()
  } else {
    s.query=''
    go('wardrobe')
    toast('衣物已保存')
  }
}
const filling=requestTemperatures()
function logKey(el) {
  return matchKey(el.elements.date.value,el.elements.place.value)
}
function logHint(el,text) {
  el.querySelector('[data-weather-hint]').textContent=text
}
function setLogWeather(el,w,origin,text) {
  for (const field of ['min','max','feels']) el.elements[field].value=w?.[field]??''
  draft.weather=w
  draft.origin=origin
  logHint(el,text)
}
async function fillLog(el,force=false) {
  const date=el.elements.date.value, place=el.elements.place.value.trim()
  const key=logKey(el)
  filling.cancel()
  const existing=logAt(date)
  if (!force && existing && existing.place===place) {
    setLogWeather(el,existing.weather,existing.origin,'已读取这一天原来保存的温度。')
    return
  }
  if (!force && date && date===s.yesterday?.date && place===s.place.name) {
    const y=s.yesterday
    setLogWeather(el,y,y.origin,y.origin==='average'?'已填入昨天的高低温和平均体感。':'已填入昨天在本机保存的温度。')
    return
  }
  if (date===s.date && place===s.place.name && s.w) {
    setLogWeather(el,s.w,s.w.manual?'manual':'current','已填入首页温度，可以调整。')
    return
  }
  if (force) logHint(el,'正在重新匹配 '+date+' 的天气…')
  else setLogWeather(el,null,null,'正在匹配 '+date+' 的天气…')
  if (!place || !date || date>s.date) {
    logHint(el,'请选择有效日期并填写城市。')
    return
  }
  try {
    const info=await filling.run(async()=>{
      const target=await resolvePlace(place,s.place)
      if (date===s.date) {
        const w=await forecast(target)
        return {weather:w,origin:'current',label:target.name+' · 当前体感'}
      }
      return {weather:await weatherOnDate(target,date,s.date),origin:'average',
        label:target.name+' · 当日高低温和全天平均体感'}
    })
    if (info && el.isConnected && modal.open && key===logKey(el)) {
      setLogWeather(el,info.weather,info.origin,info.label+'，可手动调整。')
    }
  } catch(e) {
    if (el.isConnected && modal.open && key===logKey(el))
      logHint(el,e.message+' 可重试或手动填写。')
  }
}
function changeLogDate(el,target) {
  filling.cancel()
  if (logAt(target)) return openLog(target)
  const values=readLog(new FormData(el))
  draft={...values,date:target,id:null,weather:null,origin:null}
  logForm()
}

function openLog(date=s.date, reuse) {
  cancelLocation()
  const old=logAt(date)
  draft={id:old?.id, date, origin:old?old.origin:date===s.date&&s.w?(s.w.manual?"manual":"current"):null, place:old?.place??s.place.name, weather:old?.weather??(date===s.date?s.w:null),
    feeling:old?.feeling||'', note:old?.note||'', itemIds:[...(reuse?.itemIds||old?.itemIds||[])]}
  logForm()
}
function setItems(ids) {
  const selected=new Set(ids)
  for (const input of $('#log').querySelectorAll('input[name=item]')) input.checked=selected.has(input.value)
}
function copyOutfit(date) {
  const log=logAt(date), form=$('#log')
  if (!log || date>=s.date || form.elements.date.value!==s.date ||
      !log.itemIds.every(id=>find(id) && !find(id).archived)) {
    throw new Error('这套搭配当前不可用，请重新选择。')
  }
  draft.beforeCopy=new FormData(form).getAll('item')
  setItems(log.itemIds)
  const status=$('.reuse-status')
  status.hidden=false
  status.querySelector('span').textContent='已选 '+date+' 的衣物 · '+log.itemIds.map(id=>find(id).name).join(' + ')
}
function logForm() {
  const prev=draft.itemIds.filter(id=>!find(id))
  show(draft.id?'编辑穿搭':'记录穿搭',`<form id="log">
    <div class="pair"><label>日期<input type="date" name="date" required value="${draft.date}" max="${s.date}"></label>
    <label>地点（可修改）<input name="place" value="${esc(draft.place)}" required maxlength="100"></label></div>
    <div class="date-tools">${act('logDate','昨天','','chip',previousDate(s.date))}${act('logDate','今天','','chip',s.date)}
      ${act('resetWeather','重新匹配','refresh')}</div>
    ${draft.id?'<p class="hint">这一天已有日记，保存将更新这一天的搭配。</p>':''}
    <p class="hint" data-weather-hint aria-live="polite">${draft.origin==='average'?'体感为当天平均值，可手动修改。':draft.id?'已保留原记录的温度。':draft.origin==='manual'?'已使用手填温度。':'已使用首页温度，补记时按日期和城市自动匹配。'}</p>
    ${temps(draft.weather)}
    <div class="card-heading"><b>选择衣物</b>${act('addInLog',s.clothes.length?'再添一件':'添加第一件衣物','plus')}</div>
    ${draft.date===s.date?outfitShortcuts(s):''}
    ${prev.length?'<p class="notice">有衣物已移出衣柜，再次保存只保留本次选中的衣物。</p>':''}
    <div class="pick-list">${groups(s.clothes).map(({kind,list})=>`<div class="pick-title">${esc(categoriesFor(s.clothes)[kind])}</div>
    <div class="pick">${list.map(c=>`<label><input type="checkbox" name="item" value="${c.id}" ${draft.itemIds.includes(c.id)?'checked':''}>
      <span><span class="thumb">${picture(c)}</span><span>${esc(c.name)}${c.archived?'（已收纳）':''}</span></span></label>`).join('')}</div>`).join('')}</div>
    <fieldset><legend>穿着感受</legend><div class="choices">${Object.entries(feelings).map(([k,label])=>
      `<label><input type="radio" required name="feel" value="${k}" ${k===draft.feeling?'checked':''}><span>${label}</span></label>`).join('')}</div></fieldset>
    <label>备注（选填）<input name="note" placeholder="例如 早上出门刚好，下午有点热" maxlength="160" value="${esc(draft.note)}"></label>
    <div class="actions">${draft.id?act('removeLog','删除记录','','plain danger'):''}<button class="primary" type="submit">保存穿搭</button></div>
  </form>`)
  if (!draft.weather || ['min','max','feels'].every(k=>draft.weather[k]==='')) fillLog($('#log'))
}
function readLog(form) {
  return {date:form.get('date'),place:form.get('place').trim(),feeling:form.get('feel'),note:form.get('note').trim(),
    itemIds:form.getAll('item'),weather:Object.fromEntries(['min','max','feels'].map(k=>[k,form.get(k)]))}
}
async function saveLog(form) {
  const l=readLog(form)
  if (l.date>s.date || !l.place) throw new Error('请填写有效的日期和地点。')
  if (!l.itemIds.length) throw new Error('请至少选一件衣物。')
  if (l.date!==draft.date) throw new Error('日期刚刚改变，请确认温度后重新保存。')
  const items=l.itemIds.map(id=>{const {name,kind}=find(id);return {id,name,kind}})
  await save('logs',{...l,id:l.date,items,weather:temperatures(form),origin:draft.origin||'manual'})
  s.journal=s.feelFilter=''
  await reload('穿搭已保存')
  go('diary')
}

function storageLabel() {
  if (location.protocol==='file:') return '本地文件版 · 此浏览器'
  return (location.protocol==='https:'?'在线版':'本机或局域网版')+' · '+location.host
}
function settingsPanel() {
  const supports=Boolean(navigator.storage?.persist && navigator.storage?.persisted)
  show('设置与数据',`<div class="data-summary"><small>${esc(storageLabel())}</small>
    <h3>${s.storeError?'本地存储当前不可用':s.clothes.length+' 件衣物 · '+s.logs.length+' 天记录'}</h3>
    <p>衣物和日记在点击保存后写入此浏览器。不同设备、浏览器和打开地址各有一份数据。</p></div>
    <p class="hint" id="capacity"></p>
    <h3>找回以前的记录</h3>
    <p class="hint">如果之前用的是在线版，请在原设备和浏览器打开原网址。如果之前用的是单文件版，请在原浏览器打开当时使用的 HTML 文件。在能看到记录的页面导出备份，再回这里导入。请先保留旧页面，别清除网站数据。</p>
    ${s.storeError?act('retryStore','重试读取','','primary wide'):`
    ${act('export','导出备份','','primary wide')}
    <label class="file wide outline">导入备份<input type="file" id="import" accept="application/json,.json"></label>
    <p class="hint">支持导入旧版备份。备份含照片和地点名称，请勿上传至公开仓库。</p>
    ${supports?'<div id="keepData"></div>':''}`}
    ${act('demo','体验推荐','','plain demo')}
    <details><summary>推荐依据与天气来源</summary>
      <p>记录 3 个不同日期即可解锁，今天保存后立即计入。推荐今天时只参考昨天及更早的记录，推荐明天时也参考今天。系统从体感相差不超过 4℃、评价合适且衣物齐全的搭配中选择。体感、最低温、最高温各占 60%、20%、20%，相同组合只显示一次，超过 3 套可展开查看。收纳的衣物不参与推荐。</p>
      <p>白天按当地 08:00 至 20:00 之前各整点平均体感选衣。怕冷按低 2℃ 选衣，怕热按高 2℃ 选衣，低于 5℃ 时不减保暖层。仅基础建议使用此调整，历史匹配采用实际体感。若同一套搭配在更接近的温度下曾偏冷或偏热，会额外提醒。</p>
      <p class="hint">天气与地名查询由 <a href="https://open-meteo.com/" target="_blank" rel="noopener noreferrer">Open-Meteo</a> 提供，地点数据来自 GeoNames。非预设城市会发送地名，使用定位时只保存近似坐标。</p>
    </details>`)
  const capacity=$('#capacity')
  if (navigator.storage?.estimate) navigator.storage.estimate().then(({usage})=>{
    if(Number.isFinite(usage)) capacity.textContent='此网站在浏览器中约占 '+(usage/1048576).toFixed(1)+' MB（含缓存）。'
  }).catch(()=>{})
  const slot=$('#keepData')
  if (slot) navigator.storage.persisted().then(ok=>{
    slot.innerHTML=ok?'<p class="hint">浏览器已开启持久存储。主动清理或换设备仍需备份。</p>'
      :act('keep','申请浏览器持久存储','','plain')+'<p class="hint">减少空间不足时被自动清理的风险。仍建议定期导出备份。</p>'
  }).catch(()=>{})
}

async function requestPersistence() {
  const slot=$('#keepData')
  const ok=await navigator.storage.persist().catch(()=>false)
  if (slot) slot.textContent=ok?'已获持久存储权限。换设备或主动清理前仍需导出备份。':'浏览器未授予持久存储权限。请定期导出备份。'
}

function previewMatches() {
  const prior=previousDate(s.date)
  const dates=[prior,previousDate(prior),previousDate(previousDate(prior))]
  const combos=[['shirt','jacket','pants'],['tee','shorts'],['sweater','coat','pants']]
  const sample=dates.map((date,i)=>({date,itemIds:combos[i],feeling:'fit',
    weather:{min:[15,25,7][i],max:[23,32,14][i],feels:[19,28,10][i]}}))
  const closet=Object.keys(types).map(id=>({id}))
  show('体验专属推荐',`<p class="hint">下面是独立示例，假设过去三天穿过三套合适的搭配，体感分别为 19℃、28℃、10℃。示例不会写进你的衣柜或日记。</p>
    <label class="try-temp">模拟今天的体感 <output id="degree"></output>
      <input id="tryTemp" type="range" min="0" max="36" value="20"></label>
    <div id="demoResult" aria-live="polite"></div>`)
  function refreshDemo() {
    const feels=Number($('#tryTemp').value)
    $('#degree').textContent=feels+'℃'
    const [match]=recommend({date:s.date,min:feels-4,max:feels+4,feels},sample,closet).matches
    $('#demoResult').innerHTML=match?`<div class="looks">${match.itemIds.map(kind=>'<div>'+garment(kind)+'</div>').join('')}</div>
      <h3>${match.itemIds.map(k=>types[k]).join(' + ')}</h3>
      <p>示例记录 · ${match.date} · 体感 ${match.weather.feels}℃，相差 ${Math.abs(match.weather.feels-feels)}℃。</p>`
      :'<p>示例中没有相差 4℃ 以内的搭配。试试把温度调到 19℃。</p>'
  }
  $('#tryTemp').addEventListener('input',refreshDemo)
  refreshDemo()
}
function download() {
  if (s.storeError) return
  const data={version:1,clothes:s.clothes,logs:s.logs}
  const a=document.createElement('a')
  a.href=URL.createObjectURL(new Blob([JSON.stringify(data)],{type:'application/json'}))
  a.download='wear-what-today-'+s.date+'.backup.json'
  a.click()
  setTimeout(()=>URL.revokeObjectURL(a.href),30000)
}

function switchPeriod(period,expand) {
  s.period=period
  s.expanded=expand
  render()
  if (expand) $('.hours')?.focus({preventScroll:true})
}
const actions={
  replaceBackup:()=>confirmBox('覆盖重复项？','本机同编号的衣物、同日期的穿搭会被备份内容替换。建议先导出当前数据。','确认覆盖',async()=>{await restore(backup,true);backup=null;await reload('已合并备份')}),
  keep:requestPersistence, retryStore:()=>location.reload(), demo:previewMatches,
  logDate:v=>{if(v!==draft.date) changeLogDate($('#log'),v)},
  resetWeather:()=>fillLog($('#log'),true),
  plan:v=>{s.plan=v;render()},
  hours:v=>switchPeriod(v,s.expanded),
  expand:()=>switchPeriod(s.period,!s.expanded),
  close:()=>modal.close(), confirm:()=>confirmAction(),
  style:async v=>{
    if (!Object.hasOwn(styles,v)) return
    s.style=v
    render()
    await setPref('style',v)
  },
  sample:v=>{s.example=Number(v);render()},filter:v=>{s.filter=v;render()},
  refresh:()=>s.locating?cancelLocation():update(),manual:manualPanel,location:locationPanel,settings:settingsPanel,export:download,
  choose:v=>changePlace(places[Number(v)]),
  gps:async(_,b)=>{
    const id=modalId
    b.textContent='正在定位…'
    try {const place=labelPosition(await locate()); if (id===modalId && modal.open) await changePlace(place,true)}
    finally {b.textContent='使用当前位置'}
  },
  new:v=>editClothing(null,false,v||s.filter||'jacket'), edit:id=>editClothing(find(id)),
  addInLog:()=>{
    if ($('#log')) Object.assign(draft,readLog(new FormData($('#log'))))
    editClothing(null,true)
  },
  cut:removeBackground,
  refine:async()=>{
    const current=clothing
    const result=await refine(current,()=>current===clothing && modal.open)
    if (!result || current!==clothing) return
    current.editedLayer=result.layer
    current.photo=current.processed=result.photo
    preview('已调整边界。点击“保存衣物”保留当前版本。')
  },
  cancelCut:()=>{clothing.job?.abort();clothing.job=null;preview('已保留原图。')},
  choosePhoto:v=>{clothing.photo=v==='1'?clothing.processed:clothing.original;preview()},
  clearPhoto:()=>{clothing.editedLayer=clothing.autoLayer=null;clothing.photo=clothing.original=clothing.processed='';preview()},
  removeCloth:()=>confirmBox('删除这件衣物？','将删除本机照片，保留日记中的衣物名称，相关搭配不再参与推荐。','删除衣物',
    async()=>{await remove('clothes',clothing.id);await reload('衣物已删除')}),
  copyOutfit,
  undoOutfit:()=>{
    setItems(draft.beforeCopy)
    $('.reuse-status').hidden=true
  },
  log:()=>openLog(),editLog:v=>openLog(v),reuse:v=>openLog(s.date,logAt(v)),
  removeLog:()=>confirmBox('删除这篇日记？',draft.date+' 的穿搭和评价会一起删除。','删除记录',
    async()=>{await remove('logs',draft.id);await reload('日记已删除')})
}

document.addEventListener('click',async event=>{
  const b=event.target.closest('button[data-action]')
  if (!b || b.disabled) return
  const a=b.dataset.action
  if (Object.hasOwn(pages,a)) return go(a)
  if ($('#error')) $('#error').textContent=''
  b.disabled=true
  try {await actions[a](b.dataset.value,b)} catch(e) {fail(e)} finally {b.disabled=false}
})
main.addEventListener('change',event=>{
  const key=event.target.dataset.choice, value=event.target.value
  if (key==='comfort' && Object.hasOwn(comfortLabels,value)) {
    s.comfort=value
    setPref('comfort',value).catch(fail)
  } else if (key==='feelFilter') s.feelFilter=value
  else return
  render()
  $('select[data-choice="'+key+'"]')?.focus({preventScroll:true})
})
// 复用正在输入的节点，保留中文输入法组合状态和光标。
main.addEventListener('input',event=>{
  const input=event.target, key=input.dataset.search
  if (!['query','journal'].includes(key)) return
  s[key]=input.value
  const next=document.createElement('template')
  next.innerHTML=pages[s.page](s)
  const old=main.querySelectorAll('.shelf,.diary,.no-results')
  old.forEach(n=>n.remove())
  for(const section of next.content.querySelectorAll('.shelf,.diary,.no-results'))
    main.insertBefore(section,main.querySelector('.backup-line'))
})
panel.addEventListener('submit',async event=>{
  event.preventDefault()
  const el=event.target, form=new FormData(el), b=el.querySelector('button:not([type="button"])')
  b.disabled=true
  $('#error').textContent=''
  try {
    if (el.id==='search') {
      if (!form.get('term').trim()) {
        $('#searchError').textContent='请先输入城市或区县名称。'
        el.elements.term.focus()
        return
      }
      $('#locations').textContent='正在搜索…'
      const list=await searchPlaces(form.get('term'))
      if (el.isConnected) placeList(list)
    } else if (el.id==='manual') {
      const temp=temperatures(form)
      if (form.get("temp")!=="") temp.temp=Number(form.get("temp"))
      requestId++
      s.loading=false
      s.error=''
      s.plan="now"
      s.w={...temp,date:s.date,updatedAt:Date.now(),manual:true}
      modal.close()
      render()
      await cacheWeather()
    } else if (el.id==='garment') await saveCloth(form)
    else if (el.id==='log') await saveLog(form)
  } catch(e) {
    if (el.id==='search' && el.isConnected) placeList([DEFAULT_PLACE])
    fail(e)
  } finally {b.disabled=false}
})
panel.addEventListener('input',event=>{
  const el=event.target
  if (el.form?.id==='search') $('#searchError').textContent=''
  if (el.form?.id!=='log') return
  if (['min','max','feels'].includes(el.name)) {
    filling.cancel()
    draft.origin='manual'
    logHint(el.form,'已手动调整，以填写的数值为准。')
  }
  if (el.name==='place' || el.name==='date') filling.cancel()
})
panel.addEventListener('change',async event=>{
  const el=event.target
  try {
    if (el.name==='kind') {
      const input=$('#newCategory')
      input.hidden=el.value!=='+'
      if (!input.hidden) input.focus()
    }
    if (el.form?.id==='log') {
      if (el.id==='outfitDate' && el.value) {
        const date=el.value
        el.value=''
        copyOutfit(date)
      }
      if (el.name==='item' && $('.reuse-status')) $('.reuse-status').hidden=true
      if (el.name==='date' && el.validity.valid && el.value!==draft.date) changeLogDate(el.form,el.value)
      if (el.name==='place') {
        draft.place=el.value.trim()
        await fillLog(el.form)
      }
    }
    if (!el.files?.[0]) return
    const file=el.files[0]
    if (el.id==='image' || el.id==='camera') {
      const current=clothing
      el.value=''
      const controls=[...el.form.querySelectorAll('button,input[type="file"]')]
      controls.forEach(b=>b.disabled=true)
      $('#error').textContent=''
      try {
        const result=await photo(file)
        if (el.isConnected && current===clothing && modal.open) {
          current.photo=current.original=result
          current.editedLayer=current.autoLayer=null
          current.processed=''
          preview()
        }
      } finally {controls.forEach(b=>b.disabled=false)}
    } else if (el.id==='import') {
      let data
      try {data=JSON.parse(await file.text())} catch {throw new Error('无法打开文件，请选择 JSON 备份。')}
      if (!el.isConnected) return
      backup=validateBackup(data,Object.keys(types))
      const existing=await loadAll()
      if (!el.isConnected || !modal.open) return
      const plan=mergePlan(backup,existing)
      confirmBox('导入备份？',`新增 ${plan.clothes.length} 件衣物、${plan.logs.length} 天日记。保留本机已有的同编号衣物和同日期日记。原有数据不会被覆盖。`,'仅导入新增',
        async()=>{await restore(plan);backup=null;await reload('备份已导入')})
      if (plan.logs.length!==backup.logs.length || plan.clothes.length!==backup.clothes.length)
        $('.body').insertAdjacentHTML('beforeend',act('replaceBackup','改用备份覆盖重复项','','plain danger wide'))
    }
  } catch (e) {fail(e)}
})
async function start() {
  try {
    const {clothes,logs,prefs}=await loadAll()
    s.clothes=clothes
    s.logs=logs
    s.comfort=Object.hasOwn(comfortLabels,prefs.comfort)?prefs.comfort:'normal'
    s.style=Object.hasOwn(styles,prefs.style)?prefs.style:'neutral'
    s.place=labelPosition(prefs.place||DEFAULT_PLACE)
    const cached=prefs.weather
    if (cached?.day===day && cached.place===cacheKey()) {
      s.w=cached.value
      s.date=s.w.date
    }
    s.yesterday=lastDay(cached)
  } catch {s.storeError=true}
  if (shouldLocate(s.place)) startLocation()
  else {
    render()
    if (!s.w?.manual) update()
  }
  setInterval(tick,60000)
  document.addEventListener('visibilitychange',async()=>{
    tick()
    if (document.hidden || modal.open || s.storeError) return
    try {
      const {clothes,logs}=await loadAll()
      if (modal.open || document.hidden) return
      s.clothes=clothes
      s.logs=logs
      if (s.filter && !clothes.some(c=>c.kind===s.filter)) s.filter=''
      render()
    } catch {toast('暂时无法刷新衣柜，已保留上一次读到的内容。')}
  })
  window.addEventListener('online',()=>{if (!s.locating && !s.w?.manual) update()})
}
start()
