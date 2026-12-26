import { centered } from './cutout.js'
// 只存储在当前浏览器。一次操作只写受影响的条目。
const names = ['clothes', 'logs', 'prefs']
let connection
function open() {
  if (!connection) connection = new Promise((resolve, reject) => {
    const req = indexedDB.open('wear-what-today-wardrobe', 1)
    req.onupgradeneeded = () => names.forEach(name => req.result.createObjectStore(name, {keyPath:'id'}))
    req.onsuccess = () => resolve(req.result)
    req.onerror = () => reject(req.error)
  })
  return connection
}

async function run(tables, mode, action) {
  const db = await open()
  return new Promise((resolve, reject) => {
    const tx = db.transaction(tables, mode)
    tx.onabort = () => reject(new Error(tx.error?.name === 'QuotaExceededError'
      ? '设备存储空间不足，请先备份并清理空间。' : '保存失败，请检查浏览器的存储权限。'))
    const requests = action(name => tx.objectStore(name))
    tx.oncomplete = () => resolve(requests?.map(r => r.result))
  })
}

export async function loadAll() {
  const [clothes, logs, prefs] = await run(names, 'readonly', get => names.map(n => get(n).getAll()))
  return {clothes:clothes.sort((a,b) => b.created-a.created),
          logs:logs.sort((a,b) => b.date.localeCompare(a.date)), prefs:Object.fromEntries(prefs.map(p => [p.id,p.value]))}
}
export const save = (store, row) => run(store, 'readwrite', get => {get(store).put(row)})
export const remove = (store, id) => run(store, 'readwrite', get => {get(store).delete(id)})
export const setPref = (id, value) => save('prefs', {id, value})

export async function photo(file) {
  if (!file || !file.type.startsWith('image/') || file.size > 25 * 1024 * 1024)
    throw new Error('请选择小于 25 MB 的照片。')
  const image = new Image()
  image.src = URL.createObjectURL(file)
  try {
    await image.decode()
    const ratio = Math.min(1, 960 / Math.max(image.naturalWidth, image.naturalHeight))
    const canvas = document.createElement('canvas')
    canvas.width = Math.max(1, Math.round(image.naturalWidth * ratio))
    canvas.height = Math.max(1, Math.round(image.naturalHeight * ratio))
    const ctx = canvas.getContext('2d')
    ctx.drawImage(image,0,0,canvas.width,canvas.height)
    const data=ctx.getImageData(0,0,canvas.width,canvas.height).data
    if (data.some((v,i)=>i%4===3 && v<255)) return centered(ctx)
    return canvas.toDataURL('image/jpeg', .88)
  } catch {
    throw new Error('无法读取照片，请换一张 JPG、PNG 或 WebP 图片。')
  } finally {
    URL.revokeObjectURL(image.src)
  }
}

// 手动转移数据。排除坐标、定位结果和缓存。导入前校验，失败不会写入半份备份。
export function validateBackup(data, kinds) {
  const bad = () => {throw new Error('请选择「今天穿什么」导出的完整 JSON 备份，旧版备份也可以导入。')}
  if (data?.version !== 1 || !Array.isArray(data.clothes) || !Array.isArray(data.logs)) bad()
  const text = (v,n) => typeof v === 'string' && v.length <= n
  const id = v => text(v,80) && /^[a-zA-Z0-9_-]+$/.test(v)
  const item = c => {
    if (!id(c?.id) || !text(c.name,40) || !c.name.trim() || !(kinds.includes(c.kind) ||
        (text(c.kind,23) && /^custom:[^\x00-\x1f]+$/.test(c.kind) && c.kind.slice(7).trim()))) bad()
    return {id:c.id, name:c.name, kind:c.kind}
  }
  const clothes = data.clothes.map(c => {
    if (c?.photo && !/^data:image\/(?:jpeg|png|webp);base64,[a-zA-Z0-9+/]+=*$/.test(c.photo)) bad()
    return {...item(c),...(c.archived===true?{archived:true}:{}),photo:c.photo ? String(c.photo) : '',created:Number(c.created)||0}
  })
  const logs = data.logs.map(l => {
    const w = l?.weather
    if (!text(l?.date,10) || !/^\d{4}-\d{2}-\d{2}$/.test(l.date) || !w ||
        ![w.min,w.max,w.feels].every(x => Number.isFinite(x) && Math.abs(x)<=100) || w.min>w.max ||
        !['cold','hot','fit'].includes(l.feeling) || !Array.isArray(l.items) || !l.items.length ||
        !text(l.note,160) || !text(l.place,100)) bad()
    const items = l.items.map(item)
    return {id:l.date, date:l.date, place:l.place, weather:{min:w.min,max:w.max,feels:w.feels},
      feeling:l.feeling, note:l.note, items, itemIds:items.map(i => i.id),
      ...(['average','current','manual'].includes(l.origin)?{origin:l.origin}:{})}
  })
  return {clothes,logs}
}

export function mergePlan(backup, existing) {
  function additions(table) {
    const used = new Set(existing[table].map(row=>row.id))
    return backup[table].filter(row=>!used.has(row.id))
  }
  return {clothes:additions('clothes'),logs:additions('logs')}
}

export const restore = ({clothes,logs},replace=false) => run(['clothes','logs'], 'readwrite', get => {
  const method=replace?'put':'add'
  clothes.forEach(c => get('clothes')[method](c))
  logs.forEach(l => get('logs')[method](l))
})
