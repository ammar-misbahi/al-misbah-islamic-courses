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
 privacy:['/privacy/','Privacy|رازداری|गोपनीयता'],
 policies:['/policies/','Course policies|کورس کے اصول|कोर्स के नियम']
}
function pageLayout({contact,zoom,topics,parts:p}){
 const path=location.pathname.replace(/\/?$/,'/')
 const key=Object.keys(routes).find(k=>routes[k][0]===path)||'missing'
 const edit=key==='home'&&location.search.includes('editorPreview')&&!location.search.includes('pageText')
 const link=(k,cls='',label='')=>`<a href="${routes[k][0]}" class="${cls}" ${key===k?'aria-current="page"':''} ${k==='admission'?'data-apply':''}>${label||tr(routes[k][1])}</a>`
 const links=keys=>keys.map(k=>link(k)).join('')
 const applyLink=link('admission','btn apply-link')
 const bar=(keys)=>`<div class="wrap pathbar">${keys.map(k=>link(k,'',tr(routes[k][1])+' <span aria-hidden="true">↗</span>')).join('')}</div>`
 const title=txt=>`<section class="wrap page-heading"><div><a href="/">Al Misbah</a> &nbsp; / &nbsp; ${routes[key]?tr(routes[key][1]):'404'}</div><h1>${tr(txt)}</h1><div class="share-tools" data-share></div></section>`
 const info=(heading,body)=>`<article class="info"><h2>${tr(heading)}</h2><p>${body.includes('|')?tr(body):body}</p></article>`
 const session=`<div class="wrap notes"><p data-course-language>${tr('Ask the teacher about the language used in class.|تدریس کی زبان استاد سے معلوم کریں۔|क्लास की भाषा उस्ताद से पूछें।')}</p><p data-session-details>${tr('Confirm the final times in IST and what both sessions cover before paying.|ادائیگی سے پہلے بھارتی وقت اور دونوں کلاسوں کی تفصیل معلوم کریں۔|भुगतान से पहले भारतीय समय और दोनों सेशन की जानकारी पक्की करें।')}</p></div>`
 const support=`<p data-support-hours>${tr('Send a private WhatsApp message. The teacher will reply when available.|واٹس ایپ پر نجی پیغام بھیجیں۔ استاد فرصت میں جواب دیں گے۔|WhatsApp पर निजी संदेश भेजें। उस्ताद फ़ुरसत में जवाब देंगे।')}</p>`
 const terms=`<p data-course-policies>${tr('Ask about refunds, cancellations, schedule changes, missed classes and recordings before paying. None are guaranteed.|ادائیگی سے پہلے رقم کی واپسی، منسوخی، اوقات، چھوٹی کلاس اور ریکارڈنگ کے بارے میں پوچھیں۔ ان کی ضمانت نہیں ہے۔|फ़ीस देने से पहले रिफ़ंड, रद्द करने, समय बदलने, छूटी क्लास और रिकॉर्डिंग की शर्तें पूछें। इनकी गारंटी नहीं है।')}</p>`
 const learner=()=>learning(topics)
 const roadmapView=()=>roadmap(topics)
 const teacher=()=>`<div class="wrap tutor">${p.mentor()}</div>`
 const ask=topic=>'https://wa.me/916307133237?text='+encodeURIComponent(tr('Assalamu alaikum. |السلام علیکم۔ |अस्सलामु अलैकुम। ')+tr(topic))
 const help=()=>`<div class="wrap notes">${support}<a class="btn" href="${contact}">WhatsApp ↗</a></div>`
 const choose=()=>`<div class="wrap session-picker"><h2>${tr('Choose a preferred session|اپنا پسندیدہ وقت منتخب کریں|अपना पसंदीदा समय चुनें')}</h2><div class="pathbar">${['Afternoon','Night','Both'].map((batch,i)=>`<a data-apply href="/admission/?batch=${batch}">${tr(['Afternoon|دوپہر|दोपहर','Night|رات|रात','Both sessions|دونوں کلاسیں|दोनों सेशन'][i])} ↗</a>`).join('')}</div></div>`
 const pages={
  home:()=>p.hero()+bar(['course','schedule','syllabus','join'])+teacher()+learner()+
   (edit?p.schedule()+session+p.topics()+roadmapView()+p.fees()+admissionPanel()+p.faq()+'<div class="wrap notes">'+terms+support+'</div>':'')+p.social(),
  course:()=>title('Islamic Foundation Course|اسلامی فاؤنڈیشن کورس|इस्लामी फ़ाउंडेशन कोर्स')+
   `<div class="wrap course-pair"><img src="/al-misbah-quran.jpg" alt=""><div><b>${tr('30 days · Live on Zoom|۳۰ دن · زوم پر براہ راست|30 दिन · Zoom पर लाइव')}</b><p>${tr('A practical introduction to faith, purification, prayer and fasting for school and college students. Bring your own questions every day.|اسکول اور کالج کے طلبہ کے لیے عقیدہ، طہارت، نماز اور روزے کی عملی تعلیم۔ روزانہ سوال پوچھیں۔|स्कूल और कॉलेज के छात्रों के लिए ईमान, पाकी, नमाज़ और रोज़े की बुनियादी तालीम। हर दिन अपने सवाल पूछें।')}</p>${applyLink}</div></div>`+
   bar(['syllabus','fees','schedule'])+p.schedule()+session+learner()+teacher()+p.topics()+p.faq(),
  teacher:()=>title('Meet your teacher|اپنے استاد سے ملیں|अपने उस्ताद से मिलें')+teacher()+
    '<div class="wrap prose">'+info('Education at Al Jamiatul Ashrafia|جامعہ اشرفیہ میں تعلیم|जामिया अशरफ़िया में तालीम','Mufti Muhammad Ammar Misbahi studied in Mubarakpur, completing Hifz of the Qur’an and specialising in Islamic jurisprudence and Ifta.|مفتی محمد عمار مصباحی نے مبارک پور میں حفظ قرآن اور فقہ و افتاء کی تعلیم حاصل کی۔|मुफ़्ती मुहम्मद अम्मार मिस्बाही ने मुबारकपुर में हिफ़्ज़ किया और फ़िक़्ह व इफ़्ता की पढ़ाई की।')+
    info('Teaching experience|تدریس کا تجربہ|पढ़ाने का अनुभव','After nine years of Dars-e-Nizami study, he specialised in Ifta. He has also taught Dars-e-Nizami students. Al Misbah offers this course independently. Ashrafia is his place of study.|درس نظامی کی نو سالہ تعلیم کے بعد افتاء میں تخصص کیا۔ آپ نے درس نظامی کے طلبہ کو پڑھایا بھی ہے۔ یہ کورس المصباح کا ہے۔ اشرفیہ آپ کی درس گاہ ہے۔|नौ साल दर्स-ए-निज़ामी पढ़ने के बाद उन्होंने इफ़्ता में तख़स्सुस किया। उन्होंने दर्स-ए-निज़ामी के छात्रों को भी पढ़ाया है। यह कोर्स अल मिस्बाह का है। अशरफ़िया उनकी पढ़ाई की जगह है।')+
    info('Daily questions|روزانہ کے سوالات|रोज़ के सवाल',dailyQuestions())+'</div>'+learner()+bar(['course','syllabus','contact']),
  syllabus:()=>title('Your learning plan|آپ کا تعلیمی منصوبہ|आपकी पढ़ाई का प्लान')+p.topics()+roadmapView()+bar(['course','fees','admission']),
  schedule:()=>title('Class timings|کلاس کے اوقات|क्लास का समय')+p.schedule()+session+choose()+bar(['fees','contact']),
  fees:()=>title('Choose your session|اپنی کلاس منتخب کریں|अपना सेशन चुनें')+p.fees()+session+'<div class="wrap notes">'+terms+'</div>'+bar(['schedule','policies','contact']),
  admission:()=>title('Apply for admission|درخواست داخلہ|दाख़िले के लिए आवेदन')+admissionPanel()+bar(['fees','privacy','policies','contact']),
  faq:()=>title('Student and parent FAQs|طلبہ اور والدین کے سوالات|छात्रों और अभिभावकों के सवाल')+p.faq()+bar(['contact','policies','schedule']),
  join:()=>title('Join your Zoom class|زوم کلاس میں شامل ہوں|अपनी Zoom क्लास जॉइन करें')+p.schedule()+session+'<div class="wrap prose">'+
   info('Before class|کلاس سے پہلے|क्लास से पहले','After confirmation, use your registered WhatsApp number to request the private invite. For a child, use the guardian’s number.|داخلے کی تصدیق کے بعد رجسٹرڈ واٹس ایپ نمبر سے لنک مانگیں۔ بچوں کے لیے سرپرست کا نمبر استعمال کریں۔|दाख़िले की पुष्टि के बाद अपने रजिस्टर्ड WhatsApp नंबर से निजी लिंक माँगें। बच्चों के लिए अभिभावक का नंबर इस्तेमाल करें।')+
   info('At class time|کلاس کے وقت|क्लास के समय','Open the invite in Zoom. Enter the passcode if prompted. Keep the link private and mute your microphone until you speak.|لنک زوم میں کھولیں، ضرورت ہو تو پاس کوڈ ڈالیں۔ لنک نجی رکھیں اور بات کرنے تک مائیک بند رکھیں۔|Zoom में लिंक खोलें। ज़रूरत हो तो पासकोड डालें। लिंक निजी रखें और बोलने तक माइक बंद रखें।')+`<a class="under direct-help" href="${zoom}">${tr('Didn’t get your link? Message the teacher|لنک نہیں ملا؟ استاد کو پیغام بھیجیں|लिंक नहीं मिला? उस्ताद को संदेश भेजें')}</a></div>`+bar(['contact','faq']),
  contact:()=>title('Message the teacher|استاد سے رابطہ|उस्ताद से संपर्क')+`<div class="wrap notes">${support}<bdi dir="ltr">+91 6307133237</bdi></div><div class="wrap contact-list">${[
   ['Course enquiry|کورس کی معلومات|कोर्स की जानकारी',contact],
   ['Help with an application|درخواست میں مدد|आवेदन में मदद',ask('I need help with my application. What details do you need?|میری درخواست میں مدد کے لیے کیا معلومات چاہئیں؟|आवेदन में मदद के लिए क्या जानकारी चाहिए?')],
   ['Question about a payment|ادائیگی کا سوال|फ़ीस का सवाल',ask('Please check my fee status before I make another payment.|مزید ادائیگی سے پہلے میری فیس کی تصدیق کر دیں۔|दोबारा भुगतान करने से पहले मेरी फ़ीस की स्थिति बता दें।')],
   ['I need my class link|کلاس کا لنک چاہیے|क्लास का लिंक चाहिए',zoom],
   ['Private question|نجی سوال|निजी सवाल',ask('How can I ask a private question?|میں نجی سوال کیسے پوچھوں؟|मैं निजी सवाल कैसे पूछूँ?')]
   ].map(([text,href])=>`<a href="${href}">${tr(text)} <span>WhatsApp ↗</span></a>`).join('')}</div>`+p.social(),
  privacy:()=>title('Privacy policy|رازداری کی پالیسی|गोपनीयता नीति')+'<div class="wrap prose">'+(tr(notice)+'|'+t(...policyText)).split('|').map(x=>'<p>'+x+'</p>').join('')+'</div>'+help(),
  policies:()=>title('Course policies|کورس کے اصول|कोर्स के नियम')+'<div class="wrap prose">'+terms+
    info('Payment and admission|فیس اور داخلہ|फ़ीस और दाख़िला','Confirm your place and amount with the teacher on WhatsApp. Pay only to the teacher’s verified QR. Submitting a form does not reserve a seat.|استاد سے واٹس ایپ پر سیٹ اور رقم کی تصدیق کریں۔ فیس صرف استاد کے تصدیق شدہ کیو آر پر دیں۔ صرف فارم سے سیٹ پکی نہیں ہوتی۔|WhatsApp पर उस्ताद से सीट और फ़ीस पक्की करें। सिर्फ़ उनके सत्यापित QR पर भुगतान करें। फ़ॉर्म से सीट पक्की नहीं होती।')+
    info('Class conduct|کلاس کے آداب|क्लास के नियम','Keep class links private. Do not record classmates or share personal questions in the group.|لنک نجی رکھیں۔ دوسروں کو ریکارڈ نہ کریں اور گروپ میں ذاتی سوالات نہ بھیجیں۔|लिंक निजी रखें। दूसरों की रिकॉर्डिंग न करें और समूह में निजी सवाल साझा न करें।')+'</div>'+bar(['privacy','faq','contact']),
  missing:()=>title('Page not found|صفحہ نہیں ملا|पेज नहीं मिला')+bar(['home','course','contact'])
 }
 return {links,applyLink,body:pages[key]()}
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
  question.open=true
  question.scrollIntoView({block:'start',behavior:'instant'})
 }
}
function bindPageLinks(){
 const share=document.querySelector('[data-share]')
 if(share)addShare(share,location.pathname)
 document.querySelectorAll('#faq details').forEach((node,i)=>{
  node.id='question-'+(i+1)
  if(location.hash==='#'+node.id)node.open=true
  addShare(node,'/faq/#'+node.id)
 })
 openQuestion()
}
