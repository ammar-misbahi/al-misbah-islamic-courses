// URL keys are shared by the static renderer and language switches.
const routes={
 chat:['/chat/','Chat|چیٹ|चैट'],
 home:['/','Home|صفحہ اول|होम'],
 course:['/islamic-foundation-course/','Course|کورس|कोर्स'],
 teacher:['/about-mufti-muhammad-ammar-misbahi/','Teacher|استاد|उस्ताद'],
 schedule:['/schedule/','Schedule|اوقات|समय'],
 syllabus:['/syllabus/','Syllabus|نصاب|सिलेबस'],
 fees:['/fees/','Fees|فیس|फ़ीस'],
 admission:['/admission/','Apply now|درخواست دیں|आवेदन करें'],
 join:['/join-class/','Join class|کلاس میں شامل ہوں|क्लास जॉइन करें'],
 contact:['/contact/','Contact|رابطہ|संपर्क'],
 faq:['/faq/','FAQs|عام سوالات|आम सवाल'],
 privacy:['/privacy/','Privacy policy|رازداری کی پالیسی|गोपनीयता नीति'],
 policies:['/policies/','Course policies|کورس کے اصول|कोर्स के नियम']
}
function journeyMarkup(profile){
 const lines=profile.split('\n')
 const chapters=[
  ['campus',0,2],['faith',2,4],['scholarship',4,7],
  ['milestone',7,9],['teaching',9,13],['vision',13,16]
 ]
 return chapters.map(([photo,start,end])=>{
  const text=lines.slice(start,end).map((line,j)=>j===0||start+j===11?'<h3>'+line+'</h3>':'<p>'+line+'</p>').join('')
  return `<div class="chapter" id="journey-${photo}"><a class="chapter-image" href="/journey/${photo}.webp" target="_blank" rel="noopener" aria-label="${t('Open full image','مکمل تصویر دیکھیں','पूरी तस्वीर देखें')} — ${lines[start]}"><img width="900" height="600" src="/journey/${photo}.webp" alt="${lines[start]}" loading="lazy" decoding="async"></a><div>${text}</div></div>`
 }).join('')
}
function pageLayout({contact,zoom,topics,portrait,parts:p}){
 const path=location.pathname.replace(/\/?$/,'/')
 const key=Object.keys(routes).find(k=>routes[k][0]===path)||'missing'
 const link=(k,cls='',label='')=>`<a href="${routes[k][0]}" class="${cls}" ${key===k?'aria-current="page"':''} ${k==='admission'?'data-apply':''}>${label||tr(routes[k][1])}</a>`
 const related={syllabus:routes.course[0]+'#topics',schedule:routes.join[0]+'#class-times',faq:'/#faq',contact:'/#get-help',policies:'/#admission-rules'}
 const links=keys=>keys.map(k=>related[k]?`<a href="${related[k]}">${tr(routes[k][1])}</a>`:link(k)).join('')
 const headerAction=link('chat','btn chat-link')+(['course','teacher','syllabus','schedule','fees','faq','policies','privacy'].includes(key)?link('admission','btn apply-link'):'')
 const navigation=`<div class="mobile-links menu-start">${link('admission','menu-apply')}${link('chat','menu-join')}</div>
  ${links(['home','course','teacher','join'])}`
 const more=(href,context,expand='')=>`<a class="see-more" href="${href}" ${expand?`data-disclose="${expand}" aria-expanded="false" aria-controls="${expand}"`:''}><span>${tr('See more|مزید دیکھیں|और देखें')}</span><span class="more-context"> · ${tr(context)}</span><span aria-hidden="true">${expand?'＋':'→'}</span></a>`
 const head=(heading,button)=>`<div class="section-title"><h2>${tr(heading)}</h2>${button}</div>`
 const footerGroup=(name,items)=>`<div class="footlinks"><strong>${tr(name)}</strong>${links(items)}</div>`
 const footerGroups=footerGroup('Explore|کورس کی تفصیل|कोर्स की जानकारी',['course','syllabus','teacher','schedule'])+
  footerGroup('Admissions|داخلہ|दाख़िला',['fees','admission','policies',...(key==='home'?['privacy']:[])])+
  footerGroup('Student help|طلبہ کی مدد|छात्र सहायता',['join','chat','faq','contact'])
 const nextStep=(route,label)=>`<div class="wrap next-step">${link(route,'under',tr(label)+' <span aria-hidden="true">→</span>')}</div>`
 const recoveryLinks=(keys)=>`<div class="wrap pathbar">${keys.map(k=>link(k,'',tr(routes[k][1])+' <span aria-hidden="true">↗</span>')).join('')}</div>`
 const title=txt=>`<section class="wrap page-heading"><div class="banner-copy"><h1 ${key==='faq'?'data-faq-title':key==='admission'?'data-admission-title':key==='teacher'?'data-teacher-name':''}>${tr(txt)}</h1>${['fees','course','schedule','admission','syllabus'].includes(key)?`<p>${tr('30 days · Live on Zoom|۳۰ دن · زوم پر براہ راست|30 दिन · Zoom पर लाइव')}</p>`:''}</div>${key==='contact'?portrait:''}<div class="share-tools" data-share></div></section>`
 const info=(heading,body)=>`<article class="info"><h2>${tr(heading)}</h2><p>${body.includes('|')?tr(body):body}</p></article>`
 const session=`<div class="wrap notes"><p data-course-language></p><p data-session-details>${tr('Each student attends one session. Choose Either if the teacher can assign you a time.|ہر طالب علم ایک کلاس میں شریک ہوگا۔ اگر استاد وقت طے کریں تو کوئی ایک منتخب کریں۔|हर विद्यार्थी एक ही समय पढ़ेगा। अगर उस्ताद समय तय कर सकते हैं तो “कोई एक” चुनें।')}</p></div>`
 const support=`<p data-support-hours>${tr('Send a private WhatsApp message. The teacher will reply when available.|واٹس ایپ پر نجی پیغام بھیجیں۔ استاد فرصت میں جواب دیں گے۔|WhatsApp पर निजी संदेश भेजें। उस्ताद फ़ुरसत में जवाब देंगे।')}</p>`
 const terms=`<p data-course-policies>${tr('Ask about refunds, cancellations, schedule changes, missed classes and recordings before paying. None are guaranteed.|ادائیگی سے پہلے رقم کی واپسی، منسوخی، اوقات، چھوٹی کلاس اور ریکارڈنگ کے بارے میں پوچھیں۔ ان کی ضمانت نہیں ہے۔|फ़ीस देने से पहले रिफ़ंड, रद्द करने, समय बदलने, छूटी क्लास और रिकॉर्डिंग की शर्तें पूछें। इनकी गारंटी नहीं है।')}</p>`
 const learner=()=>learning(more(routes.teacher[0],routes.teacher[1]))
 const roadmapView=()=>roadmap(topics)
 const teacher=()=>`<div class="wrap tutor">${more("#about-me",routes.teacher[1])}${p.mentor()}</div><div class="study-strip"><span>${tr('30 days|۳۰ دن|30 दिन')}</span><span>${t('Live on Zoom','براہِ راست زوم پر')}</span><span>${t('1 hour daily','روزانہ ایک گھنٹہ')}</span></div>`
 const ask=topic=>'https://wa.me/916307133237?text='+encodeURIComponent(tr('Assalamu alaikum. |السلام علیکم۔ |अस्सलामु अलैकुम। ')+tr(topic))
 const planLabel='30-day learning plan|۳۰ دن کا تعلیمی منصوبہ|30 दिन का प्लान'
 const catalogue=()=>p.topics(more('#roadmap',planLabel,'plan-panel'),`<div id="plan-panel" hidden>${roadmapView()}</div>`)
 const liveTimes=()=>`<section id="class-times" class="time-overview">${head(routes.schedule[1],more('#class-notes',routes.schedule[1],'class-notes'))}<div id="class-notes" class="wrap" hidden>${dailyQuestions()}</div>${p.schedule()}${session}</section>`
 const journey=()=>`<section class="wrap journey" id="about-me"><div class="section-title"><h2>${t('About me','میرا تعارف','मेरे बारे में')}</h2>${more('#chapter-index',routes.teacher[1],'chapter-index')}</div><div id="chapter-index" hidden></div><div class="chapters">${typeof englishProfile==='string'?journeyMarkup(englishProfile):''}</div></section>`
 const faqSearch=()=>`<div class="wrap find-answer"><label>${tr('Search questions and answers|سوالات اور جوابات تلاش کریں|सवाल और जवाब खोजें')}<input type="search" id="findQuestion" autocomplete="off" aria-controls="faq"></label><p role="status" hidden>${tr('No match. Try another word or ask your teacher.|کوئی جواب نہیں ملا۔ دوسرا لفظ آزمائیں یا استاد سے پوچھیں۔|जवाब नहीं मिला। दूसरा शब्द लिखें या उस्ताद से पूछें।')}</p></div>`
 const supportLinks=()=>`<div class="wrap notes">${support}<bdi dir="ltr">+91 6307133237</bdi></div><div class="wrap contact-list">${[
   ['Course enquiry|کورس کی معلومات|कोर्स की जानकारी',contact],
   ['Help with an application|درخواست میں مدد|आवेदन में मदद',ask('I need help with my application. What details do you need?|میری درخواست میں مدد کے لیے کیا معلومات چاہئیں؟|आवेदन में मदद के लिए क्या जानकारी चाहिए?')],
   ['Question about a payment|ادائیگی کا سوال|फ़ीस का सवाल',ask('Please check my fee status before I make another payment.|مزید ادائیگی سے پہلے میری فیس کی تصدیق کر دیں۔|दोबारा भुगतान करने से पहले मेरी फ़ीस की स्थिति बता दें।')],
   ['I need my class link|کلاس کا لنک چاہیے|क्लास का लिंक चाहिए',zoom],
   ['Private question|نجی سوال|निजी सवाल',ask('How can I ask a private question?|میں نجی سوال کیسے پوچھوں؟|मैं निजी सवाल कैसे पूछूँ?')]
   ].map(([text,href])=>`<a href="${href}">${tr(text)} <span>WhatsApp ↗</span></a>`).join('')}</div>`+p.social()
 const policies=()=>'<div class="wrap prose">'+terms+
    info('Payment and admission|فیس اور داخلہ|फ़ीस और दाख़िला','Confirm your place and amount with the teacher on WhatsApp. Pay only to the teacher’s verified QR. Submitting a form does not reserve a seat.|استاد سے واٹس ایپ پر سیٹ اور رقم کی تصدیق کریں۔ فیس صرف استاد کے تصدیق شدہ کیو آر پر دیں۔ صرف فارم سے سیٹ پکی نہیں ہوتی۔|WhatsApp पर उस्ताद से सीट और फ़ीस पक्की करें। सिर्फ़ उनके सत्यापित QR पर भुगतान करें। फ़ॉर्म से सीट पक्की नहीं होती।')+
    info('Class conduct|کلاس کے آداب|क्लास के नियम','Keep class links private. Do not record classmates or share personal questions in the group.|لنک نجی رکھیں۔ دوسروں کو ریکارڈ نہ کریں اور گروپ میں ذاتی سوالات نہ بھیجیں۔|लिंक निजी रखें। दूसरों की रिकॉर्डिंग न करें और समूह में निजी सवाल साझा न करें।')+'</div>'
 const joinGuide=(compact=false)=>{
  const request=compact?tr('Request Zoom link|زوم لنک لیں|Zoom लिंक माँगें')+' ↗':tr('Request Zoom link on WhatsApp|واٹس ایپ پر زوم لنک مانگیں|WhatsApp पर Zoom लिंक माँगें')
  return `<div class="zoom-panel wrap">
   <a class="zoom-app" href="https://zoom.us/download" target="_blank" rel="noopener noreferrer">
    ${zoomIcon}
    <strong dir="ltr">Zoom Workplace</strong>
    <span>${icon('M12 3v12m-5-5 5 5 5-5M4 16v4h16v-4')}${tr('Download app|ایپ ڈاؤن لوڈ کریں|ऐप डाउनलोड करें')}</span>
   </a>
   <div class="join-guide">
    ${compact?`<div class="join-quick"><p>${tr('Already enrolled? Ask for your private Zoom link using your registered WhatsApp number.|داخلہ ہو چکا ہے؟ اپنے رجسٹرڈ واٹس ایپ نمبر سے زوم کا لنک طلب کریں۔|दाख़िला हो गया है? अपने रजिस्टर्ड WhatsApp नंबर से Zoom लिंक माँगें।')}</p></div>`:''}
    <div class="join-steps"${compact?' id="joining" hidden':''}>
     ${info('Before class|کلاس سے پہلے|क्लास से पहले','After confirmation, use your registered WhatsApp number to request the private invite. For a child, use the guardian’s number.|داخلے کی تصدیق کے بعد رجسٹرڈ واٹس ایپ نمبر سے لنک مانگیں۔ بچوں کے لیے سرپرست کا نمبر استعمال کریں۔|दाख़िले की पुष्टि के बाद अपने रजिस्टर्ड WhatsApp नंबर से निजी लिंक माँगें। बच्चों के लिए अभिभावक का नंबर इस्तेमाल करें।')}
     ${info('At class time|کلاس کے وقت|क्लास के समय','Open the invite in Zoom. Enter the passcode if prompted. Keep the link private and mute your microphone until you speak.|لنک زوم میں کھولیں، ضرورت ہو تو پاس کوڈ ڈالیں۔ لنک نجی رکھیں اور بات کرنے تک مائیک بند رکھیں۔|Zoom में लिंक खोलें। ज़रूरत हो तो पासकोड डालें। लिंक निजी रखें और बोलने तक माइक बंद रखें।')}
    </div>
    <a class="btn request-invite" href="${zoom}">${wa}${request}</a>
   </div>
  </div>`
 }
 const joinSection=()=>`<section class="join-overview" id="join-info">${head(routes.join[1],more('#joining',routes.join[1],'joining'))}
  ${joinGuide(true)}</section>`
 const help=()=>`<section class="help-overview" id="get-help">${head(routes.contact[1],more('#support-links',routes.contact[1],'support-links'))}
  <div class="wrap help-actions">${link('chat','btn')}<a class="btn" href="${contact}">WhatsApp ↗</a></div>
  <div id="support-links" hidden>${supportLinks()}</div></section>`
 const questions=()=>`<div class="home-answers wrap">${p.faq(more('#questions',routes.faq[1],'questions'),faqSearch())}</div>`
 const steps=n=>`<ol class="apply-steps wrap">${['Batch|وقت|बैच','Details|تفصیلات|जानकारी','Review|جائزہ|समीक्षा'].map((label,i)=>`<li ${n===i?'aria-current="step"':''}><b>${i+1}</b>${tr(label)}</li>`).join('')}</ol>`
 const classroom=()=>`<section class="class-overview"><div class="wrap">
  <div class="class-copy"><div class="tag zoom-tag">${zoomIcon}${tr('Live on Zoom|زوم پر براہِ راست|Zoom पर लाइव')}</div>
   ${head('Inside a class|کلاس میں کیا ہوگا؟|क्लास में क्या होगा?',more(routes.course[0],routes.course[1]))}
   <p>${tr('Watch how to perform wudu and salah, then ask about a step you find difficult. Bring questions from school or home to the daily discussion.|وضو اور نماز کا طریقہ دیکھیں، پھر جہاں مشکل ہو وہاں سوال پوچھیں۔ روزانہ کی گفتگو میں گھر یا اسکول سے متعلق سوال بھی کر سکتے ہیں۔|वुज़ू और नमाज़ का तरीक़ा देखें और जहाँ मुश्किल हो, सवाल पूछें। रोज़ की बातचीत में घर या स्कूल से जुड़े सवाल भी ला सकते हैं।')}</p>
  </div><div class="teacher-brief" id="your-teacher">${more(routes.teacher[0]+'#about-me',routes.teacher[1])}${p.mentor(true)}</div>
 </div></section>`
 const guide=()=>`<section class="wrap enrol-guide">
  <div class="guide-lead"><div class="tag">${tr('For new students|نئے طلبہ کے لیے|नए विद्यार्थियों के लिए')}</div>
  ${head('How admission works|داخلے کا طریقہ|दाख़िला कैसे लें',more('#admission-rules',routes.policies[1],'admission-rules'))}
  ${link('fees','btn guide-batch',tr('Choose a batch|کلاس کا وقت منتخب کریں|बैच चुनें')+' →')}
</div>
  <ol>
   <li><h3><a class="guide-schedule" href="#class-times">${tr('See class times|کلاس کے اوقات دیکھیں|क्लास का समय देखें')} →</a></h3>
   <p>${tr('Pick morning or night. Choose Either if your teacher can decide.|صبح یا رات کا وقت چنیں۔ اگر استاد وقت طے کریں تو ”کوئی ایک“ منتخب کریں۔|सुबह या रात चुनें। उस्ताद समय तय कर सकते हैं तो “कोई एक” चुनें।')}</p></li>
   <li><h3>${tr('Send your application|درخواست بھیجیں|आवेदन भेजें')}</h3>
   <p>${tr('You’ll need a photo and a WhatsApp number. A parent or guardian applies for students under 18.|تصویر اور واٹس ایپ نمبر درکار ہیں۔ ۱۸ سال سے کم عمر کے لیے سرپرست درخواست دیں۔|एक फ़ोटो और WhatsApp नंबर चाहिए। 18 साल से कम उम्र के लिए अभिभावक आवेदन करें।')}</p></li>
   <li><h3>${tr('Confirm with your teacher|استاد سے تصدیق کریں|उस्ताद से पुष्टि करें')}</h3>
   <p>${tr('Send your application ID on WhatsApp. Confirm your place and the teacher’s QR code before paying.|درخواست کا نمبر واٹس ایپ پر بھیجیں۔ فیس دینے سے پہلے سیٹ اور استاد کے کیو آر کوڈ کی تصدیق کریں۔|आवेदन ID WhatsApp पर भेजें। फ़ीस देने से पहले सीट और उस्ताद के QR कोड की पुष्टि करें।')}</p></li>
  </ol><div id="admission-rules" hidden>${policies()}</div></section>`
 const lessons=()=>`<div class="wrap lesson-views"><a href="#topics">${tr('Lessons|اسباق|सबक़')}</a><a href="#roadmap">${tr('30-day plan|۳۰ دن کا منصوبہ|30 दिन का प्लान')}</a></div>`+p.topics()+roadmapView()
 const pages={
  home:()=>p.hero()+catalogue()+classroom()+liveTimes()+guide()+joinSection()+questions()+help(),
  course:()=>title('Islamic Foundation Course|اسلامی فاؤنڈیشن کورس|इस्लामी फ़ाउंडेशन कोर्स')+
   catalogue()+learner()+liveTimes()+guide()+joinSection()+questions()+help(),
  teacher:()=>title('Mufti Muhammad Ammar Misbahi|مفتی محمد عمار مصباحی|मुफ़्ती मुहम्मद अम्मार मिस्बाही')+teacher()+
    journey()+help()+nextStep('course','Explore the course|کورس کی تفصیل|कोर्स की जानकारी'),
  syllabus:()=>title('Your learning plan|آپ کا تعلیمی منصوبہ|आपकी पढ़ाई का प्लान')+lessons()+nextStep('schedule','See class times|کلاس کے اوقات دیکھیں|क्लास का समय देखें'),
  schedule:()=>title('Class timings|کلاس کے اوقات|क्लास का समय')+p.schedule()+session+nextStep('fees','Review batch and fees|وقت اور فیس دیکھیں|बैच और फ़ीस देखें'),
  fees:()=>title('Course admission|کورس میں داخلہ|कोर्स में दाख़िला')+steps(0)+p.fees(),
  admission:()=>title('Apply for admission|درخواست داخلہ|दाख़िले के लिए आवेदन')+steps(1)+admissionPanel(),
  faq:()=>title('Student and parent FAQs|طلبہ اور والدین کے سوالات|छात्रों और अभिभावकों के सवाल')+faqSearch()+p.faq()+nextStep('contact','Ask another question|مزید سوال پوچھیں|एक और सवाल पूछें'),
  join:()=>title('Join your Zoom class|زوم کلاس میں شامل ہوں|अपनी Zoom क्लास जॉइन करें')+'<div id="join-info">'+joinGuide()+'</div>'+liveTimes()+guide()+questions()+help(),
  contact:()=>title('Message the teacher|استاد سے رابطہ|उस्ताद से संपर्क')+supportLinks(),
  privacy:()=>title('Privacy policy|رازداری کی پالیسی|गोपनीयता नीति')+'<div class="wrap prose">'+(tr(notice)+'|'+t(...policyText)).split('|').map(x=>'<p>'+x+'</p>').join('')+'</div>'+nextStep('contact','Ask about your data|اپنی معلومات کے بارے میں پوچھیں|अपनी जानकारी के बारे में पूछें'),
  policies:()=>title('Course policies|کورس کے اصول|कोर्स के नियम')+policies()+nextStep('contact','Ask about course policies|کورس کے اصول معلوم کریں|कोर्स के नियमों के बारे में पूछें'),
  missing:()=>title('Page not found|صفحہ نہیں ملا|पेज नहीं मिला')+recoveryLinks(['home','course','contact'])
 }
 return {key,navigation,headerAction,footerGroups,body:pages[key]()}
}

