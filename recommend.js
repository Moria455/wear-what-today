// 基于体感温度的起始经验值。分层原则见中国天气网
// https://www.weather.com.cn/life/2021/04/3457246.shtml
// 这些分档用于日常出门参考，不能用于判断严寒中的安全停留时间。
export const styles = {neutral:'通用',men:'男装',women:'女装'}
const layers = [
  [28, '透气短袖 + 短裤', ['tee','shorts'], '选宽松、易干的面料，户外注意遮阳。'],
  [23, '短袖 + 薄长裤', ['tee','pants'], '室外以透气为主，长时间待在空调房可带件薄衬衫。'],
  [18, '长袖衫 + 长裤', ['shirt','pants'], '长袖选透气的棉衬衫或薄打底衫。'],
  [15, '长袖衫 + 薄外套 + 长裤', ['shirt','jacket','pants'], '外搭选轻便的开衫或薄夹克，进室内方便脱下。'],
  [12, '针织衫 + 外套 + 长裤', ['sweater','jacket','pants'], '内搭薄打底衫，外套选挡风、方便穿脱的款式。'],
  [10, '毛衣 + 防风外套 + 长裤', ['sweater','jacket','pants'], '内搭长袖，选密织长裤，户外久坐可加一件马甲。'],
  [5, '毛衣 + 防风厚外套 + 厚长裤', ['sweater','jacket','warmPants'], '里面加长袖打底，早晚在户外可换轻薄羽绒服。'],
  [0, '毛衣 + 羽绒服 + 加绒裤', ['sweater','puffer','warmPants'], '贴身穿保暖打底，外出加围巾、手套和保暖鞋。'],
  [-10, '抓绒衫 + 厚羽绒服 + 保暖裤', ['sweater','puffer','warmPants'], '上下身都加保暖打底，外层挡风。戴帽子、围巾和手套，穿厚袜和保暖靴。'],
  [-Infinity, '厚毛衣 + 厚羽绒服 + 防风棉裤', ['sweater','puffer','warmPants'], '上身先穿排汗保暖内衣，再叠厚毛衣和防风羽绒服。防风棉裤里加一层保暖打底裤，戴护耳帽、围巾和连指手套，穿厚袜和保暖靴。尽量缩短户外停留时间。']
]
const variants = {
  men: {
    28:['短袖 T 恤 + 运动短裤'],23:['短袖 T 恤 + 薄休闲裤'],
    18:['长袖衬衫 + 直筒长裤'],15:['长袖衫 + 薄夹克 + 长裤'],12:['针织衫 + 防风夹克 + 长裤'],
    5:['毛衣 + 加厚夹克 + 厚长裤']
  },
  women: {
    28:['短袖连衣裙 + 透气鞋',['dress','shoes']],23:['短袖衫 + 薄阔腿裤'],
    18:['长袖衬衫 + 直筒长裤'],15:['长袖衫 + 薄开衫 + 长裤'],12:['针织衫 + 短外套 + 长裤'],
    5:['毛衣 + 羊毛大衣 + 厚长裤',['sweater','coat','warmPants']]
  }
}

// 消除 8.3 - 4.3 = 4.000000000000001 这类浮点误差，避免漏掉边界记录。
function diff(a, b) {
  return Number(Math.abs(a - b).toFixed(6));
}

export const comfortLabels = {normal:'正常', cold:'怕冷', hot:'怕热'}

// date 是预报所在地的今天，forecastDate 是要穿这套衣服的日期。
export function planWeather(w, period='now') {
  if (!w || w.manual || !w.hourly?.length) return period==='now' ? w : null
  const hours=w.hourly
  if (period==='now') {
    const upcoming=hours.filter(h=>h.upcoming).slice(0,3)
    return {...w,...conditionsFor(upcoming)}
  }
  const target=new Date(w.date+'T00:00:00Z')
  if (period==='tomorrow') target.setUTCDate(target.getUTCDate()+1)
  const date=target.toISOString().slice(0,10)
  const day=hours.filter(h=>h.time.startsWith(date) && Number.isFinite(h.temp))
  const active=day.filter(h=>h.time.slice(11,13)>='08' && h.time.slice(11,13)<'20')
  const temps=active.map(h=>h.feels).filter(Number.isFinite)
  if (temps.length<9 || day.length<18) return null
  const feels=temps.reduce((a,b)=>a+b,0)/temps.length
  return {date:w.date, forecastDate:date, feels:Number(feels.toFixed(1)),
    min:Math.min(...day.map(h=>h.temp)),max:Math.max(...day.map(h=>h.temp)),
    low:Math.min(...temps),high:Math.max(...temps),...conditionsFor(active)}
}
function conditionsFor(hours) {
  const codes=hours.map(h=>h.code)
  return {rain:Math.max(0,...hours.map(h=>h.rain??0)), wind:Math.max(0,...hours.map(h=>h.wind??0)),
    snowy:codes.some(snowCode), wet:codes.some(rainCode)}
}
const snowCode=code=>[71,73,75,77,85,86].includes(code)
const rainCode=code=>(code>=51 && code<=67) || (code>=80 && code<=82) || code>=95

