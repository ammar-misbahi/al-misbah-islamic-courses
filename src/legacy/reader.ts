// Reader for the rendered public pages. Each language change replaces main
// and aborts this instance's listeners, including pending navigation.
export function attach({main,t,tr,topics,addShare,contact,wa,label,journeyMarkup,signal}){
 const find=id=>main.querySelector('#'+id)
 const announce=()=>document.dispatchEvent(new Event('course-dialog-ready'))
 const current=()=>main.isConnected&&!signal.aborted
 const jump=el=>el?.scrollIntoView({block:'start',behavior:'instant'})
 const retryLabel=t('Retry','دوبارہ کوشش کریں','फिर कोशिश करें')
 const stories=()=>import('./stories')
 const chapters=main.querySelector('.chapters')
 function chapterLinks(){
  const index=find('chapter-index')
  if(!index)return
  for(const chapter of chapters.querySelectorAll('.chapter')){
   const link=document.createElement('a')
   link.href='#'+chapter.id;link.textContent=chapter.querySelector('h3').textContent
   index.append(link)
  }
 }
 async function biography(){
  if(!chapters||chapters.childElementCount)return
  try{
   const {profile}=await stories()
   if(!current())return
   chapters.innerHTML=journeyMarkup(t(...profile))
   chapterLinks()
   announce()
   if(location.hash==='#about-me')jump(find('about-me'))
  }catch{
   if(!current())return
   const retry=document.createElement('button')
   retry.className='btn';retry.textContent=retryLabel
   retry.onclick=()=>{retry.remove();biography()}
   chapters.append(retry)
  }
 }
 if(chapters?.childElementCount)chapterLinks()
 else biography()

 const links=[...main.querySelectorAll('[data-disclose]')]
 main.addEventListener('reveal-copy',event=>{
  for(const link of links)if(find(link.dataset.disclose)?.contains(event.target))disclose(link,true)
 },{signal})
 function disclose(button,open){
  const box=find(button.dataset.disclose)
  if(!box)return
  if(!open&&box.id==='questions'){
   const search=find('findQuestion')
   if(search){search.value='';search.oninput()}
  }
  box.hidden=!open
  button.setAttribute('aria-expanded',String(open))
  button.dataset.collapsedLabel??=button.firstElementChild.textContent
  button.firstElementChild.textContent=open?tr('Show less|کم دکھائیں|कम देखें'):button.dataset.collapsedLabel
  button.lastElementChild.textContent=open?'−':'＋'
 }
 for(const link of links)link.onclick=e=>{
  e.preventDefault()
  const open=link.getAttribute('aria-expanded')!=='true'
  disclose(link,open)
  if(open){
   history.pushState(null,'',link.hash)
   if(link.hash==='#roadmap'||link.hash==='#admission-rules'||link.getBoundingClientRect().top>innerHeight*.48)jump(link.closest('section').querySelector('.section-title'))
  }else if(location.hash===link.hash)history.replaceState(null,'',location.pathname+location.search)
 }
 let reader,trigger
 function closeLesson(focus=false){
  if(!reader)return
  reader.remove();reader=null
  for(const b of main.querySelectorAll('[data-topic][aria-expanded=true]')){
   b.closest('.bleeding-card')?.removeAttribute('hidden')
   b.setAttribute('aria-expanded','false')
   b.removeAttribute('aria-controls')
  }
  if(focus){
   trigger?.focus({preventScroll:true})
   jump(trigger?.closest('article')||trigger)
  }
 }
 function dismiss(){
  closeLesson(true)
  if(/^#lesson-/.test(location.hash)||location.hash==='#haiz-nifas-istihaza')history.replaceState(null,'',location.pathname+location.search)
 }
 async function lesson(index,source){
  const card=main.querySelector('#topics article [data-topic="'+index+'"]')?.closest('article')
  if(!card)return
  closeLesson()
  trigger=source||card.querySelector('.read')
  const box=document.createElement('aside')
  reader=box
  box.id='lesson-'+(index+1)
  box.className='lesson-reader'
  box.dataset.lessonIndex=String(index)
  box.tabIndex=-1
  box.setAttribute('aria-busy','true')
  box.setAttribute('aria-labelledby','reading-title')
  card.after(box)
  // The illustrated lesson already shows its photo inside the reader.
  if(card.classList.contains('bleeding-card'))card.hidden=true
  for(const b of main.querySelectorAll('[data-topic="'+index+'"]')){
   b.setAttribute('aria-expanded','true')
   b.setAttribute('aria-controls',box.id)
  }
  const close=document.createElement('button')
  close.type='button';close.className='reader-close'
  close.textContent='×'
  close.setAttribute('aria-label',t('Close lesson','سبق بند کریں','सबक़ बंद करें'))
  close.onclick=dismiss
  const title=document.createElement('h3')
  title.id='reading-title';title.textContent=card.querySelector('h3').textContent
  const busy=document.createElement('p')
  busy.className='loading-lesson';busy.setAttribute('role','status')
  busy.textContent=t('Opening lesson…','سبق کھل رہا ہے…','सबक़ खुल रहा है…')
  box.append(close,title,busy)
  box.focus({preventScroll:true});jump(!card.hidden&&matchMedia('(max-width:700px)').matches?card:box)
  try{
   const {lessons,study}=await stories()
   if(!current()||box!==reader)return
   const item=topics[index]
   const headings=[t('A question from daily life','روزمرہ زندگی کا ایک سوال','रोज़मर्रा का एक सवाल'),t('In class','کلاس میں','क्लास में'),t('Try it yourself','خود مشق کریں','ख़ुद आज़माएँ')]
   const text=`<p class="question">${t(item[2],item[3])}</p>
    <h4>${t('What we’ll cover','سبق کے اہم نکات','हम क्या पढ़ेंगे')}</h4>
    <ul>${t(...lessons[index]).split('|').map(x=>'<li>'+x+'</li>').join('')}</ul>`
    +t(...study[index]).split('\n').map((x,j)=>'<h4>'+headings[j]+'</h4><p>'+x+'</p>').join('')
   box.insertAdjacentHTML('beforeend',text)
   if(index===6){
    const details=card.querySelector('.lesson-extras')
    if(details)box.querySelector('.question').after(details.content.cloneNode(true))
   }
   if(index>=5)box.insertAdjacentHTML('beforeend',`<p><a class="under" href="/#get-help">${tr('How to ask a question privately|نجی سوال کیسے پوچھیں|निजी सवाल कैसे पूछें')}</a></p>`)
   box.insertAdjacentHTML('beforeend',`<a class="btn" href="${contact}">${wa}${label}</a>`)
   addShare(box,'/islamic-foundation-course/#lesson-'+(index+1))
   announce()
  }catch{
   if(!current()||box!==reader)return
   const retry=document.createElement('button')
   retry.textContent=retryLabel;retry.className='btn';retry.onclick=()=>lesson(index,source)
   box.append(retry)
  }finally{busy.remove();box.removeAttribute('aria-busy')}
 }
 function sync(){
  const hash=location.hash
  const match=/^#lesson-([1-7])$/.exec(hash)
  if(match){
   if(reader?.id!==hash.slice(1))lesson(Number(match[1])-1)
   return
  }
  closeLesson()
  if(!hash)return
  if(hash==='#haiz-nifas-istihaza'){
   lesson(6)
   return
  }
  const target=document.getElementById(hash.slice(1))
  if(!target)return
  for(const b of links)if(find(b.dataset.disclose)?.contains(target))disclose(b,true)
  if(target.matches('details'))target.open=true
  if(['class-times','get-help','join-info','about-me','roadmap','admission-rules','topics','questions','zoom','support-links','faq','haiz-nifas-istihaza'].includes(target.id)||target.matches('details,.chapter,[id=class-notes],[id=joining],[id=chapter-index]'))jump(target)
 }
 for(const b of main.querySelectorAll('[data-topic]'))b.onclick=()=>{
  const index=Number(b.dataset.topic),hash='#lesson-'+(index+1)
  if(reader?.id===hash.slice(1)){dismiss();return}
  if(location.hash!==hash)history.pushState(null,'',hash)
  if(main.querySelector('.lesson-views')){
   find('topics').hidden=false;find('roadmap').hidden=true
   for(const tab of main.querySelectorAll('.lesson-views a')){
    if(tab.hash==='#topics')tab.setAttribute('aria-current','location');else tab.removeAttribute('aria-current')
   }
  }
  lesson(index,b)
 }
 main.addEventListener('keydown',e=>{if(reader&&e.key==='Escape')dismiss()},{signal})
 window.addEventListener('hashchange',sync,{signal})
 sync()

 // Travel only between neighbours in one row. Never stretch across a reader,
 // change size in flight or animate in from the grid origin on first hover.
 const grid=main.querySelector('#topics .grid')
 if(!grid)return
 const frame=document.createElement('div')
 frame.className='card-outline';frame.setAttribute('aria-hidden','true')
 grid.append(frame)
 let marked,previous
 function mark(card){
  if(!card){marked=previous=null;frame.classList.remove('on');return}
  const from=grid.getBoundingClientRect(),to=card.getBoundingClientRect()
  const x=to.left-from.left,y=to.top-from.top
  const slide=previous&&card!==marked&&Math.abs(previous.y-y)<1&&
   Math.abs(previous.width-to.width)<1&&Math.abs(previous.height-to.height)<1&&
   Math.abs(Math.abs(previous.x-x)-to.width-parseFloat(getComputedStyle(grid).columnGap))<1
  frame.classList.toggle('slide',!!slide)
  frame.style.width=to.width+'px'
  frame.style.height=to.height+'px'
  frame.style.transform='translate3d('+x+'px,'+y+'px,0)'
  previous={x,y,width:to.width,height:to.height}
  frame.classList.add('on');marked=card
 }
 if(matchMedia('(hover:hover)').matches)mark(grid.querySelector('article:hover'))
 grid.addEventListener('pointerover',e=>{
  if(e.pointerType==='touch')return mark(null)
  const card=e.target.closest('article')
  if(card&&card!==marked)mark(card)
  if(e.target.closest('.lesson-reader'))mark(null)
 })
 grid.addEventListener('pointerleave',()=>mark(null))
 grid.addEventListener('focusin',e=>{
  if(e.target.matches(':focus-visible')||!e.target.closest('article'))mark(null)
 })
 const watch=new ResizeObserver(()=>{if(marked)mark(marked)})
 watch.observe(grid)
 for(const card of grid.querySelectorAll('article'))watch.observe(card)
 signal.addEventListener('abort',()=>watch.disconnect(),{once:true})
}
