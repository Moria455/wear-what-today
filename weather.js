import {previousDate} from './backfill.js'
// 预设为城区近似坐标。常用地点不必先联网搜索，天气按所选位置的当地日期查询。
export const DEFAULT_PLACE = Object.freeze({ name: '珠海市香洲区', lat: 22.27, lon: 113.54 });

const presets = [
  DEFAULT_PLACE,
  ...[
    ['珠海市金湾区', 22.15, 113.36], ['珠海市斗门区', 22.21, 113.3],
    ['珠海市横琴', 22.12, 113.54], ['广州市', 23.13, 113.26],
    ['广州市天河区', 23.13, 113.36], ['深圳市', 22.54, 114.06],
    ['深圳市南山区', 22.53, 113.93], ['东莞市', 23.02, 113.75],
    ['中山市', 22.52, 113.39], ['佛山市', 23.02, 113.12],
    ['江门市', 22.58, 113.08], ['汕头市', 23.35, 116.68],
    ['香港', 22.32, 114.17], ['澳门', 22.2, 113.55],
    ['北京市', 39.9, 116.4], ['上海市', 31.23, 121.47],
    ['杭州市', 30.27, 120.16], ['南京市', 32.06, 118.8],
    ['成都市', 30.66, 104.07], ['重庆市', 29.56, 106.55],
    ['武汉市', 30.59, 114.3], ['长沙市', 28.23, 112.94],
    ['西安市', 34.27, 108.94], ['厦门市', 24.48, 118.09],
    ['哈尔滨市', 45.76, 126.64],
  ].map(([name, lat, lon]) => ({ name, lat, lon })),
];

// 仅用本地预设为附近的 GPS 坐标提供地名提示，查询天气仍使用定位坐标。
export function labelPosition(place) {
  if (place.name!=='当前位置') return place
  const km=p=>111*Math.hypot(p.lat-place.lat,(p.lon-place.lon)*Math.cos(place.lat*Math.PI/180))
  const closest=presets.reduce((a,b)=>km(a)<km(b)?a:b)
  return km(closest)<=8 ? {...place,name:closest.name+'附近'} : place
}

function validPosition(lat, lon) {
  return Number.isFinite(lat) && Math.abs(lat) <= 90 && Number.isFinite(lon) && Math.abs(lon) <= 180;
}

async function request(endpoint, params, service) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 9000);
  try {
    const url = new URL(endpoint);
    url.search = new URLSearchParams(params);
    const response = await fetch(url, {
      signal: controller.signal, credentials: 'omit', referrerPolicy: 'no-referrer', cache: 'no-store',
    });
    if (!response.ok) throw new Error();
    return await response.json();
  } catch {
    const reason = controller.signal.aborted ? '请求超时' : '暂时不可用';
    throw new Error(service + reason + '，请检查网络后重试。');
  } finally {
    clearTimeout(timer);
  }
}

export async function searchPlaces(text) {
  const term = String(text ?? '').trim();
  if (!term) return [];
  const key = term.replace(/\s+/g, '').replace(/^广东省/, '').replace(/^(.{2})市/, '$1');
  if (!key) return [];
  const matches = presets.filter(place => place.name.replace(/^(.{2})市/, '$1').includes(key));
  if (matches.length) return matches.slice(0, 8);
  if (term.length < 2) return [];

  const data = await request('https://geocoding-api.open-meteo.com/v1/search', {
    name: term.replace(/^(.{2,})市$/, '$1'), count: 24, language: 'zh', format: 'json',
  }, '地点搜索');
  const results = data?.results ?? [];
  const places = new Map();
  for (const p of results.sort((a, b) => Number(b.country_code === 'CN') - Number(a.country_code === 'CN'))) {
    if (!p.name || !validPosition(p.latitude, p.longitude)) continue;
    const labels = [p.country_code !== 'CN' && p.country, p.admin1, p.admin2, p.name];
    const name = [...new Set(labels.filter(Boolean))].join(' · ');
    if (!places.has(name)) places.set(name, { name, lat: p.latitude, lon: p.longitude });
    if (places.size === 8) break;
  }
  return [...places.values()];
}

