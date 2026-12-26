// 基于体感温度的起始经验值。分层原则见中国天气网
// https://www.weather.com.cn/life/2021/04/3457246.shtml
// 这些分档用于日常出门参考，不能用于判断严寒中的安全停留时间。
export const styles = {neutral:'通用',men:'男装',women:'女装'}
const layers = [
  [28, '透气短袖 + 短裤', ['tee','shorts'], '选宽松、易干的面料，户外注意遮阳。'],
  [23, '短袖 + 薄长裤', ['tee','pants'], '室外以透气为主，长时间待在空调房可带件薄衬衫。'],
  [18, '长袖衫 + 长裤', ['shirt','pants'], '早晚出门可以带一件轻薄外套。'],
  [12, '针织衫 + 外套 + 长裤', ['sweater','jacket','pants'], '内搭薄打底衫，外套选挡风、方便穿脱的款式。'],
  [5, '毛衣 + 防风厚外套 + 厚长裤', ['sweater','jacket','warmPants'], '里面加长袖打底，早晚在户外可换轻薄羽绒服。'],
  [0, '毛衣 + 羽绒服 + 加绒裤', ['sweater','puffer','warmPants'], '贴身穿保暖打底，外出加围巾、手套和保暖鞋。'],
  [-10, '抓绒衫 + 厚羽绒服 + 保暖裤', ['sweater','puffer','warmPants'], '上下身都加保暖打底，外层挡风。戴帽子、围巾和手套，穿厚袜和保暖靴。'],
  [-Infinity, '厚毛衣 + 厚羽绒服 + 防风棉裤', ['sweater','puffer','warmPants'], '上身先穿排汗保暖内衣，再叠厚毛衣和防风羽绒服。防风棉裤里加一层保暖打底裤，戴护耳帽、围巾和连指手套，穿厚袜和保暖靴。尽量缩短户外停留时间。']
]
const variants = {
  men: {
    28:['短袖 T 恤 + 运动短裤'],23:['短袖 T 恤 + 薄休闲裤'],
    18:['长袖衬衫 + 直筒长裤'],12:['针织衫 + 防风夹克 + 长裤'],
    5:['毛衣 + 加厚夹克 + 厚长裤']
  },
  women: {
    28:['短袖连衣裙 + 透气鞋',['dress','shoes']],23:['短袖衫 + 薄阔腿裤'],
    18:['长袖衬衫 + 直筒长裤'],12:['针织衫 + 短外套 + 长裤'],
    5:['毛衣 + 羊毛大衣 + 厚长裤',['sweater','coat','warmPants']]
  }
}

// 消除 8.3 - 4.3 = 4.000000000000001 这类浮点误差，避免漏掉边界记录。
function diff(a, b) {
  return Number(Math.abs(a - b).toFixed(6));
}

export function advice({ feels, min, max, code } = {}, style = "neutral") {
  if (!Number.isFinite(feels)) {
    return { title: '等待天气信息', detail: '获取天气或手动填写温度后查看建议。', items: [] };
  }
  const [band, baseTitle, baseItems, tip] = layers.find(([threshold]) => feels >= threshold);
  const [title=baseTitle,items=baseItems] = variants[style]?.[band] ?? []
  const notes = [tip];
  if (Number.isFinite(min) && Number.isFinite(max) && diff(max, min) >= 10) {
    notes.push('昼夜温差大，分层穿搭方便增减。');
  }
  if ([71, 73, 75, 77, 85, 86].includes(code)) {
    notes.push('雪天外层注意防水，鞋底要防滑。');
  } else if ((code >= 51 && code <= 67) || (code >= 80 && code <= 82) || code >= 95) {
    notes.push('雨天出门带伞，选耐水的鞋。');
  }
  return { title, detail: notes.join(''), items: [...items] };
}

function validWeather(w) {
  return w && [w.feels, w.min, w.max].every(Number.isFinite) && w.min <= w.max;
}

export function recommend(weather, logs, clothes) {
  // 本地日期均采用 YYYY-MM-DD，避免转换 UTC 引起跨天。
  const past = logs.filter(log => log.date && log.date < weather?.date);
  const days = new Set(past.map(log => log.date)).size;
  const matches = [];
  if (days < 3 || !validWeather(weather)) return { days, matches };

  const available = new Set(clothes.map(item => item.id));
  const candidates = [];
  for (const log of past) {
    if (log.feeling !== 'fit' || !validWeather(log.weather)) continue;
    if (!log.itemIds?.length || !log.itemIds.every(id => available.has(id))) continue;
    const delta = key => diff(weather[key], log.weather[key]);
    if (delta('feels') > 4) continue;
    // 三项权重为 60%、20%、20%。距离相同时优先近期记录。
    const distance = Number((3 * delta('feels') + delta('min') + delta('max')).toFixed(6));
    candidates.push({ log, distance });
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
