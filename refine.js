import { centered } from './cutout.js'

// 所有笔画都落在裁边前的原图坐标上。缩放和拖动只改变视图。
export function fitFrame(width,height,boxWidth,boxHeight,zoom,x,y) {
  const ratio=Math.min(boxWidth/width,boxHeight/height)*zoom
  const clamp=(offset,size,box)=>Math.max(Math.min(0,(box-size)/2),Math.min(Math.max(0,(size-box)/2),offset))
  return {width:width*ratio,height:height*ratio,x:clamp(x,width*ratio,boxWidth),y:clamp(y,height*ratio,boxHeight)}
}

export async function refine({original,autoLayer,editedLayer},active) {
  const source=new Image()
  source.src=original
  await source.decode()
  if (!active()) return
  const opening=editedLayer || autoLayer || source
  const dialog=document.createElement('dialog')
  dialog.className='refine'
  dialog.setAttribute('aria-labelledby','refineTitle')
  dialog.innerHTML=`<div class="refine-body">
    <div class="refine-row"><button class="plain" id="discard">取消</button><h2 id="refineTitle">调整边界</h2><button class="plain" id="apply">完成</button></div>
    <div class="artboard"><div class="frame"><canvas aria-label="衣物修边画布"></canvas></div><i hidden></i></div>
    <div class="refine-row">
      <button id="undo">撤销</button>
      <div class="zoom-row"><button id="minus" aria-label="缩小">−</button><output></output><button id="plus" aria-label="放大">＋</button></div>
      <button id="reset">重置</button>
    </div>
    <div class="style-switch" role="group" aria-label="修边工具"><button data-tool="erase">擦除</button><button data-tool="restore">恢复</button><button data-tool="pan">移动</button></div>
    <label class="brush-row">笔刷大小<input type="range" value="24" min="4" max="68" step="2"><output>24</output></label>
    <small role="status"></small>
  </div>`
  const q=selector=>dialog.querySelector(selector)
  const board=q('.artboard'),frame=q('.frame'),cursor=q('i'),slider=q('input')
  const canvas=q('canvas'),ctx=canvas.getContext('2d'),status=q('small')
  canvas.width=source.naturalWidth
  canvas.height=source.naturalHeight
  source.alt=''
  source.draggable=false
  frame.prepend(source)
  const pattern=ctx.createPattern(source,'no-repeat')
  let tool,zoom=1,x=0,y=0,drag=null
  const history=[]
  function layout(next=zoom) {
    x*=next/zoom
    y*=next/zoom
    zoom=next
    const view=fitFrame(canvas.width,canvas.height,board.clientWidth,board.clientHeight,zoom,x,y)
    x=view.x
    y=view.y
    Object.assign(frame.style,{width:view.width+'px',height:view.height+'px',transform:`translate(-50%,-50%) translate(${x}px,${y}px)`})
    q('.zoom-row output').textContent=zoom+'×'
    q('#minus').disabled=zoom===1
    q('#plus').disabled=zoom===4
  }
  function choose(next) {
    tool=next
    for(const b of dialog.querySelectorAll('[data-tool]')) b.setAttribute('aria-pressed',String(b.dataset.tool===tool))
    source.hidden=tool!=='restore'
    board.style.cursor=tool==='pan'?'grab':'crosshair'
    status.textContent=tool==='erase'?'涂掉多余背景。用 ＋ 放大，再选“移动”拖动照片。':
      tool==='restore'?'沿淡色原图涂回衣物。只能恢复本次打开时已有的像素。':'放大后拖动照片，换回笔刷即可继续修边。'
  }
  function paint(stroke,from,to) {
    ctx.globalCompositeOperation=stroke.erase?'destination-out':'source-over'
    ctx.lineCap='round'
    ctx.lineWidth=stroke.size
    ctx.strokeStyle=stroke.erase?'black':pattern
    ctx.beginPath()
    if (from.x===to.x && from.y===to.y) {
      ctx.fillStyle=ctx.strokeStyle
      ctx.arc(to.x,to.y,stroke.size/2,0,2*Math.PI)
      ctx.fill()
      return
    }
    ctx.moveTo(from.x,from.y)
    ctx.lineTo(to.x,to.y)
    ctx.stroke()
  }
  function redraw() {
    ctx.globalCompositeOperation='source-over'
    ctx.clearRect(0,0,canvas.width,canvas.height)
    const start=history.findLastIndex(s=>s.reset)
    ctx.drawImage(start<0?opening:autoLayer||source,0,0)
    for (const stroke of history.slice(start+1))
      stroke.points.forEach((point,i,points)=>paint(stroke,points[i-1]||point,point))
    q('#undo').disabled=!history.length
  }
  function move(e) {
    if (drag?.id!==e.pointerId) return
    const bounds=board.getBoundingClientRect()
    if (!drag.stroke) {
      x=drag.x+e.clientX-drag.startX
      y=drag.y+e.clientY-drag.startY
      layout()
      return
    }
    const rect=canvas.getBoundingClientRect(),ratio=canvas.width/rect.width
    const point={x:(e.clientX-rect.left)*ratio,y:(e.clientY-rect.top)*ratio}
    const stroke=drag.stroke
    paint(stroke,stroke.points.at(-1)||point,point)
    stroke.points.push(point)
    cursor.hidden=false
    Object.assign(cursor.style,{width:slider.value+'px',height:slider.value+'px',left:(e.clientX-bounds.left)+'px',top:(e.clientY-bounds.top)+'px'})
  }
  board.onpointerdown=e=>{
    if(drag || e.button!==0) return
    board.setPointerCapture(e.pointerId)
    drag={id:e.pointerId,x,y,startX:e.clientX,startY:e.clientY}
    if(tool!=='pan'){
      drag.stroke={size:Number(slider.value)*canvas.width/canvas.getBoundingClientRect().width,erase:tool==='erase',points:[]}
      history.push(drag.stroke)
      q('#undo').disabled=false
    }
    move(e)
  }
  board.onpointermove=move
  board.onlostpointercapture=board.onpointerup=board.onpointercancel=e=>{
    if(drag?.id===e.pointerId){drag=null;cursor.hidden=true}
  }
  for(const b of dialog.querySelectorAll('[data-tool]')) b.onclick=()=>choose(b.dataset.tool)
  slider.oninput=()=>{q('.brush-row output').textContent=slider.value}
  q('#plus').onclick=()=>layout(Math.min(4,zoom+1))
  q('#minus').onclick=()=>layout(Math.max(1,zoom-1))
  q('#undo').onclick=()=>{history.pop();redraw();choose(tool)}
  q('#reset').onclick=()=>{history.push({reset:true});redraw();layout(1);choose('erase')}
  document.body.append(dialog)
  dialog.showModal()
  const observer=new ResizeObserver(()=>layout())
  observer.observe(board)
  layout()
  choose('erase')
  redraw()
  return new Promise(resolve=>{
    let result
    q('#discard').onclick=()=>dialog.close()
    q('#apply').onclick=()=>{
      try {
        result={photo:centered(ctx),layer:canvas}
        dialog.close()
      } catch {
        status.textContent='没有可保存的主体，请撤销或恢复部分衣物。'
      }
    }
    dialog.onclose=()=>{
      observer.disconnect()
      dialog.remove()
      resolve(result)
    }
  })
}
