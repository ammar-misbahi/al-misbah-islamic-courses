let lang='en',ur=false,dark=false
try{lang=localStorage.lang||'en';dark=localStorage.theme==='dark'}catch{}
const requestedLang=new URLSearchParams(location.search).get('lang')
if(['en','ur','hi'].includes(requestedLang))lang=requestedLang
if(!['en','ur','hi'].includes(lang))lang='en'
const t=(en,u,h)=>ur?u:lang==='hi'?(h||hi[en]||en):en,svg=d=>'<svg viewBox="0 0 24 24" aria-hidden="true">'+d+'</svg>',icon=d=>svg('<path d="'+d+'"/>')
const wa=icon('M21.5 11.8a9.5 9.5 0 0 1-14 8.4L2 22l1.6-5.4A9.5 9.5 0 1 1 21.5 11.8Z M8 7q-2 1 0 5t7 5q2 0 2-2l-3-1.6-1.3 1.2q-2.7-1-3.6-3.8L10.3 9 9 7Z')
const brand='<a class="brand" href="/" dir="ltr" aria-label="Al Misbah Islamic Courses"><svg viewBox="0 0 54 54" aria-hidden="true"><path fill="#c49038" stroke="none" d="M27 0q0 5-7 9h14Q27 5 27 0M20 11h14l-2 11-5 5-5-5Z"/><path stroke="#fff4cc" d="M26 14v6m3-6v6"/><path fill="currentColor" stroke="none" d="M27 45Q22 29 4 28L7 13Q24 18 27 38Q30 18 47 13L50 28Q32 29 27 45M26 49Q16 38 0 38L3 31Q19 32 26 49M28 49Q35 32 51 31L54 38Q38 38 28 49"/><path d="M3 43q12-1 24 8 12-9 24-8"/></svg><span>Al Misbah <small>Islamic Courses</small></span></a>'
const bleedingTypes=[
 ['Haiz','حیض','हैज़','Menstruation','ماہواری','माहवारी'],
 ['Nifas','نفاس','निफ़ास','Postnatal bleeding','ولادت کے بعد خون','बच्चे के जन्म के बाद ख़ून'],
 ['Istihaza','استحاضہ','इस्तिहाज़ा','Bleeding outside haiz or nifas','حیض و نفاس کے علاوہ خون','हैज़ और निफ़ास के अलावा ख़ून']
]
function bleedingGraphic(){
 return `<figure class="bleeding-graphic"><img class="menstrual-products" src="/menstrual-products.webp?v=10" alt="${t('Sanitary pad, tampons, menstrual cup and an illustrative sample of menstrual bleeding','سینیٹری پیڈ، ٹیمپون، ماہواری کا کپ اور خون کی علامتی تصویر','सैनिटरी पैड, टैम्पॉन, मेंस्ट्रुअल कप और माहवारी के ख़ून का संकेत')}" loading="lazy"><div class="bleeding-legend"><p class="products-label">${t('Sanitary pad · Tampon · Menstrual cup','سینیٹری پیڈ • ٹیمپون • ماہواری کا کپ','सैनिटरी पैड · टैम्पॉन · मेंस्ट्रुअल कप')}</p><ul class="bleeding-types">${bleedingTypes.map(([a,b,c,d,e,f])=>`<li><strong>${t(a,b,c)}</strong><span>${t(d,e,f)}</span></li>`).join('')}</ul><figcaption>${t('Educational illustration. Appearance alone does not determine the ruling.','تعلیمی تصویر۔ صرف خون کی شکل سے حکم طے نہیں ہوتا۔','शैक्षिक चित्र। सिर्फ़ ख़ून की शक्ल से हुक्म तय नहीं होता।')}</figcaption></div></figure>`
}
const bleedingHighlights=[
 ['Definitions & differences','تعریف اور فرق','पहचान और फ़र्क़'],
 ['Duration & purity rules','مدت اور طہارت کے احکام','मुद्दत और पाकी के अहकाम'],
 ['Salah, fasting & ghusl','نماز، روزہ اور غسل','नमाज़, रोज़ा और ग़ुस्ल'],
 ['Practical examples & Q&A','عملی مثالیں اور سوال و جواب','अमली मिसालें और सवाल-जवाब']
]
function bleedingCard(a,b,c,d,i){
 return `<article id="haiz-nifas-istihaza" class="bleeding-card"><div class="fiqh-intro"><h3>${tr('Islamic rulings on Haiz, Nifas and Istihaza|حیض، نفاس اور استحاضہ کے شرعی مسائل|हैज़, निफ़ास और इस्तिहाज़ा के शरई मसाइल')}</h3><p>${tr('In this lesson, we’ll explain the differences between these three conditions and teach the rules of purification, ghusl, prayer and fasting for each, using everyday examples.|اس سبق میں حیض، نفاس اور استحاضہ کا فرق سمجھایا جائے گا اور ہر حالت میں طہارت، غسل، نماز اور روزے کے شرعی مسائل آسان مثالوں سے پڑھائے جائیں گے۔|इस सबक़ में हैज़, निफ़ास और इस्तिहाज़ा का फ़र्क़ समझाया जाएगा। हर हालत में पाकी, ग़ुस्ल, नमाज़ और रोज़े के शरई मसाइल आसान मिसालों से पढ़ाए जाएँगे।')}</p></div>${bleedingGraphic()}<div class="bleeding-content"><h4>${t('What we will teach','ہم کیا پڑھائیں گے؟','हम क्या पढ़ाएँगे?')}</h4><ul class="bleeding-highlights">${bleedingHighlights.map(x=>`<li>${t(...x)}</li>`).join('')}</ul><button class="read" data-topic="${i}" aria-haspopup="dialog">${t('View lesson details','سبق کی تفصیل','और जानें')} <span>＋</span></button></div></article>`
}
const themeLabel=()=>dark?t('Light mode','روشن موڈ'):t('Dark mode','ڈارک موڈ')
const themeGlyph=()=>dark?icon('M17 12a5 5 0 1 1-10 0 5 5 0 1 1 10 0M12 2v2m0 16v2M2 12h2m16 0h2M5 5l1 1m12 12 1 1M5 19l1-1M18 6l1-1'):icon('M21 14A9.6 9.6 0 0 1 10 3 9.4 9.4 0 1 0 21 14Z')
let pendingDialog=0,menuListeners
function render(){
ur=lang==='ur'
const opened=[...document.querySelectorAll('details')].map(d=>d.open)

document.documentElement.dir=ur?'rtl':'ltr';document.documentElement.lang=lang;document.documentElement.className=dark?'dark':''
const contact='https://wa.me/916307133237?text='+encodeURIComponent(t('Assalamu Alaikum, I would like to enquire about the 30-Day Islamic Foundation Course.','السلام علیکم، مجھے ۳۰ روزہ اسلامی کورس میں داخلے کی معلومات درکار ہیں۔'))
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
const privacy=t("Privacy policy","رازداری کی پالیسی","प्राइवेसी नीति")
const label=tr('WhatsApp|واٹس ایپ|WhatsApp'),syll=t('Curriculum','نصاب')
const root=document.querySelector('#app')
const reuse=!location.search.includes('editorPreview') && lang==='en' && root.dataset.prerendered==='1'
if(!reuse){
 const portrait=`<svg class="portrait" viewBox="0 0 224 296" aria-hidden="true"><defs><clipPath id="face"><circle cx="112" cy="161" r="90"/></clipPath><pattern id="inlay" width="52" height="52" patternUnits="userSpaceOnUse"><path d="M26 0 52 26 26 52 0 26ZM8 8H44V44H8Z" fill="none" stroke="#fffbe4" stroke-width="1.2"/></pattern><path id="arch" d="M6 290V121Q6 77 28 67Q29 45 56 38Q92 28 112 6Q132 28 168 38Q195 45 196 67Q218 77 218 121V290Z"/></defs><use href="#arch" fill="#d5d8b6" stroke="#ae7824" stroke-width="6"/><use href="#arch" fill="url(#inlay)" stroke="#f6d684" stroke-width="2"/><image href="/teacher.webp" x="22" y="71" width="180" height="180" clip-path="url(#face)"/><circle cx="112" cy="161" r="91" fill="none" stroke="#c38e2d" stroke-width="4"/></svg>`
 const {navigation,body,headerAction,footerGroups,key}=pageLayout({
  contact,zoom,topics,portrait,parts:{
   hero:()=>`<section class="hero" data-enter><div class="wrap"><div class="intro">
<div class="tag">${t('30-Day Islamic Foundation Course','۳۰ روزہ اسلامی فاؤنڈیشن کورس')}</div>
<h1>${t('Learn your Deen.<br><i>Live it every day.</i>','دین کو سمجھیں،<br><i>زندگی میں اپنائیں۔</i>','दीन को समझें।<br><i>ज़िंदगी में अपनाएँ।</i>')}</h1>
<p class="lead">${t('Practical Islamic lessons for school and college students, with time for your questions every day.','اسکول اور کالج کے طلبہ و طالبات کے لیے آسان دینی تعلیم اور روزانہ آپ کے سوالات کے جواب۔')}</p>
<a class="byline" href="/about-mufti-muhammad-ammar-misbahi/">${icon('M2 9l10-5 10 5-10 5L2 9m4 3v5q6 5 12 0v-5m10-3v8')}<span data-teacher-link>${t('Mufti Muhammad Ammar Misbahi','مفتی محمد عمار مصباحی')}</span></a>
<div class="row cta"><a class="btn gold" data-apply href="/admission/">${tr(routes.admission[1])}</a><a class="sample-link" href="/syllabus/#lesson-1">${icon('M12 6Q7 3 2 5v14q5-2 10 1 5-3 10-1V5q-5-2-10 1v14')}${tr('Read sample lesson|نمونہ سبق پڑھیں|नमूना सबक़ पढ़ें')}</a></div>
<div class="limit" role="status">${tr('Checking admissions…|داخلے کی معلومات…|दाख़िले की जानकारी…')}</div></div><div class="campus"><img fetchpriority="high" src="/ashrafia.webp?cover=1" srcset="/cover-320.webp 320w, /cover-480.webp 480w, /cover-640.webp 640w, /ashrafia.webp?cover=1 864w" sizes="(max-width:740px) 100vw, 70vw" width="864" height="1536" alt="${t('Al Jamiatul Ashrafia, Mubarakpur','الجامعۃ الاشرفیہ، مبارک پور','अल-जामिअतुल अशरफ़िया, मुबारकपुर')}">
<button id="dome" aria-haspopup="dialog" aria-label="${madina}"><img src="/dome-preview.webp" alt=""><span>${t("Madinah","مدینہ منورہ","मदीना")}</span></button></div></div><div class="wrap course-facts">
<a href="/schedule/">${icon('M3 6h18v15H3zM3 10h18M7 3v5m10-5v5')}<span><b data-start>${t("Starts 1 Ramadan","آغاز یکم رمضان سے")}</b><small data-moon-note>${tr('Subject to moon sighting|رؤیت ہلال کے مطابق|चाँद दिखने पर')}</small></span></a>
<a href="/schedule/">${icon('M21 12a9 9 0 1 1-18 0 9 9 0 1 1 18 0M12 7v5l4 2')}<span><b>${tr('Class times|اوقات کلاس|क्लास का समय')}</b><small dir="ltr" data-home-time><span data-time="Morning">10:30 AM</span><span aria-hidden="true"> / </span><span data-time="Night">10:00 PM</span> IST</small></span></a>
<a href="/join-class/">${icon('M3 5h12v14H3zM15 10l6-4v12l-6-4')}<span><b>${t('1 hour daily','روزانہ ایک گھنٹہ')}</b><small>${t('Live on Zoom','براہِ راست زوم پر')}</small></span></a>
<a href="/contact/">${icon('M4 4h16v13H9l-5 4V4M8 9h8M8 13h5')}<span><b>${tr('Daily Q&A|روزانہ سوال جواب|रोज़ सवाल-जवाब')}</b><small>${tr('Ask your teacher|استاد سے پوچھیں|उस्ताद से पूछें')}</small></span></a></div></section>`,
   mentor:(brief=false)=>`<div class="mentor row">
${portrait}
<div><span>${t('Your teacher','آپ کے مدرس','आपके उस्ताद')}</span>${brief?`<h2 data-teacher-name>${t('Mufti Muhammad Ammar Misbahi','مفتی محمد عمار مصباحی')}</h2>`:''}<b>${tr('Islamic jurisprudence and Ifta|فقہ و افتاء|फ़िक़्ह और इफ़्ता')}</b><small>${t('15 years of study at Al Jamiatul Ashrafia','جامعہ اشرفیہ میں ۱۵ سال تعلیم','जामिया अशरफ़िया में 15 साल की पढ़ाई')}</small><small>${t('2 years of teaching experience','۲ سال کا تدریسی تجربہ','2 साल पढ़ाने का तजुर्बा')}</small>${brief?`<a href="${routes.teacher[0]}" class="under">${tr('Meet your teacher|استاد کا تعارف|उस्ताद से मिलें')} →</a>`:`<button class="bio btn" id="about" aria-haspopup="dialog">${t("About me","میرا تعارف","मेरे बारे में")} ↗</button>`}</div></div>`,
   schedule:()=>`<section id="zoom" class="schedule wrap"><div class="row"><div><div class="tag">${t("Zoom classroom","زوم کلاس","ज़ूम क्लास")}</div><b>${t('Starts 1 Ramadan','آغاز یکم رمضان سے')}</b><p>${t('Expected 9 February 2027 in India, subject to moon sighting.','بھارت میں متوقع تاریخ ۹ فروری ۲۰۲۷ ہے۔ حتمی تاریخ چاند دیکھ کر طے ہوگی۔','भारत में 9 फ़रवरी 2027 से शुरू होने की उम्मीद है। तारीख़ चाँद दिखने पर तय होगी।')}</p><p></p></div>
<div class="schedule-choices">${sessionCards('schedule')}</div></div></section>`,
   topics:()=>`<section class="wrap" id="topics"><div class="center"><div class="tag">${syll}</div><h2>${t('What you’ll learn','آپ کیا سیکھیں گے؟')}</h2></div>
<div class="grid">${topics.map(([a,b,c,d],i)=>i===6?bleedingCard(a,b,c,d,i):`<article><img loading="lazy" decoding="async" src="/${i}.webp" alt=""><div><h3>${t(a,b)}</h3><p>${t(c,d)}</p><button class="read" data-topic="${i}" aria-haspopup="dialog">${t("View lesson details","سبق کی تفصیل","और जानें")} <span>＋</span></button></div></article>`).join('')}</div></section>`,
   fees:()=>`<section id="fees" class="price"><div class="wrap split"><div><div class="tag">${t('Course fees','کورس فیس')}</div><h2>${tr('One session per day|روزانہ ایک کلاس|रोज़ एक क्लास')}</h2>
<p>${tr('Choose a time for all 30 days. If either time works, your teacher will assign you one batch.|۳۰ دن کے لیے ایک وقت منتخب کریں۔ اگر دونوں وقت مناسب ہوں تو استاد ایک کلاس طے کریں گے۔|30 दिनों के लिए एक समय चुनें। अगर दोनों समय ठीक हैं तो उस्ताद एक बैच तय करेंगे।')}</p>
<p>${tr('After you apply, confirm your place on WhatsApp before paying via the teacher’s QR code.|درخواست کے بعد فیس دینے سے پہلے واٹس ایپ پر اپنی سیٹ اور استاد کے کیو آر کوڈ کی تصدیق کریں۔|आवेदन के बाद WhatsApp पर अपनी सीट पक्की करें। फिर उस्ताद के QR कोड से भुगतान करें।')}</p>
<a class="under" href="/policies/">${tr(routes.policies[1])} →</a></div>
<div class="bill">
${sessionCards('fees')}
<div class="fee-quote" aria-live="polite" aria-atomic="true">
<p id="planDescription"></p>
<div class="fee-breakdown" hidden>
<div><span>${tr('Course fee|کورس فیس|कोर्स फ़ीस')}</span><bdi id="planTuition" dir="ltr"></bdi></div>
<div><span>${tr('One-time admission fee|ایک بار کی داخلہ فیس|एक बार की दाख़िला फ़ीस')}</span><bdi id="planAdmission" dir="ltr"></bdi></div>
</div>
<div class="fee-quote-prices"><s id="planRegularPrice" hidden></s><mark id="planDiscount" hidden></mark></div>
<div class="total-band"><div class="fee-total-label">${tr('Total fee|کل فیس|कुल फ़ीस')}</div>
<strong id="planCurrentPrice" class="fee-pending" aria-busy="true"></strong>
</div>
<p id="planSavings" class="fee-savings" hidden></p>

</div>
<a class="btn" id="selectFeePlan" data-apply href="/admission/?batch=Morning">${tr('Apply for selected batch|منتخب کلاس میں داخلہ لیں|चुने हुए बैच में आवेदन करें')}</a>
<small><a href="${contact}" class="fee-contact">${label} · <bdi dir="ltr">+91 6307133237</bdi></a></small></div></div></section>`,
   faq:(brief=false)=>`<section class="wrap faq" id="faq"><div class="center"><h2>${t('Common questions','عام سوالات')}</h2></div>${faq.map(([a,b,c,d],i)=>`<details><summary>${t(a,b)}</summary><p>${t(c,d)} ${i===2?'<a class="under" href="'+zoom+'">'+t('Request passcode','پاس کوڈ منگوائیں')+'</a>':''}</p></details>`).join('')}${brief?'':family()}</section>`,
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
 <div class="actions"><select dir="ltr" id="lang" aria-label="English / हिन्दी / اردو">${[['en','English'],['hi','हिन्दी'],['ur','اردو']].map(([k,l])=>`<option value="${k}" ${lang===k?'selected':''}>${l}</option>`).join('')}</select><button id="theme" aria-label="${themeLabel()}" aria-pressed="${dark}">${themeGlyph()}</button>${headerAction}<button id="menu" aria-controls="mainNav" aria-expanded="false" aria-label="${tr('Menu|مینو|मेन्यू')}">${icon('M3 5h18M3 12h18M3 19h18')}</button></div></div></header>
 <main id="top" data-page="${key}" tabindex="-1">${body}</main>
 <dialog aria-labelledby="heading"></dialog><footer><div class="wrap footer-main">
 <div class="footer-brand">${brand}<a class="row" href="${contact}">${wa} <bdi dir="ltr">+91 6307133237</bdi></a>
 <button id="privacy" class="under quick-privacy">${tr("Privacy summary|رازداری کا خلاصہ|गोपनीयता सार")}</button></div>
 ${footerGroups}</div></footer><a class="btn float" href="${contact}" aria-label="${label}">${wa}</a>`
}
delete root.dataset.prerendered
document.querySelectorAll('details').forEach((d,i)=>{if(i<opened.length)d.open=opened[i]});document.querySelector('#lang').onchange=e=>{lang=e.target.value;if(requestedLang){const u=new URL(location.href);u.searchParams.set('lang',lang);history.replaceState(null,'',u)}render();document.querySelector('#lang').focus({preventScroll:true})}
if(document.querySelector('#apply'))bindApplication()
bindPageLinks()
const menu=document.querySelector('#menu'),nav=document.querySelector('nav')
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
async function show(i){
 const request=++pendingDialog
 let details
 if(i!==-3){
   try{details=i===-1?{policy:policyText||(await import('/privacy-copy.js')).default}:await import('/stories.js?v=1')}
   catch{
     if(request!==pendingDialog||!dialog.isConnected)return
     const retry=document.createElement('button')
     retry.id='heading'
     retry.textContent=t('Retry','دوبارہ کوشش کریں','फिर कोशिश करें')
     retry.onclick=()=>{dialog.close();show(i)}
     dialog.replaceChildren(retry)
     dialog.showModal()
     return
   }
   if(request!==pendingDialog||!dialog.isConnected)return
 }
 const {lessons,profile,study}=details||{}

 if(i>=0)dialog.dataset.lessonIndex=String(i)
 else delete dialog.dataset.lessonIndex
 const bio=i===-2
 dialog.className=bio?'journey':''
 const item=topics[i],data=item?t(...lessons[i]):i===-1?t(...details.policy):''
 const name=t('Mufti Muhammad Ammar Misbahi','مفتی محمد عمار مصباحی','मुफ़्ती मुहम्मद अम्मार मिस्बाही')
 let title=privacy,body='',cover=''
 if(i===-3){
   dialog.innerHTML=`<form method="dialog"><button aria-label="${t('Close','بند کریں','बंद करें')}">×</button></form><img class="fullDome" src="/madinah.jpg" alt="${madina}"><section><h2 id="heading">${madina}</h2></section>`
   dialog.scrollTop=0
   dialog.showModal()
   return
 }
 if(bio){
   title=name
   const lines=t(...profile).split('\n')
   const chapters=[
     ['campus',0,2],['faith',2,4],['scholarship',4,7],
     ['milestone',7,9],['teaching',9,13],['vision',13,16]
   ]
   cover=`<div class="journey-label">${t('About me','میرا تعارف','मेरे बारे में')}</div>`
   body=chapters.map(([photo,start,end],n)=>{
     const text=lines.slice(start,end).map((line,j)=>j===0||start+j===11?'<h3>'+line+'</h3>':'<p>'+line+'</p>').join('')
     return `<div class="chapter"><a class="chapter-image" href="/journey/${photo}.webp" target="_blank" rel="noopener" aria-label="${t('Open full image','مکمل تصویر دیکھیں','पूरी तस्वीर देखें')} — ${lines[start]}"><img src="/journey/${photo}.webp" alt="${lines[start]}" loading="${n?'lazy':'eager'}"></a><div>${text}</div></div>`
   }).join('')
 }else if(item){
   title=t(item[0],item[1])
   cover=i===6?bleedingGraphic():`<img src="/${i}.webp" alt="">`
   const labels=[t('A question from daily life','روزمرہ زندگی کا ایک سوال','रोज़मर्रा का एक सवाल'),t('In class','کلاس میں','क्लास में'),t('Try it yourself','خود مشق کریں','ख़ुद आज़माएँ')]
   body=`<p class="question">${t(item[2],item[3])}</p><h3>${t('What we’ll cover','سبق کے اہم نکات','हम क्या पढ़ेंगे')}</h3><ul>${data.split('|').map(x=>'<li>'+x+'</li>').join('')}</ul>`
   body+=t(...study[i]).split('\n').map((x,j)=>'<h3>'+labels[j]+'</h3><p>'+x+'</p>').join('')
 }else body=(tr(notice)+'|'+data).split('|').map(x=>'<p>'+x+'</p>').join('')
 if(i===5||i===6)body+='<p><a class="under" href="/contact/">'+tr('How to ask a question privately|نجی سوال کیسے پوچھیں|निजी सवाल कैसे पूछें')+'</a></p>'
 dialog.innerHTML=`<form method="dialog"><button aria-label="${t('Close','بند کریں','बंद करें')}">×</button></form>${cover}<section><h2 id="heading">${title}</h2>${body}<a class="btn" href="${item||bio?contact:'https://wa.me/916307133237'}">${wa}${label}</a></section>`
 document.dispatchEvent(new Event('course-dialog-ready'))
 if(item)addShare(dialog.querySelector('section'),'/syllabus/#lesson-'+(i+1))
 dialog.scrollTop=0
 dialog.showModal()
}
document.querySelectorAll('[data-topic]').forEach(b=>b.onclick=()=>show(+b.dataset.topic))
if(document.querySelector('#dome'))document.querySelector('#dome').onclick=()=>show(-3)
if(document.querySelector('#about'))document.querySelector('#about').onclick=()=>show(-2)
if(location.hash==='#about-me')show(-2)
const deepLesson=/^#lesson-([1-7])$/.exec(location.hash)
if(deepLesson)show(Number(deepLesson[1])-1)
dialog.onclose=()=>{if(location.hash==='#about-me'||/^#lesson-/.test(location.hash))history.replaceState(null,'',location.pathname+location.search)}
document.querySelector('#privacy').onclick=()=>show(-1)
dialog.onclick=e=>{if(e.target===dialog)dialog.close()}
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
const oldLinks={'#admission':'/admission/','#fees':'/fees/','#topics':'/syllabus/','#faq':'/faq/','#roadmap':'/syllabus/#roadmap','#zoom':'/schedule/','#haiz-nifas-istihaza':'/syllabus/#haiz-nifas-istihaza'}
function followOldLink(){
 if(location.pathname==='/'&&!location.search.includes('editorPreview')&&Object.hasOwn(oldLinks,location.hash)){
  const url=new URL(oldLinks[location.hash],location.origin)
  if(lang!=='en'||requestedLang)url.searchParams.set('lang',lang)
  location.replace(url.href)
 }
}
followOldLink()
window.addEventListener('hashchange',followOldLink)
window.addEventListener('hashchange',openQuestion)
window.addEventListener('hashchange',changeLessonView)
document.addEventListener('cancel-course-dialog',()=>{pendingDialog++})
window.addEventListener('hashchange',()=>{
 if(location.hash==='#about-me')document.querySelector('#about')?.click()
 const match=/^#lesson-([1-7])$/.exec(location.hash)
 if(match)document.querySelector('[data-topic="'+(Number(match[1])-1)+'"]')?.click()
})