function addShare(box,path){
 const url=new URL(path,location.origin)
 url.searchParams.set('lang',lang)
 const btn=document.createElement('button')
 btn.type='button'
 btn.textContent=tr('Copy link|لنک کاپی کریں|लिंक कॉपी करें')
 btn.onclick=async()=>{
  try{await navigator.clipboard.writeText(url.href);btn.textContent=tr('Copied|کاپی ہوگیا|कॉपी हुआ')}
  catch{window.prompt(btn.textContent,url.href)}
 }
 const waLink=document.createElement('a')
 waLink.href='https://wa.me/?text='+encodeURIComponent(url.href)
 waLink.textContent='WhatsApp ↗'
 const row=document.createElement('div')
 row.className='share-row'
 row.append(btn,waLink)
 box.append(row)
}
function openQuestion(){
 if(!/^#question-[1-9]$/.test(location.hash))return
 const question=document.getElementById(location.hash.slice(1))
 if(question){
  const search=document.querySelector('#findQuestion')
  if(search&&question.hidden){search.value='';search.oninput()}
  question.open=true
  question.scrollIntoView({block:'start',behavior:'instant'})
 }
}
function bindPageLinks(){
 const share=document.querySelector('[data-share]')
 if(share){
  const toggle=document.createElement('button')
  toggle.type='button'
  toggle.className='share-toggle'
  toggle.textContent=tr('Share|شیئر کریں|शेयर करें')
  const panel=document.createElement('div')
  panel.id='share-options'
  toggle.setAttribute('aria-controls',panel.id)
  const display=open=>{panel.hidden=!open;toggle.setAttribute('aria-expanded',String(open))}
  display(false)
  toggle.onclick=()=>display(panel.hidden)
  share.onfocusout=e=>{if(!share.contains(e.relatedTarget))display(false)}
  share.onkeydown=e=>{if(e.key==='Escape'){display(false);toggle.focus()}}
  share.append(toggle,panel)
  addShare(panel,location.pathname)
 }
 syncLessonView()
 const search=document.querySelector('#findQuestion')
 if(search){
  const questions=[...document.querySelectorAll('#faq details')]
  search.oninput=()=>{
   const phrase=search.value.trim().toLowerCase()
   for(const item of questions){
    const content=[...item.querySelectorAll('summary,p')].map(el=>el.textContent).join(' ').toLowerCase()
    item.hidden=!content.includes(phrase)
   }
   document.querySelector('.find-answer [role=status]').hidden=questions.some(item=>!item.hidden)
  }
 }
 document.querySelectorAll('#faq details').forEach((node,i)=>{
  node.id='question-'+(i+1)
  if(location.hash==='#'+node.id)node.open=true
  addShare(node,'/#'+node.id)
 })
 openQuestion()
}

function syncLessonView(){
 const tabs=document.querySelector('.lesson-views')
 if(!tabs)return
 const plan=location.hash==='#roadmap'
 document.getElementById('topics').hidden=plan
 document.getElementById('roadmap').hidden=!plan
 for(const a of tabs.querySelectorAll('a')){
  if((a.hash==='#roadmap')===plan)a.setAttribute('aria-current','location')
  else a.removeAttribute('aria-current')
 }
}
function changeLessonView(){
 syncLessonView()
 if(['#topics','#roadmap'].includes(location.hash))document.querySelector('.lesson-views')?.scrollIntoView({block:'start'})
}