// 分层思路参考 https://news.weather.com.cn/2024/03/3714739.shtml
// 体感已考虑部分气象影响。风雨只影响面料与防护，不再扣减温度。
function dressingTemp(t, comfort) {
  if (comfort==='cold') return t-2
  if (comfort==='hot' && t>=5) return t+2
  return t
}
function extraLayer(t) {
  if (t<0) return '加保暖打底，外穿厚羽绒服，配帽子和手套'
  if (t<5) return '穿毛衣和羽绒服，下身加保暖层'
  if (t<10) return '穿毛衣和防风厚外套'
  if (t<15) return '加针织衫和防风外套'
  if (t<18) return '带一件薄外套'
  return '备一件长袖衬衫'
}
const outfitAt=t=>layers.find(([threshold])=>t>=threshold)
export function advice({ feels, min, max, code, rain, wind, wet, snowy, low, high } = {}, style = "neutral", comfort="normal") {
  if (!Number.isFinite(feels)) {
    return {title:'等待天气信息', detail:'获取天气或手动填写温度后查看建议。', items:[]}
  }
  const adjusted=dressingTemp(feels,comfort)
  const [band,baseTitle,baseItems,tip]=outfitAt(adjusted)
  const [title=baseTitle,items=baseItems]=variants[style]?.[band] ?? []
  let preference=''
  if (adjusted!==feels) {
    preference='按 '+Number(adjusted.toFixed(1))+'℃ 选衣'+(outfitAt(feels)[0]===band?'，仍在同一穿衣区间。':'。')
  } else if (comfort==='hot') preference='体感低于 5℃，怕热也保留保暖层。'

  const notes=[tip]
  const wide=Number.isFinite(min) && Number.isFinite(max) && diff(max,min)>=10
  const coldest=Number.isFinite(low)?dressingTemp(low,comfort):null
  if (coldest!==null && coldest<23 && feels-low>=3 && outfitAt(coldest)[0]<band) {
    notes.push((wide?'昼夜温差大，':'')+'较凉时体感约 '+Math.round(low)+'℃，建议'+extraLayer(coldest)+'。')
  } else if (wide) {
    notes.push('昼夜温差大，早晚出门留意逐小时预报。')
  }
  if (Number.isFinite(high) && high-feels>=4 && band<18 && high>=18) {
    notes.push('回暖时体感约 '+Math.round(high)+'℃，可脱下外层。')
  }
  const snow=snowy || snowCode(code)
  const rainy=wet || rainCode(code) || rain>=60
  if (snow) notes.push('雪天选防水外层和防滑保暖鞋。')
  else if (rainy) {
    const forecast=rain>=60?'时段内降水概率最高 '+rain+'%，':'有雨，'
    notes.push(forecast+(wind>=30?'备好带帽防水外套，带伞时留意阵风。':'带伞并选耐水的鞋。'))
  }
  if (wind>=30) notes.push('风较大，'+(band<15?'外层选防风款，收紧袖口。':'可带轻便防风衣。'))
  return {title,detail:notes.join(''),items:[...items],preference}
}

function validWeather(w) {
  return w && [w.feels, w.min, w.max].every(Number.isFinite) && w.min <= w.max;
}

// 只参考穿搭目标日期之前的实际日记。搭配筛选和冷暖提醒共用同一范围。
function canReference(log, weather) {
  return log.date && log.date <= weather.date && log.date < (weather.forecastDate ?? weather.date);
}

export function recommend(weather, logs, clothes) {
  // 本地日期均采用 YYYY-MM-DD，避免转换 UTC 引起跨天。
  const recorded = logs.filter(log => log.date && log.date <= weather?.date);
  const days = new Set(recorded.map(log => log.date)).size;
  const matches = [];
  if (days < 3) return { days, matches };
  if (!validWeather(weather)) return { days, matches, reason:'weather' };

  const available = new Set(clothes.filter(item=>!item.archived).map(item => item.id));
  const candidates = [];
  // 跟随同一次筛选记录进展，避免界面自行重算匹配条件。
  let hasFit=false, hasWeather=false, hasAvailable=false;
  for (const log of recorded) {
    if (!canReference(log, weather)) continue;
    if (log.feeling !== 'fit') continue;
    hasFit=true;
    if (!validWeather(log.weather)) continue;
    hasWeather=true;
    if (!log.itemIds?.length || !log.itemIds.every(id => available.has(id))) continue;
    hasAvailable=true;
    const delta = key => diff(weather[key], log.weather[key]);
    if (delta('feels') > 4) continue;
    // 三项权重为 60%、20%、20%。距离相同时优先近期记录。
    const distance = Number((3 * delta('feels') + delta('min') + delta('max')).toFixed(6));
    candidates.push({ log, distance });
  }
  if (!candidates.length) {
    const reason=!hasFit?'feeling':!hasWeather?'incomplete':!hasAvailable?'unavailable':'temperature';
    return {days,matches,reason};
  }
  candidates.sort((a, b) => a.distance - b.distance || b.log.date.localeCompare(a.log.date));

  const seen = new Set();
  for (const { log } of candidates) {
    const key = JSON.stringify([...log.itemIds].sort());
    if (seen.has(key)) continue;
    seen.add(key);
    matches.push(log);
    if (matches.length === 3) break;
  }
  return { days, matches };
}

// 仅提示同一套衣物在更接近目标温度时的不适体验，不把负面记录当成推荐。
export function caution(weather, match, logs) {
  const distance=log=>diff(log.weather.feels,weather.feels)
  return logs.filter(l=>canReference(l,weather) && ['cold','hot'].includes(l.feeling)
    && validWeather(l.weather) && l.itemIds.length===match.itemIds.length
    && l.itemIds.every(id=>match.itemIds.includes(id)) && distance(l)<=4
    && (l.feeling==='cold'?weather.feels<=l.weather.feels:weather.feels>=l.weather.feels)
    && (distance(l)<distance(match) || (distance(l)===distance(match) && l.date>match.date)))
    .sort((a,b)=>distance(a)-distance(b) || b.date.localeCompare(a.date))[0]
}
