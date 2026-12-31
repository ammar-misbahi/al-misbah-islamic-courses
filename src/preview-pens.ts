// Loaded inside the authenticated editor's preview only. Keep all UI outside
// the website's text tree, so a pen can never become editable content.
type Target={key:string;node:Text;value:string};
const controls:Record<string,string>={
 singleFee:'.single-hero,#planTuition',
 admissionFee:'.admission-hero,#planAdmission',
 morningTime:'[data-time="Morning"],[data-home-time]',
 nightTime:'[data-time="Night"],[data-home-time]',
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
 .pick-copy .hero .meta,.pick-copy .hero .hero-times{gap:14px 32px;flex-wrap:wrap}
 .pick-copy .hero .hero-times{margin-top:16px}
 .pick-copy .hero .hero-times [data-home-time]{margin-inline-end:26px}
 .pick-copy .hero-price .fee-parts strong,.pick-copy .hero-price .fee-parts>span,.pick-copy .hero-price .total{margin-inline-end:24px}
 .pick-copy .hero-price a,.pick-copy .hero-price .fee-parts{row-gap:15px}
 .pick-copy .hero .intro .limit,.pick-copy .hero .lead{padding-inline-end:10px}
 .pick-copy .returning small{margin-bottom:10px}
 .pick-copy .hero .meta span{padding-inline-end:8px}
 .pick-copy header .brand small{margin-top:5px}
 .pick-copy .slot-time{margin-top:9px}
 `;
 document.head.append(spacing);
 const host=document.createElement('div');
 host.setAttribute('data-pen-layer','');
 host.style.cssText='position:fixed;inset:0;pointer-events:none;z-index:2147483646;overflow:visible';
 const layer=host.attachShadow({mode:'closed'});
 const style=document.createElement('style');
 style.textContent=`
 button{all:unset;position:absolute;width:30px;height:30px;display:grid;place-items:center;pointer-events:auto;cursor:pointer;touch-action:manipulation}
 button:before{content:"";width:21px;height:21px;border:1.5px solid white;border-radius:50%;background:#075542;box-shadow:0 1px 4px #051e1859}
 button:focus-visible:before,button:active:before{background:#0d392e;outline:3px solid #e6aa45}
 svg{position:absolute;width:13px;height:13px;color:white;pointer-events:none}`;
 layer.append(style);
 const ink='<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linejoin="round"><path d="M4 16 16 4q2-2 4 0t0 4L8 20l-5 1zM14 6l4 4"/></svg>';
 const buttons=new Map<string,HTMLButtonElement>();
 let enabled=false,entries:Target[]=[],frame=0;
 function draw(){
  frame=0;
  if(!enabled){host.remove();buttons.clear();layer.replaceChildren(style);return}
  const dialog=document.querySelector('dialog[open]');
  const parent=dialog||document.body;
  if(host.parentElement!==parent)parent.append(host);
  const base=host.getBoundingClientRect();
  const occupied:{x:number;y:number}[]=[];
  const positions=new Map<string,{x:number;y:number;entry:Target}>();
  const range=document.createRange();
  const rtl=document.documentElement.dir==='rtl';
  const w=document.documentElement.clientWidth,h=innerHeight;
  const header=document.querySelector('header')?.getBoundingClientRect();
  for(const entry of entries){
   const node=entry.node,el=node.parentElement;
   if(!el||!node.isConnected||dialog&&!dialog.contains(el)||el.closest('option,select,[hidden],.skip-course,[inert]'))continue;
   range.selectNodeContents(node);
   const rects=range.getClientRects();
   if(!rects.length)continue;
   const end=rects[rects.length-1],first=rects[0];
   if(end.bottom<0||first.top>h||first.right<0||first.left>w||end.right<0||end.left>w||!end.width||(el.checkVisibility?!el.checkVisibility({visibilityProperty:true,opacityProperty:true}):getComputedStyle(el).visibility==='hidden'))continue;
   if(!dialog&&header&&end.bottom<=header.bottom&&!el.closest('header'))continue;
   const combined=el.hasAttribute('data-home-time');
   const parts=entry.key==='value.morningTime'&&combined;
   const left=parts||rtl;
   const y=(end.bottom+end.top)/2;
   const candidates=[
    ...(combined?[[end.right+(parts?14:42),y]]:[]),
    [left?end.left-14:end.right+14,y],
    [left?first.right+14:first.left-14,(first.bottom+first.top)/2],
    [left?14:w-14,y],
    [left?14:w-14,end.bottom+10],
    [left?14:w-14,first.top-10]
   ];
   for(const [cx,cy] of candidates){
    if(cx<11||cx>w-11||cy<7||cy>h-7)continue;
    const x=Math.round(cx),y=Math.round(cy);
    if(!dialog&&header&&y<header.bottom+9&&!el.closest('header'))continue;
    if(occupied.some(p=>Math.abs(x-p.x)<25&&Math.abs(y-p.y)<25))continue;
    occupied.push({x,y});positions.set(entry.key,{x,y,entry});break;
   }
  }
  for(const [key,button] of buttons)if(!positions.has(key)){button.remove();buttons.delete(key)}
  for(const [key,{x,y,entry}] of positions){
   let button=buttons.get(key);
   if(!button){
    button=document.createElement('button');button.type='button';button.innerHTML=ink;
    layer.append(button);buttons.set(key,button);
   }
   const name=entry.key.startsWith('value.')?entry.key.slice(6).replace(/[A-Z]/g,m=>' '+m.toLowerCase()):entry.value.slice(0,65);
   button.setAttribute('aria-label','Edit '+name);
   button.dataset.field=key;
   button.onclick=event=>{event.preventDefault();event.stopPropagation();choose(entry)};
   button.style.transform='translate('+Math.round(x-base.left-15)+'px,'+Math.round(y-base.top-15)+'px)';
   button.style.left=button.style.top='0';
  }
 }
 const request=()=>{if(!frame)frame=requestAnimationFrame(draw)};
 for(const event of ['scroll','resize','toggle','load','transitionend','animationend'])window.addEventListener(event,()=>{if(enabled)request()},true);
 new ResizeObserver(()=>{if(enabled)request()}).observe(document.body);
 return (on:boolean,next:Target[])=>{
  if(enabled===on&&entries===next)return;
  enabled=on;entries=next;request();
 };
}
