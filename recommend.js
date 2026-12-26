// 基于体感温度的起始经验值。分层原则见中国天气网
// https://www.weather.com.cn/life/2021/04/3457246.shtml
const layers = [
  [28, '短袖 + 短裤', ['tee', 'shorts'], '选宽松透气的面料，减少闷热感。'],
  [23, '短袖 + 薄长裤', ['tee', 'pants'], '在空调房待得久，可以带件薄衬衫。'],
  [18, '长袖衫 + 薄外套', ['shirt', 'jacket', 'pants'], '早晚套上薄外套，午间暖和时可以脱下。'],
  [12, '针织衫 + 外套', ['sweater', 'jacket', 'pants'], '选挡风的外套，内搭柔软针织衫。'],
  [5, '毛衣 + 大衣', ['sweater', 'coat', 'pants'], '毛衣里面加件贴身打底，配厚长裤。'],
  [-Infinity, '羽绒服 + 围巾', ['coat', 'scarf', 'pants'], '内搭保暖打底和毛衣，配加绒长裤。'],
];

// 消除 8.3 - 4.3 = 4.000000000000001 这类浮点误差，避免漏掉边界记录。
function diff(a, b) {
  return Number(Math.abs(a - b).toFixed(6));
}

export function advice({ feels, min, max, code } = {}) {
  if (!Number.isFinite(feels)) {
    return { title: '等待天气信息', detail: '获取天气或手动填写温度后查看建议。', items: [] };
  }
  const [, title, items, tip] = layers.find(([threshold]) => feels >= threshold);
  const notes = [];
  if (Number.isFinite(min) && Number.isFinite(max) && diff(max, min) >= 10) {
    notes.push('昼夜温差大，分层穿搭方便增减。');
  }
  if ([71, 73, 75, 77, 85, 86].includes(code)) {
    notes.push('雪天选防滑的鞋和防水外套。');
  } else if ((code >= 51 && code <= 67) || (code >= 80 && code <= 82) || code >= 95) {
    notes.push('雨天出门带伞，选耐水的鞋。');
  }
  return { title, detail: notes.join('') || tip, items: [...items] };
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