export function shouldLocate(place) {
  return place?.auto !== false && !!globalThis.isSecureContext && !!globalThis.navigator?.geolocation
}

export async function locate() {
  if (!globalThis.isSecureContext) {
    throw new Error('定位需要 HTTPS 或本机 localhost。请手动选择地点。');
  }
  const gps = globalThis.navigator?.geolocation;
  if (!gps) throw new Error('浏览器不支持定位，请手动选择地点。');
  try {
    const { coords } = await new Promise((resolve, reject) => {
      gps.getCurrentPosition(resolve, reject, {
        enableHighAccuracy: false, timeout: 10000, maximumAge: 300000,
      });
    });
    if (!validPosition(coords.latitude, coords.longitude)) throw new Error();
    // 天气预报无需精确地址。仅返回约公里级坐标，不上传原始 GPS 数据。
    return {
      name: '当前位置',
      lat: Number(coords.latitude.toFixed(2)),
      lon: Number(coords.longitude.toFixed(2)),
    };
  } catch (error) {
    const reason = { 1: '未获定位授权', 3: '定位超时' }[error?.code] || '暂时无法定位';
    throw new Error(reason + '，请手动选择地点。');
  }
}

function describe(code) {
  if (code === 0) return '晴';
  if (code === 1) return '晴间多云';
  if (code === 2) return '多云';
  if (code === 3) return '阴';
  if ([45, 48].includes(code)) return '雾';
  if ([51, 53, 55].includes(code)) return '毛毛雨';
  if ([56, 57, 66, 67].includes(code)) return '冻雨';
  if ([61, 63, 65].includes(code)) return { 61: '小雨', 63: '中雨', 65: '大雨' }[code];
  if ([71, 73, 75, 77].includes(code)) return '雪';
  if ([80, 81, 82].includes(code)) return '阵雨';
  if ([85, 86].includes(code)) return '阵雪';
  if (code === 95) return '雷雨';
  if ([96, 99].includes(code)) return '雷雨伴冰雹';
  return '天气未知';
}

// 保留预报所在地的日期和整点，避免由浏览器所在时区重新解释。
const daylight = flag => flag === 1 ? true : flag === 0 ? false : null
function hourlyData(data) {
  const h = data.hourly
  if (!Array.isArray(h?.time)) return []
  const hour = String(data.current?.time || '').slice(0, 13)
  const rows = []
  for (const [i,time] of h.time.entries()) {
    const temp = h.temperature_2m?.[i], code = h.weather_code?.[i]
    if (!/^\d{4}-\d{2}-\d{2}T\d{2}:00$/.test(time) ||
        !Number.isFinite(temp) || !Number.isFinite(code)) continue
    const rain = h.precipitation_probability?.[i], feels = h.apparent_temperature?.[i]
    rows.push({time, temp, code, summary:describe(code), isDay: daylight(h.is_day?.[i]),
      current: time.slice(0,13) === hour, upcoming: time.slice(0,13) >= hour,
      wind: h.wind_speed_10m?.[i] ?? null,
      rain: Number.isFinite(rain) && rain >= 0 && rain <= 100 ? rain : null,
      feels: Number.isFinite(feels) ? feels : null})
  }
  return rows
}

