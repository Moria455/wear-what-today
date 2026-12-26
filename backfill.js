export const matchKey = (date,place) => JSON.stringify([date,place.trim()])

// 表单可能在请求执行期间切换日期、修改地点、输入温度或关闭。
export function requestTemperatures() {
  let serial=0
  return {
    cancel(){serial++},
    async run(load) {
      const id=++serial
      try {
        const value=await load()
        if (id===serial) return value
      } catch(error) {
        if (id===serial) throw error
      }
    }
  }
}

export function previousDate(date) {
  const d=new Date(date+'T00:00:00Z')
  d.setUTCDate(d.getUTCDate()-1)
  return d.toISOString().slice(0,10)
}

export function priorWeather(date,place,cache,log) {
  const prev=previousDate(date)
  if (cache?.place===place) {
    if (cache.yesterday?.date===prev) return cache.yesterday
    const w=cache.value
    if (w?.date===prev) return {date:prev,min:w.min,max:w.max,feels:w.feels,origin:w.manual?'manual':'current'}
  }
  if (log?.date===prev) return {...log.weather,date:prev,origin:log.origin}
  return null
}
