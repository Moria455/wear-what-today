// 模型只在用户点选抠图时加载。在线版按站点相对路径取资源，单文件版从内嵌副本读取。
async function infer({data:{assets,rgba}}) {
  try {
    for (const key of ['runtime','loader']) {
      if (assets[key].startsWith('data:')) assets[key]=URL.createObjectURL(await (await fetch(assets[key])).blob())
    }
    const {env,Tensor,InferenceSession}=await import(assets.runtime)
    const get=async url=>{
      const response=await fetch(url)
      if (!response.ok) throw Error('asset')
      return response
    }
    const [wasm,model]=await Promise.all([get(assets.wasm),get(assets.model)])
    env.wasm.numThreads=1
    const binary=await new Response(wasm.body.pipeThrough(new DecompressionStream('gzip'))).arrayBuffer()
    env.wasm.wasmPaths={mjs:assets.loader,wasm:URL.createObjectURL(new Blob([binary],{type:'application/wasm'}))}
    const session=await InferenceSession.create(await model.arrayBuffer(),{executionProviders:['wasm']})
    const pixels=320*320, rgb=new Float32Array(3*pixels)
    const mean=[.485,.456,.406], std=[.229,.224,.225]
    let peak=1
    for (let i=0;i<rgba.length;i+=4) peak=Math.max(peak,rgba[i],rgba[i+1],rgba[i+2])
    for (let c=0;c<3;c++) for (let i=0;i<pixels;i++)
      rgb[c*pixels+i]=(rgba[4*i+c]/peak-mean[c])/std[c]
    const key=session.outputNames[0]
    const result=await session.run({[session.inputNames[0]]:new Tensor('float32',rgb,[1,3,320,320])},[key])
    const mask=result[key].data.slice()
    self.postMessage(mask,[mask.buffer])
  } catch (error) {
    console.warn('抠图组件启动失败',error.message)
    self.postMessage(null)
  }
}

function canvas(w,h) {
  const el=document.createElement('canvas')
  el.width=w
  el.height=h
  return el.getContext('2d')
}

function segment(rgba,signal) {
  const resource=(id,path)=>document.getElementById(id)?.textContent || new URL(path,document.baseURI).href
  const assets={loader:resource('loader','ort-loader.js'),runtime:resource('ort','ort-web.js'),wasm:resource('wasm','ort-wasm.bin'),model:resource('u2net','u2netp.onnx')}
  const src=URL.createObjectURL(new Blob(['self.onmessage='+infer.toString()],{type:'text/javascript'}))
  let worker,timer,cancel
  return new Promise((resolve,reject)=>{
    cancel=()=>reject(Error('抠图没有完成，可重试或直接保存原图。'))
    if (signal.aborted) return cancel()
    worker=new Worker(src,{type:location.protocol==='file:'?'classic':'module'})
    signal.addEventListener('abort',cancel)
    timer=setTimeout(cancel,90000)
    worker.onmessage=e=>e.data?resolve(e.data):cancel()
    worker.onerror=cancel
    worker.postMessage({rgba,assets},[rgba.buffer])
  }).finally(()=>{
    worker?.terminate()
    clearTimeout(timer)
    signal.removeEventListener('abort',cancel)
    URL.revokeObjectURL(src)
  })
}

// 使用透明边界，保留少许空白，避免细节贴边。
export function bounds(rgba,w,h) {
  let left=w,top=h,right=-1,bottom=-1
  for (let y=0;y<h;y++) for (let x=0;x<w;x++) {
    if (rgba[4*(y*w+x)+3]<30) continue
    left=Math.min(left,x)
    right=Math.max(right,x)
    top=Math.min(top,y)
    bottom=Math.max(bottom,y)
  }
  if (right<left) return null
  return {left,top,width:right-left+1,height:bottom-top+1}
}

export function centered(source) {
  const {width:w,height:h}=source.canvas
  const box=bounds(source.getImageData(0,0,w,h).data,w,h)
  if (!box) throw Error('未找到主体，请换一张背景简单的照片。')
  const {left,top,width,height}=box
  const side=720, scale=side*.9/Math.max(width,height)
  const out=canvas(side,side)
  out.imageSmoothingQuality='high'
  out.drawImage(source.canvas,left,top,width,height,(side-width*scale)/2,(side-height*scale)/2,width*scale,height*scale)
  return out.canvas.toDataURL('image/webp',.92)
}

export function alphaMask(mask) {
  let min=Infinity,max=-Infinity
  for (const v of mask) {min=Math.min(min,v); max=Math.max(max,v)}
  if (!(max-min>.08)) throw Error('没有识别出清晰的衣物，试试纯色背景。')
  return Uint8ClampedArray.from(mask,v=>255*((v-min)/(max-min)-.15)/.7)
}

export async function cutout(src,signal) {
  const image=new Image()
  image.src=src
  await image.decode()
  const small=canvas(320,320)
  small.fillStyle='white'
  small.fillRect(0,0,320,320)
  small.drawImage(image,0,0,320,320)
  const pixels=small.getImageData(0,0,320,320)
  // 转移副本，保留画布像素用于生成透明遮罩。
  const alpha=alphaMask(await segment(pixels.data.slice(),signal))
  alpha.forEach((a,i)=>pixels.data[i*4+3]=a)
  small.putImageData(pixels,0,0)
  const result=canvas(image.naturalWidth,image.naturalHeight)
  result.drawImage(image,0,0)
  result.globalCompositeOperation='destination-in'
  result.drawImage(small.canvas,0,0,image.naturalWidth,image.naturalHeight)
  return centered(result)
}