export async function forecast(place) {
  if (!validPosition(place?.lat, place?.lon)) throw new Error('地点坐标无效，请重新选择地点。');
  const data = await request('https://api.open-meteo.com/v1/forecast', {
    latitude: place.lat, longitude: place.lon,
    current: 'temperature_2m,apparent_temperature,weather_code,is_day',
    hourly: 'temperature_2m,apparent_temperature,weather_code,precipitation_probability,is_day,wind_speed_10m',
    past_days: 1, daily: 'temperature_2m_min,temperature_2m_max,apparent_temperature_mean', timezone: 'auto', forecast_days: 2,
  }, '天气服务');
  const days = data?.daily
  const date = data?.current?.time?.slice(0,10) || days?.time?.[0]
  const i = days?.time?.indexOf(date)
  const min = days?.temperature_2m_min?.[i]
  const max = days?.temperature_2m_max?.[i]
  const temp = data?.current?.temperature_2m;
  const feels = data?.current?.apparent_temperature;
  const code = data?.current?.weather_code;
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date) || ![min, max, temp, feels, code].every(Number.isFinite) || min > max) {
    throw new Error('天气数据不完整，请稍后重试或手动填写。');
  }
  const prev=previousDate(date)
  const j=days.time.indexOf(prev)
  const yesterday={date:prev,min:days.temperature_2m_min[j],max:days.temperature_2m_max[j],
    feels:days.apparent_temperature_mean?.[j],origin:'average'}
  const complete=[yesterday.min,yesterday.max,yesterday.feels].every(Number.isFinite) && yesterday.min<=yesterday.max
  return { date, min, max, feels, temp, code, summary: describe(code),
    ...(complete?{yesterday}:{}),
    hourly: hourlyData(data).filter(h=>h.time.slice(0,10)>=date), isDay:daylight(data.current?.is_day), updatedAt: Date.now() };
}

// 补记时先识别当前选择和常用城市。多义名称需要本人确认，避免取错区县。
export async function resolvePlace(text, selected) {
  const term=text.trim()
  if (!term) throw new Error('请先填写城市或区县。')
  if (term===selected?.name) return selected
  if (term==='当前位置') throw new Error('请填写那天所在的城市，或在首页重新定位。')
  if (term==='珠海' || term==='珠海市') return DEFAULT_PLACE
  const candidates=await searchPlaces(term)
  const exact=candidates.find(p=>p.name===term || p.name===term+'市')
  if (exact) return exact
  if (candidates.length===1) return candidates[0]
  if (!candidates.length) throw new Error('未找到该地点，请使用城市或区县名。')
  throw new Error('找到多个同名地点，请在首页选定地点后再补记。')
}

export async function weatherOnDate(place,date,today) {
  const valid=d=>/^\d{4}-\d{2}-\d{2}$/.test(d) && Number.isFinite(Date.parse(d))
    && new Date(d).toISOString().slice(0,10)===d
  if (!valid(date) || !valid(today) || date>today || !validPosition(place?.lat,place?.lon))
    throw new Error('请检查补记日期和地点。')
  const age=(Date.parse(today)-Date.parse(date))/86400000
  const endpoint=age<=90 ? 'https://api.open-meteo.com/v1/forecast'
                         : 'https://archive-api.open-meteo.com/v1/archive'
  const data=await request(endpoint,{
    latitude:place.lat,longitude:place.lon,timezone:'auto',start_date:date,end_date:date,
    daily:'temperature_2m_min,temperature_2m_max',hourly:'apparent_temperature'
  },'历史天气')
  const min=data?.daily?.temperature_2m_min?.[0], max=data?.daily?.temperature_2m_max?.[0]
  const times=data?.hourly?.time, temps=data?.hourly?.apparent_temperature
  if (data?.daily?.time?.[0]!==date || !Number.isFinite(min) || !Number.isFinite(max) || min>max
      || !Array.isArray(temps) || !Array.isArray(times) || times.length!==temps.length
      || times.length<23 || times.length>25 || !temps.every(Number.isFinite)
      || times.some(t=>typeof t!=='string'||!t.startsWith(date+'T'))) {
    throw new Error('该日天气数据不完整。')
  }
  const feels=Number((temps.reduce((total,value)=>total+value,0)/temps.length).toFixed(1))
  return {min,max,feels}
}
