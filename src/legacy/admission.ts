const tr=s=>t(...s.split('|'))
const reg='Admission form|داخلہ فارم|दाख़िला फ़ॉर्म'
const draft={}
const sessionOptions=[
 {plan:'Morning',label:'Morning|صبح|सुबह',hint:'10:30 AM',icon:'M3 18h18M6 21h12M6 15a6 6 0 0 1 12 0M12 3v3M2 12h2M20 12h2M4 5l2 2M20 5l-2 2'},
 {plan:'Night',label:'Night|رات|रात',hint:'10:00 PM',icon:'M20.8 13A9 9 0 0 1 11 3.2 9 9 0 1 0 20.8 13ZM17 3v5M14.5 5.5h5'},
 {plan:'Either',label:'Either|کوئی ایک|कोई एक',hint:'One slot|ایک وقت|एक समय',icon:'M3 6h17l-4-4M21 18H4l4 4M20 6l-4 4M4 18l4-4'}
]
function sessionCards(kind){
 const title=kind==='fees'?tr('Choose one class time|اپنی کلاس منتخب کریں|अपना बैच चुनें'):kind==='schedule'?tr('Choose a time to apply (IST)|درخواست کے لیے وقت منتخب کریں (بھارتی وقت)|आवेदन के लिए समय चुनें (IST)'):tr('Choose one session (IST)|ایک کلاس منتخب کریں (بھارتی وقت)|एक समय चुनें (IST)')
 return `<div class="session-options"><div class="session-title">${title}</div>${kind==='fees'?`<p class="slot-help">${tr('All times are in IST.|روزانہ ایک گھنٹہ زوم پر · بھارتی وقت|रोज़ एक घंटा Zoom पर · भारतीय समय')}</p>`:''}
 <div class="fee-selector" role="group" aria-label="${title}">${sessionOptions.map(({plan,label,hint,icon})=>{
  const face=`<svg width="23" height="23" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="${icon}"/></svg><span class="slot-name">${tr(label)}</span><span class="slot-time" data-time="${plan}" ${plan==='Either'?'':'dir="ltr"'}>${tr(hint)}</span>`
  return kind==='schedule'?`<a data-apply href="/admission/?batch=${plan}">${face}</a>`:`<button type="button" data-fee-plan="${plan}" aria-pressed="${kind==='fees'&&plan==='Morning'}">${face}</button>`
 }).join('')}</div></div>`
}
const fields=[
['student','Student’s full name|طالب علم کا پورا نام|विद्यार्थी का पूरा नाम'],
['age','Age group|عمر|उम्र',['Under 18|۱۸ سال سے کم|18 से कम','18 or older|۱۸ سال یا زیادہ|18 या ज़्यादा']],
['guardian','Parent or guardian’s name|والدین یا سرپرست کا نام|माता-पिता या अभिभावक का नाम'],
['mobile','WhatsApp number · Your tracking ID|واٹس ایپ نمبر · آپ کی ٹریکنگ آئی ڈی|WhatsApp नंबर · आपकी ट्रैकिंग ID'],
['city','City|شہر|शहर'],
['education','Class or year of study|جماعت یا تعلیمی سال|क्लास या कॉलेज का साल'],
['language','Preferred language|پسندیدہ زبان|पसंदीदा भाषा',['Urdu|اردو|उर्दू','Hindi|ہندی|हिन्दी','English|انگریزی|अंग्रेज़ी']],
['batch','Preferred batch (IST)|پسندیدہ وقت (بھارت)|पसंदीदा समय (भारत)',sessionOptions.map(o=>o.label)]
]
const guardianText='I am the parent or guardian and approve this application. The WhatsApp number is mine.|میں والد یا سرپرست ہوں اور اس درخواست کی اجازت دیتا ہوں۔ درج نمبر میرا ہے۔|मैं अभिभावक हूँ और इस आवेदन की अनुमति देता/देती हूँ। दिया गया नंबर मेरा है।'
const consent='I consent to Al Misbah storing my admission details and profile photo privately.|میں المصباح کو داخلے کی معلومات اور تصویر نجی طور پر محفوظ کرنے کی اجازت دیتا ہوں۔|मैं अल मिस्बाह को दाख़िले की जानकारी और फोटो निजी रूप से सुरक्षित रखने की अनुमति देता/देती हूँ।'
const notice='You can apply without signing in. For students under 18, a guardian must apply with their own WhatsApp number.|لاگ ان کے بغیر بھی داخلہ لے سکتے ہیں۔ ۱۸ سال سے کم عمر طلبہ کے لیے سرپرست اپنے واٹس ایپ نمبر سے درخواست دیں۔|आप बिना लॉगिन के आवेदन कर सकते हैं। 18 साल से कम उम्र के लिए अभिभावक अपने WhatsApp नंबर से आवेदन करें।'
function admissionPanel(){
return `<section class="wrap admission" id="admission"><div class="center"><div class="tag">Al Misbah</div><h2>${tr(reg)}</h2><p>${t('30-Day Islamic Foundation Course','۳۰ روزہ اسلامی فاؤنڈیشن کورس')}</p></div>
<div class="ad-grid"><div class="paper"><form id="apply" autocomplete="off"><p>${tr(notice)}</p>
<div class="chosen-session" hidden><span id="chosenSession"></span><button class="under" id="changeSession" type="button" aria-controls="applicationSlots">${tr('Change|بدلیں|बदलें')}</button></div>
<div id="applicationSlots">${sessionCards('form')}</div>
<p class="selected-fee" id="selectedPlanPrice" role="status"></p>
<div class="inputs">${fields.map(([id,label,opts])=>`<label ${id==='guardian'?'hidden':''}>${tr(label)}${opts?`<select id="${id}" required><option value="">${tr('Select|انتخاب کریں|चुनें')}</option>${opts.map((o,i)=>`<option value="${i}">${tr(o)}</option>`).join('')}</select>`:`<input id="${id}" dir="auto" maxlength="60" ${id==='mobile'?'type="tel" placeholder="98765 43210" autocomplete="tel-national"':'pattern=".*\\S.*"'} ${id==='guardian'?'disabled':''} required>`}</label>`).join('')}</div>
<label class="agree" hidden><input id="permission" type="checkbox" required disabled>${tr(guardianText)}</label>
<small class="tracking-notice">${tr('Anyone with this number can see the application IDs, listed fees and payment status without OTP. IDs may include the first four letters of a name.|اس نمبر سے بغیر او ٹی پی درخواستوں کی آئی ڈی، مقررہ فیس اور ادائیگی کی صورتحال دیکھی جا سکتی ہے۔ آئی ڈی میں نام کے پہلے چار حروف ہو سکتے ہیں۔|इस नंबर से कोई भी बिना OTP आवेदन की ID, तय फ़ीस और भुगतान की स्थिति देख सकता है। ID में नाम के पहले चार अक्षर हो सकते हैं।')}</small>
<label class="agree"><input id="agree" type="checkbox" required>${tr(consent)}</label>
<button type="submit" id="submitAdmission" class="btn" disabled>${tr('Submit application|درخواست جمع کریں|आवेदन जमा करें')}</button><p id="applicationStatus" role="status" aria-live="polite">${tr('Checking admission service…|داخلہ سروس چیک ہو رہی ہے…|आवेदन सेवा की जाँच हो रही है…')}</p></form>
<div hidden id="review" class="success-panel" tabindex="-1"><div class="confetti-layer" aria-hidden="true"></div><div class="success-mark" aria-hidden="true">✓</div><h3>${tr('Congratulations! 🎉|مبارک ہو! 🎉|मुबारक हो! 🎉')}</h3><p class="success-subtitle">${tr('Your application has been received successfully.|آپ کی درخواست کامیابی سے موصول ہو گئی ہے۔|आपका आवेदन सफलतापूर्वक प्राप्त हो गया है।')}</p><div id="savingCard" class="saving-card" hidden><span>${tr('You saved|آپ کی بچت|आपने बचाए')}</span><strong id="savedAmount"></strong><span>${tr('With this special offer|خصوصی رعایت کے ساتھ|इस खास ऑफर में')}</span></div><div class="payment-summary"><div><span>${tr('Total fee|کل فیس|कुल फीस')}</span><strong id="successFee"></strong></div><span class="payment-pending">${tr('Payment pending|ادائیگی باقی ہے|पेमेंट बाकी है')}</span></div><div id="draftText" role="status"></div><p class="payment-note">${tr('One more step! Message Al Misbah on WhatsApp to receive verified payment details and confirm your admission. Do not pay an unverified account.|صرف ایک قدم باقی! تصدیق شدہ ادائیگی کی تفصیل اور داخلے کی تصدیق کے لیے المصباح کو واٹس ایپ کریں۔ غیر مصدقہ اکاؤنٹ پر ادائیگی نہ کریں۔|बस एक कदम और! सही पेमेंट डिटेल और दाख़िले की पुष्टि के लिए अल मिस्बाह को WhatsApp करें। बिना पुष्टि के किसी खाते में भुगतान न करें।')}</p><a class="btn success-pay" id="paymentWhatsApp" target="_blank" rel="noopener noreferrer">${tr('Continue to payment on WhatsApp|واٹس ایپ پر ادائیگی کی تفصیل|WhatsApp पर पेमेंट करें')}</a><div class="success-actions"><button class="under" id="copyId" type="button">${tr('Copy application ID|درخواست آئی ڈی کاپی کریں|आवेदन ID कॉपी करें')}</button><a class="under" href="/track/">${tr('Track application|درخواست دیکھیں|आवेदन ट्रैक करें')}</a><button class="under" id="clearForm">${tr('New application|نئی درخواست|नया आवेदन')}</button></div></div></div>
</div></section>`
}
function bindApplication(){
 const el=id=>document.getElementById(id),form=el('apply'),review=el('review')
 function update(){
 const minor=el('age').value==='0'
 for(const id of ['guardian','permission']){
 const node=el(id);node.disabled=!minor;node.parentElement.hidden=!minor
 if(!minor){node.value='';node.checked=false;delete draft[id]}
 }

 }
 for(const node of form.elements){if(!node.id)continue
 if(node.type==='checkbox')node.checked=!!draft[node.id];else node.value=draft[node.id]??''
 node.oninput=()=>{draft[node.id]=node.type==='checkbox'?node.checked:node.value;update()}
 }
 update()
 form.onsubmit=e=>{e.preventDefault();update()}
 el('clearForm').onclick=()=>location.reload()

}
function learning(action){
return `<section class="wrap learn"><div class="section-title"><h2>${tr('Why Al Misbah?|المصباح کیوں؟|अल मिस्बाह क्यों?')}</h2>${action}</div>
<div class="reasons">${[
['Study with a Mufti|مفتی سے پڑھیے|मुफ़्ती से सीखें','15 years of study at Al Jamiatul Ashrafia|جامعہ اشرفیہ میں ۱۵ سال کی تعلیم|जामिया अशरफ़िया में 15 साल की तालीम'],
['Practise daily worship|عبادت کی عملی مشق|इबादत की मश्क़','Follow demonstrations of wudu and salah.|وضو اور نماز عملی طور پر سمجھیں۔|वुज़ू और नमाज़ करके समझें।'],
['Ask questions daily|روزانہ سوالات|रोज़ सवाल पूछें','Bring questions from school, home or online life.|اسکول، گھر اور آن لائن زندگی کے مسائل پوچھیں۔|स्कूल, घर और ऑनलाइन ज़िंदगी के सवाल पूछें।']
].map(([x,y])=>`<div><h3>${tr(x)}</h3><p>${tr(y)}</p></div>`).join('')}</div>
</section>`
}
function dailyQuestions(){
 return tr('Every class includes time for your questions. You can ask about any Islamic topic, even if it falls outside the day’s lesson. The teacher will answer your questions, checking sources first when needed.|ہر کلاس میں آپ کے سوالات کے لیے وقت رکھا گیا ہے۔ آپ کسی بھی اسلامی موضوع پر سوال پوچھ سکتے ہیں، چاہے اس کا تعلق آج کے سبق سے نہ ہو۔ استاد آپ کے سوالات کے جواب دیں گے۔ جہاں تحقیق کی ضرورت ہو گی، وہاں پہلے حوالوں کی جانچ کی جائے گی۔|हर क्लास में आपके सवालों के लिए वक़्त रखा गया है। आप किसी भी इस्लामी विषय पर सवाल पूछ सकते हैं, भले ही उसका ताल्लुक़ आज के सबक़ से न हो। उस्ताद आपके सवालों के जवाब देंगे। जहाँ तहक़ीक़ की ज़रूरत होगी, वहाँ पहले हवाले जाँचे जाएँगे।')
}
function roadmap(topics){
 const stages=[
 [0,'1–5','Understand the foundations of Islamic faith and essential beliefs.|اسلامی ایمان کی بنیادیں اور ضروری عقائد سمجھیں۔|इस्लामी ईमान की बुनियाद और ज़रूरी अक़ायद समझें।'],
 [1,'6–10','Learn practical purification, wudu and ghusl for daily worship.|روزمرہ عبادت کے لیے طہارت، وضو اور غسل کا عملی طریقہ سیکھیں۔|रोज़मर्रा की इबादत के लिए पाकी, वुज़ू और ग़ुस्ल का अमली तरीक़ा सीखें।'],
 [2,'11–15','Explore essential rulings and practical guidance for prayer and fasting.|نماز اور روزے کے ضروری احکام اور عملی رہنمائی حاصل کریں۔|नमाज़ और रोज़े के ज़रूरी अहकाम और अमली रहनुमाई हासिल करें।'],
 [6,'16–19','Understand the differences between haiz, nifas and istihaza and their rulings.|حیض، نفاس اور استحاضہ کا فرق اور ان کے شرعی احکام سمجھیں۔|हैज़, निफ़ास और इस्तिहाज़ा का फ़र्क़ और उनके शरई अहकाम समझें।'],
 [3,'20–23','Learn the meanings of daily duas and Islamic manners for everyday life.|روزمرہ دعاؤں کے معنی اور اسلامی آداب سیکھیں۔|रोज़मर्रा की दुआओं के मायने और इस्लामी आदाब सीखें।'],
 [4,'24–27','Apply Islamic manners to online conversations, privacy and social media.|آن لائن گفتگو، رازداری اور سوشل میڈیا میں اسلامی آداب اپنائیں۔|ऑनलाइन बातचीत, प्राइवेसी और सोशल मीडिया में इस्लामी आदाब अपनाएँ।'],
 [-1,'28–30','Review the key lessons, clarify doubts and discuss remaining questions.|اہم اسباق کی دہرائی کریں اور باقی سوالات کے جوابات حاصل کریں۔|अहम सबक़ दोहराएँ, उलझनें दूर करें और बाक़ी सवालों के जवाब पाएँ।']
 ];
 return `<section class="wrap plan" id="roadmap"><h2>${tr('30-day learning plan|۳۰ دن کا تعلیمی منصوبہ|30 दिन का प्लान')}</h2><p>${tr('Follow the course step by step, from essential beliefs to everyday Islamic practice. This schedule is suggested; the teacher will confirm the order in class.|ضروری عقائد سے روزمرہ اسلامی عمل تک مرحلہ وار سیکھیں۔ یہ مجوزہ ترتیب ہے، حتمی ترتیب استاد کلاس میں بتائیں گے۔|ज़रूरी अक़ायद से रोज़मर्रा के इस्लामी अमल तक धीरे-धीरे सीखें। यह प्रस्तावित क्रम है, उस्ताद क्लास में इसकी पुष्टि करेंगे।')}</p>
 <ol class="roadmap-list">${stages.map(([n,days,description])=>`<li class="roadmap-stage"><div class="roadmap-days"><span>${tr('Days|دن|दिन')}</span><bdi dir="ltr">${days}</bdi></div><div class="roadmap-detail"><h3>${n<0?tr('Revision and Q&A|دہرائی اور سوال و جواب|दोहराई और सवाल-जवाब'):t(topics[n][0],topics[n][1])}</h3><p>${tr(description)}</p></div>${n<0?'':`<button type="button" class="roadmap-open" data-topic="${n}" aria-expanded="false" aria-label="${tr('View lesson details|سبق کی تفصیل|सबक़ की जानकारी')} — ${t(topics[n][0],topics[n][1])}"><span aria-hidden="true">→</span></button>`}</li>`).join('')}</ol>
 <div class="daily-qa"><h3>${tr('Daily Q&A throughout the 30 days|تمام ۳۰ دن روزانہ سوال و جواب|पूरे 30 दिन रोज़ सवाल-जवाब')}</h3><p>${dailyQuestions()}</p></div></section>`
}
function family(){
return [
['How do I enrol?|داخلہ کیسے لوں؟|दाख़िला कैसे लें?', 'Apply online. Confirm the batch, fee and QR with the teacher privately on WhatsApp. The teacher records the payment and sends confirmation and Zoom details.|آن لائن درخواست دیں۔ استاد سے نجی واٹس ایپ پر وقت، فیس اور کیو آر کی تصدیق کریں۔ استاد ادائیگی درج کر کے تصدیق اور زوم کی تفصیل بھیجیں گے۔|ऑनलाइन आवेदन करें। WhatsApp पर उस्ताद से बैच, फ़ीस और QR की पुष्टि करें। उस्ताद भुगतान दर्ज करके दाख़िले की पुष्टि और Zoom की जानकारी भेजेंगे।'],
['What if I miss a class or need a refund?|کلاس چھوٹ جائے یا فیس واپسی درکار ہو تو؟|क्लास छूट जाए या रिफ़ंड चाहिए तो?', 'Before paying, ask the organiser on WhatsApp about cancellations, refunds, recordings and make-up lessons. These are not guaranteed by this page.|ادائیگی سے پہلے منسوخی، رقم کی واپسی، ریکارڈنگ اور متبادل کلاس کے بارے میں واٹس ایپ پر پوچھیں۔ یہاں ان کی ضمانت نہیں دی گئی۔|पेमेंट से पहले रद्द करने, रिफ़ंड, रिकॉर्डिंग और छूटी क्लास के बारे में व्हाट्सऐप पर पूछें। इनकी गारंटी नहीं है।'],
['How can we protect student privacy?|طلبہ کی رازداری کیسے برقرار رکھیں؟|बच्चों की गोपनीयता कैसे रखें?', 'Parents should handle admission for minors. Keep personal details out of the group. Ask privately how to raise a sensitive question. Do not record or share classmates’ images or messages without permission.|نابالغ طلبہ کا داخلہ سرپرست کریں۔ گروپ میں ذاتی باتیں نہ بتائیں۔ حساس سوال کا طریقہ نجی طور پر پوچھیں۔ اجازت کے بغیر ریکارڈنگ، تصاویر یا پیغامات شیئر نہ کریں۔|नाबालिगों का दाख़िला अभिभावक करें। ग्रुप में निजी बातें न बताएँ। संवेदनशील सवाल पूछने का तरीक़ा निजी तौर पर पूछें। बिना इजाज़त रिकॉर्डिंग, फ़ोटो या संदेश साझा न करें।']
].map(([q,a])=>`<details><summary>${tr(q)}</summary><p>${tr(a)}</p></details>`).join('')
}
