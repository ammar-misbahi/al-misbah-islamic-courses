let lang='en',ur=false,dark=false
try{lang=localStorage.lang||'en';dark=localStorage.theme==='dark'}catch{}
const requestedLang=new URLSearchParams(location.search).get('lang')
if(['en','ur','hi'].includes(requestedLang))lang=requestedLang
if(!['en','ur','hi'].includes(lang))lang='en'
const t=(en,u,h)=>ur?u:lang==='hi'?(h||hi[en]||en):en,svg=d=>'<svg viewBox="0 0 24 24" aria-hidden="true">'+d+'</svg>',icon=d=>svg('<path d="'+d+'"/>')
const wa=icon('M21.5 11.8a9.5 9.5 0 0 1-14 8.4L2 22l1.6-5.4A9.5 9.5 0 1 1 21.5 11.8Z M8 7q-2 1 0 5t7 5q2 0 2-2l-3-1.6-1.3 1.2q-2.7-1-3.6-3.8L10.3 9 9 7Z')
const zoomIcon='<img class="zoom-icon" src="/zoom-workplace.png" width="60" height="60" decoding="async" alt="">'
const brand='<a class="brand" href="/" dir="ltr" aria-label="Al Misbah Islamic Courses"><svg viewBox="0 0 54 54" aria-hidden="true"><path fill="#c49038" stroke="none" d="M27 0q0 5-7 9h14Q27 5 27 0M20 11h14l-2 11-5 5-5-5Z"/><path stroke="#fff4cc" d="M26 14v6m3-6v6"/><path fill="currentColor" stroke="none" d="M27 45Q22 29 4 28L7 13Q24 18 27 38Q30 18 47 13L50 28Q32 29 27 45M26 49Q16 38 0 38L3 31Q19 32 26 49M28 49Q35 32 51 31L54 38Q38 38 28 49"/><path d="M3 43q12-1 24 8 12-9 24-8"/></svg><span>Al Misbah <small>Islamic Courses</small></span></a>'
const bleedingTypes=[
 ['Haiz','حیض','हैज़','Menstruation','ماہواری','माहवारी'],
 ['Nifas','نفاس','निफ़ास','Postnatal bleeding','ولادت کے بعد خون','बच्चे के जन्म के बाद ख़ून'],
 ['Istihaza','استحاضہ','इस्तिहाज़ा','Bleeding outside haiz or nifas','حیض و نفاس کے علاوہ خون','हैज़ और निफ़ास के अलावा ख़ून']
]
function productImage(alt=''){
 return `<img class="menstrual-products" src="/menstrual-products.webp?v=10" width="1200" height="800" alt="${alt}" loading="lazy" decoding="async">`
}
function bleedingGraphic(){
 return `<figure class="bleeding-graphic">${productImage(t('Sanitary pad, tampons, menstrual cup and an illustrative sample of menstrual bleeding','سینیٹری پیڈ، ٹیمپون، ماہواری کا کپ اور خون کی علامتی تصویر','सैनिटरी पैड, टैम्पॉन, मेंस्ट्रुअल कप और माहवारी के ख़ून का संकेत'))}<div class="bleeding-legend"><p class="products-label">${t('Sanitary pad · Tampon · Menstrual cup','سینیٹری پیڈ • ٹیمپون • ماہواری کا کپ','सैनिटरी पैड · टैम्पॉन · मेंस्ट्रुअल कप')}</p><ul class="bleeding-types">${bleedingTypes.map(([a,b,c,d,e,f])=>`<li><strong>${t(a,b,c)}</strong><span>${t(d,e,f)}</span></li>`).join('')}</ul><figcaption>${t('Educational illustration. Appearance alone does not determine the ruling.','تعلیمی تصویر۔ صرف خون کی شکل سے حکم طے نہیں ہوتا۔','शैक्षिक चित्र। सिर्फ़ ख़ून की शक्ल से हुक्म तय नहीं होता।')}</figcaption></div></figure>`
}
function lessonCard([a,b,c,d],i){
 const fiqh=i===6
 const image=fiqh?productImage():`<img loading="lazy" decoding="async" src="/${i}.webp" alt="">`
 return `<article${fiqh?' id="haiz-nifas-istihaza" class="bleeding-card"':''}>
  ${image}
  <div><span class="lesson-no" aria-hidden="true">0${i+1}</span><h3 id="topic-${i+1}">${t(a,b)}</h3><p>${t(c,d)}</p>
   <button class="read" aria-labelledby="topic-${i+1}" data-topic="${i}" aria-expanded="false"><span class="lesson-action">${t("View lesson details","سبق کی تفصیل","और जानें")}</span><span aria-hidden="true">＋</span></button>
  </div>
  ${fiqh?`<template class="lesson-extras">${bleedingGraphic()}</template>`:''}
 </article>`
}
const themeLabel=()=>dark?t('Light mode','روشن موڈ'):t('Dark mode','ڈارک موڈ')
const themeGlyph=()=>dark?icon('M17 12a5 5 0 1 1-10 0 5 5 0 1 1 10 0M12 2v2m0 16v2M2 12h2m16 0h2M5 5l1 1m12 12 1 1M5 19l1-1M18 6l1-1'):icon('M21 14A9.6 9.6 0 0 1 10 3 9.4 9.4 0 1 0 21 14Z')
let menuListeners
// Ordinary page links stay native. Carry just the clicked route across
// the navigation so the new page can animate its active underline once.
function navIndicator(nav){
 const active=nav.querySelector(':scope > a[aria-current="page"]')
 const key='al-misbah-nav'
 try{
  const move=JSON.parse(sessionStorage.getItem(key))
  sessionStorage.removeItem(key)
  if(active&&move?.to===active.pathname&&Date.now()-move.at<10000&&
    matchMedia('(min-width:1161px) and (prefers-reduced-motion:no-preference)').matches){
   const source=[...nav.children].find(a=>a.pathname===move.from)
   if(source){
    const start=source.getBoundingClientRect(),end=active.getBoundingClientRect()
    if(end.width&&start.width){
     active.style.setProperty('--line-from',`translateX(${start.left-end.left}px) scaleX(${start.width/end.width})`)
     active.classList.add('nav-arrival')
     const clear=()=>active.classList.remove('nav-arrival')
     active.addEventListener('animationend',clear,{once:true})
     active.addEventListener('animationcancel',clear,{once:true})
    }
   }
  }
 }catch{}
 nav.addEventListener('click',event=>{
  const target=event.target.closest('a')
  if(!active||target?.parentElement!==nav||target===active||event.defaultPrevented||
     event.button!==0||event.ctrlKey||event.metaKey||event.shiftKey||event.altKey)return
  try{sessionStorage.setItem(key,JSON.stringify({from:active.pathname,to:target.pathname,at:Date.now()}))}catch{}
 })
}
function render(){
ur=lang==='ur'
const opened=[...document.querySelectorAll('details:not(.listing-grid details)')].map(d=>d.open)

document.documentElement.dir=ur?'rtl':'ltr';document.documentElement.lang=lang;document.documentElement.className=dark?'dark':''
const contact='https://wa.me/916307133237?text='+encodeURIComponent(t('Assalamu Alaikum, I would like to enquire about the 30-day Foundation Course.','السلام علیکم، مجھے ۳۰ روزہ اسلامی کورس میں داخلے کی معلومات درکار ہیں۔'))
const zoom='https://wa.me/916307133237?text='+encodeURIComponent(t('Assalamu Alaikum, please share the Zoom class passcode and joining details for Al Misbah.','السلام علیکم، براہ کرم زوم کلاس کا پاس کوڈ بتا دیں۔'))
const topics=[
['Faith & beliefs','ایمان و عقائد','How do I respond when a friend questions my faith?','اگر کوئی دوست میرے عقیدے پر سوال کرے تو میں کیا جواب دوں؟'],
['Wudu & ghusl','وضو، غسل اور طہارت','What if I’m unsure whether I still have wudu?','اگر شک ہو کہ وضو باقی ہے یا نہیں تو کیا کروں؟'],
['Salah & fasting','نماز اور روزہ','How do I manage prayer times and fasting on exam days?','امتحان کے دنوں میں نماز اور روزے کا اہتمام کیسے کروں؟'],
['Daily duas & manners','دعائیں، معانی اور آداب','What do the duas I recite each day actually mean?','جو دعائیں میں روز پڑھتا ہوں ان کا مطلب کیا ہے؟'],
['Social media etiquette','سوشل میڈیا کے شرعی آداب','Can I share a screenshot of a private chat with friends?','کیا کسی کی ذاتی گفتگو کا اسکرین شاٹ دوستوں کو بھیجنا درست ہے؟'],
['Women’s fiqh','خواتین کے مخصوص مسائل','How do haiz, nifas and istihaza affect prayer and fasting?','حیض، نفاس اور استحاضہ میں نماز اور روزے کے کیا احکام ہیں؟'],
['Haiz, Nifas & Istihaza','حیض، نفاس اور استحاضہ','Understanding the three types of bleeding and their rulings in Islamic fiqh.','خون کی تین اقسام اور ان کے شرعی احکام کو سمجھیں۔']]
const faq=[
['Who can join?','کون شامل ہو سکتا ہے؟','School and college students learn together in one live Zoom class. We start with the basics.','اسکول اور کالج کے طلبہ و طالبات ایک ہی زوم کلاس میں ساتھ پڑھیں گے۔ آغاز بنیادی باتوں سے ہوگا۔'],
['Can I ask about something outside the lesson?','کیا سبق سے ہٹ کر بھی سوال کر سکتے ہیں؟','Yes. Bring your questions about faith, worship or daily life to the live discussion.','جی ہاں، عقائد، عبادات اور روزمرہ زندگی سے متعلق اپنے سوالات کلاس میں بلا جھجھک پوچھیں۔'],
['How do I join on Zoom?','زوم کلاس میں کیسے شامل ہوں؟','After admission, request your Zoom link and passcode on WhatsApp.','داخلے کے بعد زوم لنک اور پاس کوڈ واٹس ایپ پر حاصل کریں۔']]
topics.concat(faq).forEach(([a,b,c],i)=>{hi[a]=hindi[i][0];hi[c]=hindi[i][1]})
const madina=t('Green Dome · Madinah','گنبدِ خضرا • مدینہ منورہ','गुम्बद-ए-ख़ज़रा • मदीना')
const label=tr('WhatsApp|واٹس ایپ|WhatsApp'),syll=t('Curriculum','نصاب')
const root=document.querySelector('#app')
const reuse=!location.search.includes('editorPreview') && lang==='en' && root.dataset.prerendered==='1'
if(!reuse){
 const portrait=`<svg class="portrait" viewBox="0 0 224 296" aria-hidden="true"><defs><clipPath id="face"><circle cx="112" cy="161" r="90"/></clipPath><pattern id="inlay" width="52" height="52" patternUnits="userSpaceOnUse"><path d="M26 0 52 26 26 52 0 26ZM8 8H44V44H8Z" fill="none" stroke="#fffbe4" stroke-width="1.2"/></pattern><path id="arch" d="M6 290V121Q6 77 28 67Q29 45 56 38Q92 28 112 6Q132 28 168 38Q195 45 196 67Q218 77 218 121V290Z"/></defs><use href="#arch" fill="#d5d8b6" stroke="#ae7824" stroke-width="6"/><use href="#arch" fill="url(#inlay)" stroke="#f6d684" stroke-width="2"/><image href="/teacher.webp" x="22" y="71" width="180" height="180" clip-path="url(#face)"/><circle cx="112" cy="161" r="91" fill="none" stroke="#c38e2d" stroke-width="4"/></svg>`
 const {navigation,body,headerAction,footerGroups,key}=pageLayout({
  contact,zoom,topics,portrait,parts:{
   hero:()=>`<section class="hero" data-enter><div class="wrap"><div class="intro">
<div class="tag">${t('30-day Foundation Course','۳۰ روزہ اسلامی فاؤنڈیشن کورس','30 दिन का फ़ाउंडेशन कोर्स')}</div>
<h1>${t('Understand Islam.<br><i>Live it daily.</i>','دین کو سمجھیں،<br><i>زندگی میں اپنائیں۔</i>','दीन को समझें।<br><i>ज़िंदगी में अपनाएँ।</i>')}</h1>
<div class="hero-body"><a class="byline" href="/about-mufti-muhammad-ammar-misbahi/">${tr('Study with|استاد|उस्ताद')} <span data-teacher-link>${t('Mufti Muhammad Ammar Misbahi','مفتی محمد عمار مصباحی','मुफ़्ती मुहम्मद अम्मार मिस्बाही')}</span>.</a>
<p class="lead">${tr('Learn the essentials of faith, prayer and daily life, with time for your questions.|ایمان، نماز اور روزمرہ زندگی کے ضروری مسائل سیکھیں اور اپنے سوالات بھی پوچھیں۔|ईमान, नमाज़ और रोज़मर्रा की ज़िंदगी की ज़रूरी बातें सीखें और अपने सवाल भी पूछें।')}</p></div>
<div class="row cta"><a class="btn gold" data-apply href="/admission/">${tr(routes.admission[1])}</a><a class="sample-link" href="#topics">${tr('Explore lessons|اسباق دیکھیں|सबक़ देखें')} <span aria-hidden="true">↓</span></a></div>
<div class="limit" role="status">${tr('Checking admissions…|داخلے کی معلومات…|दाख़िले की जानकारी…')}</div></div>
<picture class="campus"><source media="(max-width:760px)" width="1390" height="1132" srcset="/phone-420.webp 420w, /phone-780.webp 780w, /phone-1120.webp 1120w" sizes="100vw"><img fetchpriority="high" src="/classroom-864.webp" srcset="/classroom-512.webp 512w, /classroom-864.webp 864w, /classroom-1280.webp 1280w, /classroom-1706.webp 1706w" sizes="(max-width:1020px) 58vw, (min-width:1621px) 1010px, 64vw" width="1706" height="922" alt="${tr('Mufti Muhammad Ammar Misbahi and an illustration of Al Jamiatul Ashrafia, Mubarakpur|مفتی محمد عمار مصباحی اور الجامعۃ الاشرفیہ مبارک پور|मुफ़्ती मुहम्मद अम्मार मिस्बाही और अल जामिअतुल अशरफ़िया, मुबारकपुर')}"></picture></div>
<div class="wrap course-facts">
<a href="#class-times">${icon('M3 6h18v15H3zM3 10h18M7 3v5m10-5v5')}<span><b>${tr('30 days|۳۰ دن|30 दिन')}</b><small>${tr('One hour daily|روزانہ ایک گھنٹہ|रोज़ एक घंटा')}</small></span></a>
<a href="#join-info">${icon('M2 5h13v14H2zM15 10l7-4v12l-7-4')}<span><b>${t('Live on Zoom','براہِ راست زوم پر')}</b><small>${tr('Ask questions in class|کلاس میں سوال کریں|क्लास में सवाल पूछें')}</small></span></a>
<a href="#class-times">${icon('M21 12a9 9 0 1 1-18 0 9 9 0 1 1 18 0M12 7v5l4 2')}<span><b>${tr('Choose a time|وقت چنیں|समय चुनें')}</b><small dir="ltr" data-home-time><span data-time="Morning">10:30 AM</span><span aria-hidden="true"> ${tr('or|یا|या')} </span><span data-time="Night">10:00 PM</span> IST</small><b class="short-time">${t('1 hour daily','روزانہ ایک گھنٹہ')}</b></span></a></div></section>`,
   mentor:(brief=false)=>`<div class="mentor row">
${portrait}
<div class="mentor-copy"><span>${t('Your teacher','آپ کے مدرس','आपके उस्ताद')}</span>${brief?`<h2 data-teacher-name>${t('Mufti Muhammad Ammar Misbahi','مفتی محمد عمار مصباحی')}</h2>`:''}<b>${tr('Islamic jurisprudence and Ifta|فقہ و افتاء|फ़िक़्ह और इफ़्ता')}</b><small>${t('15 years of study at Al Jamiatul Ashrafia','جامعہ اشرفیہ میں ۱۵ سال تعلیم','जामिया अशरफ़िया में 15 साल की पढ़ाई')}</small><small>${t('2 years of teaching experience','۲ سال کا تدریسی تجربہ','2 साल पढ़ाने का तजुर्बा')}</small><p class="teacher-intro">${tr('Maulana Ammar Misbahi grew up in Mubarakpur, Azamgarh. At Al Jamiatul Ashrafia (Ashrafiya), he memorised the Qur’an before studying Dars-e-Nizami and Islamic law.|مولانا عمار مصباحی کی پرورش مبارک پور، اعظم گڑھ میں ہوئی۔ جامعہ اشرفیہ میں قرآن حفظ کرنے کے بعد انہوں نے درسِ نظامی اور فقہ کی تعلیم حاصل کی۔|मौलाना अम्मार मिस्बाही की परवरिश मुबारकपुर, आज़मगढ़ में हुई। जामिया अशरफ़िया में क़ुरआन हिफ़्ज़ करने के बाद उन्होंने दर्स-ए-निज़ामी और फ़िक़्ह की पढ़ाई की।')}</p><span data-bio-end></span></div></div>`,
   schedule:()=>`<section id="zoom" class="schedule wrap"><div class="row"><div><div class="tag zoom-tag">${zoomIcon}${t("Zoom classroom","زوم کلاس","ज़ूम क्लास")}</div><b>${t('Starts 1 Ramadan','آغاز یکم رمضان سے')}</b><p>${t('Expected 9 February 2027 in India, subject to moon sighting.','بھارت میں متوقع تاریخ ۹ فروری ۲۰۲۷ ہے۔ حتمی تاریخ چاند دیکھ کر طے ہوگی۔','भारत में 9 फ़रवरी 2027 से शुरू होने की उम्मीद है। तारीख़ चाँद दिखने पर तय होगी।')}</p><p></p></div>
<div class="schedule-choices">${sessionCards('schedule')}</div></div></section>`,
   topics:(action='',plan='')=>`<section class="wrap" id="topics"><div class="section-title"><h2>${t('What you’ll learn','آپ کیا سیکھیں گے؟')}</h2>${action}</div>${plan}
<div class="grid">${topics.map(lessonCard).join('')}</div>
<a class="btn lesson-apply" href="/admission/" data-apply>${tr('Apply for this course|کورس میں داخلہ لیں|इस कोर्स के लिए आवेदन करें')} ↗</a></section>`,
   fees:()=>`<section id="fees" class="price"><div class="wrap split"><div><div class="tag">${t('Course fees','کورس فیس')}</div><h2>${tr('One session per day|روزانہ ایک کلاس|रोज़ एक क्लास')}</h2>
<p>${tr('Choose a time for all 30 days. If either time works, your teacher will assign you one batch.|۳۰ دن کے لیے ایک وقت منتخب کریں۔ اگر دونوں وقت مناسب ہوں تو استاد ایک کلاس طے کریں گے۔|30 दिनों के लिए एक समय चुनें। अगर दोनों समय ठीक हैं तो उस्ताद एक बैच तय करेंगे।')}</p>
<p>${tr('After you apply, confirm your place on WhatsApp before paying via the teacher’s QR code.|درخواست کے بعد فیس دینے سے پہلے واٹس ایپ پر اپنی سیٹ اور استاد کے کیو آر کوڈ کی تصدیق کریں۔|आवेदन के बाद WhatsApp पर अपनी सीट पक्की करें। फिर उस्ताद के QR कोड से भुगतान करें।')}</p>
<a class="under" href="/policies/">${tr(routes.policies[1])} →</a></div>
<div class="bill">
${sessionCards('fees')}
<h3 class="bill-heading">${t('Course fees','کورس فیس')}</h3>
<div class="fee-quote" aria-live="polite" aria-atomic="true">
<p id="planDescription"></p>
<div class="fee-breakdown" hidden>
<div><span>${tr('Course fee|کورس فیس|कोर्स फ़ीस')}</span><bdi class="tuition-pair" dir="ltr"><s id="planRegularPrice" hidden></s> <strong id="planTuition"></strong></bdi></div>
<div><span>${tr('Admission fee|ایک بار کی داخلہ فیس|एक बार की दाख़िला फ़ीस')}</span><bdi id="planAdmission" dir="ltr"></bdi></div>
</div>
<div class="fee-quote-prices"><mark id="planDiscount" hidden></mark></div>
<div class="total-band"><div class="fee-total-label">${tr('Total|کل فیس|कुल फ़ीस')}</div>
<strong id="planCurrentPrice" class="fee-pending" aria-busy="true"></strong>
</div>
<p id="planSavings" class="fee-savings" hidden></p>

</div>
<p class="pay-note">${tr('Confirm your seat with the teacher on WhatsApp before paying.|ادائیگی سے پہلے واٹس ایپ پر استاد سے نشست کی تصدیق کریں۔|भुगतान से पहले WhatsApp पर उस्ताद से अपनी जगह की पुष्टि करें।')}</p>
<a class="btn" id="selectFeePlan" data-apply href="/admission/?batch=Morning">${tr('Continue|منتخب کلاس میں داخلہ لیں|चुने हुए बैच में आवेदन करें')}</a>
<small><a href="${contact}" class="fee-contact">${label} · <bdi dir="ltr">+91 6307133237</bdi></a></small></div></div></section>`,
   faq:(action='',search='')=>`<section class="wrap faq" id="faq"><div class="section-title"><h2>${t('Common questions','عام سوالات')}</h2>${action}</div>${faq.map(([a,b,c,d],i)=>`<details><summary>${t(a,b)}</summary><p>${t(c,d)} ${i===2?'<a class="under" href="'+zoom+'">'+t('Request passcode','پاس کوڈ منگوائیں')+'</a>':''}</p></details>`).join('')}${action?`<div id="questions" hidden>${search}${family()}</div>`:family()}</section>`,
   social:()=>`<section id="social" class="wrap networks"><h2>${tr('Follow Al Misbah|المصباح سے جڑے رہیں|अल मिस्बाह से जुड़ें')}</h2>
<div class="network-links">
<a href="https://www.instagram.com/almisbahislamiccourses?fqnt=MXNkd25penJpM3c4dQ==" target="_blank" rel="noopener noreferrer"><span class="insta">${svg('<rect x="3" y="3" width="18" height="18" rx="5"/><circle cx="12" cy="12" r="4"/><circle cx="17.5" cy="6.5" r=".55"/>')}</span><span><strong dir="ltr">Instagram</strong><bdi dir="ltr">@almisbahislamiccourses</bdi><em>${tr('View profile|پروفائل دیکھیں|प्रोफ़ाइल देखें')}</em></span></a>
<a href="https://www.facebook.com/share/1H5p4cc7bG/" target="_blank" rel="noopener noreferrer"><span class="fb">f</span><span><strong dir="ltr">Facebook</strong><bdi dir="ltr">Al Misbah Islamic Courses</bdi><em>${tr('Open Facebook|فیس بک پر دیکھیں|फ़ेसबुक पर देखें')}</em></span></a>
</div></section>`
  }
 })
 root.innerHTML=`
 <a class="skip-course" href="#top">${tr('Skip to content|اصل مواد پر جائیں|मुख्य भाग पर जाएँ')}</a>
 <header><div class="wrap row">${brand}
 <nav id="mainNav" aria-label="${tr('Main menu|مرکزی مینو|मुख्य मेन्यू')}">${navigation}</nav>
 <div class="actions"><span class="language">${icon('M21 12a9 9 0 1 1-18 0 9 9 0 1 1 18 0M3 12h18M12 3c5 4 5 14 0 18-5-4-5-14 0-18')}<select dir="ltr" id="lang" aria-label="English / हिन्दी / اردو">${[['en','English'],['hi','हिन्दी'],['ur','اردو']].map(([k,l])=>`<option value="${k}" ${lang===k?'selected':''}>${l}</option>`).join('')}</select></span><button id="theme" aria-label="${themeLabel()}" aria-pressed="${dark}">${themeGlyph()}</button>${headerAction}<button id="menu" aria-controls="mainNav" aria-expanded="false" aria-label="${tr('Menu|مینو|मेन्यू')}">${icon('M3 5h18M3 12h18M3 19h18')}</button></div></div></header>
 <main id="top" data-page="${key}" tabindex="-1">${body}</main>
 <dialog aria-labelledby="heading"></dialog>${key==='home'?`<footer><div class="wrap footer-main">
 <div class="footer-brand">${brand}${key==="home"?`<button id="dome" aria-haspopup="dialog" aria-label="${madina}"><img loading="lazy" src="/dome-preview.webp" alt=""><span>${t("Madinah","مدینہ منورہ","मदीना")}</span></button>`:""}<a class="row" href="${contact}">${wa} <bdi dir="ltr">+91 6307133237</bdi></a>
 </div>
 ${footerGroups}</div></footer>`:""}<a class="btn float" href="${contact}" aria-label="${label}">${wa}</a>`
}
delete root.dataset.prerendered
document.querySelectorAll('details').forEach((d,i)=>{if(i<opened.length)d.open=opened[i]});document.querySelector('#lang').onchange=e=>{lang=e.target.value;if(requestedLang){const u=new URL(location.href);u.searchParams.set('lang',lang);history.replaceState(null,'',u)}render();document.querySelector('#lang').focus({preventScroll:true})}
if(HAS_ADMISSION&&document.querySelector('#apply'))bindApplication()
bindPageLinks()
const menu=document.querySelector('#menu'),nav=document.querySelector('nav')
navIndicator(nav)
function toggleMenu(open){nav.classList.toggle('expanded',open);menu.setAttribute('aria-expanded',String(open))}
menu.onclick=()=>{
 const open=!nav.classList.contains('expanded')
 toggleMenu(open)
 if(open)nav.querySelector('a')?.focus({preventScroll:true})
}
nav.onclick=e=>{
 const current=e.target.closest('a[aria-current="page"]')
 if(current&&current.pathname===location.pathname&&!e.metaKey&&!e.ctrlKey){
  e.preventDefault()
  document.querySelector('#top').focus({preventScroll:true})
  window.scrollTo({top:0,behavior:'instant'})
 }
 toggleMenu(false)
}
document.onkeydown=e=>{
 if(e.key==='Escape'&&nav.classList.contains('expanded')){
  toggleMenu(false)
  menu.focus({preventScroll:true})
 }
}
function closeOutside(e){
 if(nav.classList.contains('expanded')&&!nav.contains(e.target)&&!menu.contains(e.target))toggleMenu(false)
}
menuListeners?.abort()
menuListeners=new AbortController()
document.addEventListener('pointerdown',closeOutside,{signal:menuListeners.signal})
document.addEventListener('focusin',closeOutside,{signal:menuListeners.signal})
const dialog=document.querySelector('dialog')
const dome=document.querySelector('#dome')
if(dome)dome.onclick=()=>{
 const close=`<form method="dialog"><button aria-label="${t('Close','بند کریں','बंद करें')}">×</button></form>`
 dialog.innerHTML=`${close}<img class="fullDome" src="/madinah.jpg" alt="${madina}"><section><h2 id="heading">${madina}</h2></section>`
 dialog.scrollTop=0
 dialog.showModal()
}
dialog.onclick=e=>{if(e.target===dialog)dialog.close()}
const main=document.querySelector('main')
if(main.querySelector('#topics,#about-me,[data-disclose]')){
 // Load on intent. Keep the last tap while downloading on slow networks.
 let pending,loading,retry
 function clearPending(){
  pending?.removeAttribute('aria-busy')
  pending=null
 }
 function queueLesson(event){
  const button=event.target.closest('[data-topic],[data-disclose]')
  clearPending()
  if(!button)return
  event.preventDefault()
  pending=button
  pending.setAttribute('aria-busy','true')
  init()
 }
 function onHash(){clearPending();init()}
 function intent(e){if(e.target.closest('[data-topic],[data-disclose]'))init()}
 const signal=menuListeners.signal
 main.addEventListener('click',queueLesson,{signal})
 main.addEventListener('pointerover',intent,{signal})
 window.addEventListener('hashchange',onHash,{signal})
 function init(){
  if(loading||signal.aborted)return
  loading=true
  const url='/reader.js?v=5'+(retry?'&retry='+Date.now():'')
  import(url).then(({attach})=>{
   if(!main.isConnected||signal.aborted)return
   attach({main,t,tr,topics,addShare,contact,wa,label,journeyMarkup,signal})
   main.removeEventListener('click',queueLesson)
   main.removeEventListener('pointerover',intent)
   window.removeEventListener('hashchange',onHash)
   retry?.remove()
   const target=pending
   clearPending()
   target?.click()
  }).catch(()=>{
   loading=false
   clearPending()
   if(!main.isConnected||signal.aborted||retry)return
   retry=document.createElement('button')
   retry.className='btn';retry.textContent=t('Retry','دوبارہ کوشش کریں','फिर कोशिश करें')
   retry.onclick=init
   main.prepend(retry)
  })
 }
 if(location.hash||main.querySelector('#about-me')||location.search.includes('editorPreview'))init()
}
const theme=document.querySelector('#theme')
function syncTheme(){
 document.documentElement.classList.toggle('dark',dark)
 theme.setAttribute('aria-label',themeLabel())
 theme.setAttribute('aria-pressed',String(dark))
 theme.innerHTML=themeGlyph()
}
if(reuse&&dark)syncTheme()
theme.onclick=()=>{
 dark=!dark
 syncTheme()
 try{localStorage.theme=dark?'dark':'light'}catch{}
}
try{if(!location.search.includes('editorPreview'))localStorage.lang=lang;localStorage.theme=dark?'dark':'light'}catch{}
}
render()
function openApplicationLink(){
 if(location.pathname!=='/'||location.search.includes('editorPreview'))return
 const path=location.hash==='#admission'?'/admission/':location.hash==='#fees'?'/fees/':''
 if(path)location.replace(path+location.search)
}
openApplicationLink()
window.addEventListener('hashchange',openApplicationLink)
window.addEventListener('hashchange',openQuestion)
window.addEventListener('hashchange',changeLessonView)
