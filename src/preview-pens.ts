// Loaded inside the authenticated editor's preview only. Keep all UI outside
// the website's text tree, so a pen can never become editable content.
type Target={key:string;node:Text;value:string};
const controls:Record<string,string>={
 singleFee:'#planTuition',regularSingle:'#planRegularPrice',
 admissionFee:'#planAdmission',
 morningTime:'[data-time="Morning"],[data-join-time="Morning"]',
 nightTime:'[data-time="Night"],[data-join-time="Night"]',
 admissionOpen:'.hero .limit',
 startDate:'[data-start],#zoom .tag+b',
 contact:'.fee-contact bdi'
};
export function valueTargets(){
 const items=[];
 for(const [name,selector] of Object.entries(controls)){
  const el=document.querySelector(selector);
  const node=el?.firstChild;
  if(node instanceof Text&&node.data.trim())items.push({node,key:'value.'+name,original:node.data.trim(),value:node.data.trim()});
 }
 return items;
}

export function pens(choose:(entry:Target)=>void){
 const spacing=document.createElement('style');
 spacing.textContent=`
 .pick-copy header{z-index:35}
 .pick-copy header #mainNav:not(.expanded){column-gap:clamp(31px,3.2vw,55px)}
 .pick-copy .hero .byline [data-teacher-link]{margin-inline-start:24px}
 .pick-copy .hero .byline{margin-inline-end:24px}
 .pick-copy .fee-breakdown>div{padding-inline-end:29px}
 .pick-copy .hero .intro .limit,.pick-copy .hero .lead{padding-inline-end:10px}
 .pick-copy .returning small{margin-bottom:10px}
 .pick-copy header .brand small{margin-top:12px}
 .pick-copy .fee-selector :is(button,a):last-child{gap:8px 24px}
 .pick-copy .fee-selector :is(button,a):last-child .slot-name{margin-inline-end:5px}
 .pick-copy .hero .cta .btn:after,.pick-copy #selectFeePlan:after{visibility:hidden}
 .pick-copy .hero .cta .sample-link{padding-inline-end:24px}
 .pick-copy .slot-time{margin-top:9px}
 .pick-copy .course-facts [data-time]:not([hidden]){display:block;margin-block:10px;padding-inline-end:26px}
 .pick-copy [data-home-time] [aria-hidden]{display:none}
 .pick-copy .course-facts small{margin-top:10px}
 `;
 document.head.append(spacing);
 // Put the overlay in the same scrolling context as its text. The browser
 // scrolls them together, even between JavaScript frames on a phone.
 const layers=new Map<HTMLElement,{host:HTMLElement;shadow:ShadowRoot}>();
 const style=document.createElement('style');
 style.textContent=`
 button{all:unset;position:absolute;width:30px;height:30px;display:grid;place-items:center;pointer-events:auto;cursor:pointer;touch-action:manipulation}
 button:before{content:"";width:21px;height:21px;border:1.5px solid white;border-radius:50%;background:#075542;box-shadow:0 1px 4px #051e1859}
 button:focus-visible:before,button:active:before{background:#0d392e;outline:3px solid #e6aa45}
 svg{position:absolute;width:13px;height:13px;color:white;pointer-events:none}`;
 function overlay(parent:HTMLElement){
  let layer=layers.get(parent);
  if(!layer){
   const host=document.createElement('div');
   host.setAttribute('data-pen-layer','');
   host.style.cssText='position:absolute;top:0;left:0;width:100%;height:0;pointer-events:none;z-index:8;overflow:visible;margin:0;padding:0';
   const shadow=host.attachShadow({mode:'closed'});
   shadow.append(style.cloneNode(true));
   layer={host,shadow};layers.set(parent,layer);
  }
  if(!layer.host.isConnected)parent.append(layer.host);
  return layer;
 }
 const ink='<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linejoin="round"><path d="M4 16 16 4q2-2 4 0t0 4L8 20l-5 1zM14 6l4 4"/></svg>';
 const buttons=new Map<string,HTMLButtonElement>();
 let enabled=false,entries:Target[]=[],frame=0;
 function draw(){
  frame=0;
  const dialog=document.querySelector<HTMLElement>('dialog[open]');
  const header=document.querySelector<HTMLElement>('header');
  const nav=document.querySelector<HTMLElement>('#mainNav.expanded');
  const owners=new Set<HTMLElement>();
  if(enabled){
   owners.add(dialog||document.body);
   if(!dialog&&header)owners.add(header);
   if(!dialog&&nav)owners.add(nav);
  }
  for(const [parent,{host}] of layers)if(!owners.has(parent)){host.remove();layers.delete(parent)}
  if(!enabled){buttons.clear();return}
  const positions=new Map<string,{x:number;y:number;entry:Target;layer:ShadowRoot}>();
  const range=document.createRange();
  const rtl=document.documentElement.dir==='rtl';
  for(const parent of owners){
   const {host,shadow}=overlay(parent);
   const base=host.getBoundingClientRect();
   const w=base.width;
   const occupied:{x:number;y:number}[]=[];
   for(const entry of entries){
    const node=entry.node,el=node.parentElement;
    if(!el||!node.isConnected||el.closest('option,select,[hidden],.skip-course,[inert]'))continue;
    if((el.closest('dialog[open],#mainNav.expanded,header')||document.body)!==parent)continue;
    range.selectNodeContents(node);
    const rects=range.getClientRects();
    if(!rects.length)continue;
    const local=(rect:DOMRect)=>new DOMRect(rect.x-base.x,rect.y-base.y,rect.width,rect.height);
    const end=local(rects[rects.length-1]),first=local(rects[0]);
    if(first.right<0||first.left>w||end.right<0||end.left>w||!end.width||getComputedStyle(el).visibility==='hidden')continue;
    const left=rtl&&el.closest('[dir]')?.getAttribute('dir')!=='ltr';
    const y=(end.bottom+end.top)/2;
    const candidates=[
     [left?end.left-14:end.right+14,y],
     [left?first.right+14:first.left-14,(first.bottom+first.top)/2],
     [left?15:w-15,y],
     [left?15:w-15,end.bottom+10],
     [left?15:w-15,first.top-10]
    ];
    for(const [cx,cy] of candidates){
     if(cx<15||cx>w-15||cy<7)continue;
     const x=Math.round(cx),y=Math.round(cy);
     if(occupied.some(p=>Math.abs(x-p.x)<25&&Math.abs(y-p.y)<25))continue;
     occupied.push({x,y});positions.set(entry.key,{x,y,entry,layer:shadow});break;
    }
   }
  }
  for(const [key,button] of buttons)if(!positions.has(key)){button.remove();buttons.delete(key)}
  for(const [key,{x,y,entry,layer}] of positions){
   let button=buttons.get(key);
   if(!button){
    button=document.createElement('button');button.type='button';button.innerHTML=ink;
    buttons.set(key,button);
   }
   if(button.parentNode!==layer)layer.append(button);
   const name=entry.key==='value.singleFee'?'course fee':entry.key.startsWith('value.')?entry.key.slice(6).replace(/[A-Z]/g,m=>' '+m.toLowerCase()):entry.value.slice(0,65);
   button.setAttribute('aria-label','Edit '+name);
   button.dataset.field=key;
   button.onclick=event=>{event.preventDefault();event.stopPropagation();choose(entry)};
   button.style.transform='translate('+(x-15)+'px,'+(y-15)+'px)';
   button.style.left=button.style.top='0';
  }
 }
 const request=()=>{if(!frame)frame=requestAnimationFrame(draw)};
 for(const event of ['resize','toggle','load','transitionend','animationend'])window.addEventListener(event,()=>{if(enabled)request()},true);
 const observer=new ResizeObserver(()=>{if(enabled)request()});
 observer.observe(document.body);
 const header=document.querySelector('header');
 if(header)observer.observe(header);
 document.fonts.ready.then(()=>{if(enabled)request()});
 return (on:boolean,next:Target[])=>{
  if(enabled===on&&entries===next)return;
  enabled=on;entries=next;request();
 };
}
