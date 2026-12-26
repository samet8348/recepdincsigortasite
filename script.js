// Site-wide theme selector. Light is the first-visit default; visitor preference persists across pages.
(function initThemeSelector(){
  const root = document.documentElement;
  const button = document.getElementById('themeToggle');
  const getSavedTheme = () => { try { return localStorage.getItem('recepDincTheme'); } catch (error) { return null; } };
  const initialTheme = getSavedTheme() === 'dark' ? 'dark' : 'light';
  root.setAttribute('data-theme', initialTheme);
  function applyTheme(theme, save = true) {
    root.setAttribute('data-theme', theme);
    if (save) { try { localStorage.setItem('recepDincTheme', theme); } catch (error) { /* Continue when storage is unavailable. */ } }
    const isDark = theme === 'dark';
    document.querySelectorAll('.brand:not(.brand-footer) .brand-logo').forEach(img => {
      const target = isDark ? img.getAttribute('data-logo-dark') : img.getAttribute('data-logo-light');
      if (target && img.getAttribute('src') !== target) img.setAttribute('src', target);
    });
    if (button) {
      const icon = button.querySelector('.theme-toggle-icon');
      const label = button.querySelector('.theme-toggle-label');
      if (icon) icon.textContent = isDark ? '☼' : '☾';
      if (label) label.textContent = isDark ? 'Açık tema' : 'Koyu tema';
      button.setAttribute('aria-label', isDark ? 'Açık temaya geç' : 'Koyu temaya geç');
      button.setAttribute('aria-pressed', String(isDark));
      button.title = isDark ? 'Açık temaya geç' : 'Koyu temaya geç';
    }
  }
  applyTheme(initialTheme, false);
  if (button) button.addEventListener('click', () => applyTheme(root.getAttribute('data-theme') === 'dark' ? 'light' : 'dark'));
})();

/* İşletme WhatsApp numarası: 90 533 634 44 66 (ülke kodu dahil, boşluksuz). */
const WHATSAPP_NUMBER = "905336344466";

const menuToggle = document.getElementById('menuToggle');
const mainNav = document.getElementById('mainNav');
const quoteForm = document.getElementById('quoteForm');
const formFeedback = document.getElementById('formFeedback');
const toast = document.getElementById('toast');
let toastTimer;

const yearElement = document.getElementById('year');
if (yearElement) yearElement.textContent = new Date().getFullYear();

if (menuToggle && mainNav) {
  menuToggle.addEventListener('click', () => {
    const isOpen = mainNav.classList.toggle('open');
    menuToggle.setAttribute('aria-expanded', String(isOpen));
    menuToggle.setAttribute('aria-label', isOpen ? 'Menüyü kapat' : 'Menüyü aç');
  });
  mainNav.querySelectorAll('a').forEach(link => link.addEventListener('click', () => {
    mainNav.classList.remove('open');
    menuToggle.setAttribute('aria-expanded', 'false');
  }));
}

function showToast(message) {
  if (!toast) return;
  toast.textContent = message;
  toast.classList.add('show');
  window.clearTimeout(toastTimer);
  toastTimer = window.setTimeout(() => toast.classList.remove('show'), 5200);
}

function whatsappIsConfigured() {
  return /^90\d{10}$/.test(WHATSAPP_NUMBER) && !WHATSAPP_NUMBER.includes('X');
}

function openWhatsApp(message) {
  if (!whatsappIsConfigured()) {
    showToast('WhatsApp bağlantısı yapılandırılamadı. Lütfen bizi 0533 634 44 66 numarasından arayın.');
    return false;
  }
  const url = `https://wa.me/${WHATSAPP_NUMBER}?text=${encodeURIComponent(message)}`;
  // This function is called directly from a user click/submit. Open in a new tab where possible.
  let popup = null;
  try { popup = window.open(url, '_blank'); } catch (error) { popup = null; }
  if (popup) {
    try { popup.opener = null; } catch (error) { /* Some browsers protect this property. */ }
    return true;
  }
  // If the browser blocks popups, keep the request usable by navigating this tab instead.
  window.location.assign(url);
  return true;
}

function setFeedback(message, kind = '') {
  if (!formFeedback) return;
  formFeedback.textContent = message;
  formFeedback.className = `form-feedback ${kind}`.trim();
}

if (quoteForm) {
  // Dedicated product pages pass the selected insurance branch through ?branch=.
  const requestedBranch = new URLSearchParams(window.location.search).get('branch');
  if (requestedBranch) {
    const target = Array.from(quoteForm.elements.branch.options).find(item => item.text === requestedBranch || item.value === requestedBranch);
    if (target) quoteForm.elements.branch.value = target.value;
  }

  document.querySelectorAll('[data-branch]').forEach(link => {
    link.addEventListener('click', () => {
      const branch = link.getAttribute('data-branch');
      const branchSelect = quoteForm.elements.branch;
      const option = Array.from(branchSelect.options).find(item => item.text === branch || item.value === branch);
      if (option) branchSelect.value = option.value;
    });
  });

  // Yalnızca özel teklif hizmeti etkinleştirildikten sonra adresi tanımlayın.
  const intake = 'https://rd-pusula-teklif.recepdincsigorta.workers.dev';
  const send = document.getElementById('directQuote');
  if(intake && send){
    send.hidden=false;
    send.textContent='Teklif Al';
  }
  quoteForm.addEventListener('submit', async event => {
    event.preventDefault();
    setFeedback('');

    const fullName = quoteForm.elements.fullName.value.trim();
    const phone = quoteForm.elements.phone.value.trim();
    const branch = quoteForm.elements.branch.value;
    const contact = quoteForm.elements.contact.value;
    if(!contact){setFeedback('Telefon veya WhatsApp seçeneklerinden birini seçin.', 'error');quoteForm.elements.contact[0].focus();return}
    const note = ('Dönüş tercihi: '+contact+'\n'+quoteForm.elements.note.value.trim()).trim();
    const consent = quoteForm.elements.consent.checked;

    if (!fullName || !phone || !branch || !consent) {
      setFeedback('Lütfen yıldızlı alanları doldurun ve iletişim onayını işaretleyin.', 'error');
      return;
    }
    const digits = phone.replace(/\D/g, '');
    if (digits.length < 10 || digits.length > 15) {
      setFeedback('Lütfen geçerli bir telefon numarası girin.', 'error');
      quoteForm.elements.phone.focus();
      return;
    }

    if(intake && send){
      send.disabled=true;
      try{
        const r=await fetch(intake+'/quote',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({fullName,phone,branch,note,consent}),signal:AbortSignal.timeout(12000)});
        if(!r.ok || !(await r.json()).ok)throw Error();
        quoteForm.reset();
        setFeedback(contact==='WhatsApp'?'Talebiniz alındı. Size WhatsApp’tan yazacağız.':'Talebiniz alındı. Sizi telefonla arayacağız.', 'success');
      }catch{setFeedback('Talebinizi doğrulayamadık. Lütfen WhatsApp üzerinden bize ulaşın.', 'error')}
      finally{send.disabled=false}
      return;
    }
    const message = [
      'Merhaba Recep Dinç Sigorta, teklif almak istiyorum.',
      '',
      `Ad Soyad: ${fullName}`,
      `Telefon: ${phone}`,
      `Sigorta Türü: ${branch}`,
      note ? `Not: ${note}` : ''
    ].filter(Boolean).join('\n');

    if (whatsappIsConfigured()) {
      setFeedback('WhatsApp açılıyor. Talebinizi iletmek için WhatsApp ekranında Gönder tuşuna basın.', 'success');
      openWhatsApp(message);
    } else {
      setFeedback('Form hazır. WhatsApp ile göndermeyi açmak için site yöneticisinin script.js dosyasına işletme numarasını eklemesi gerekiyor.', 'error');
    }
  });
}

// Kartlardan ürün bilgisine gidildiğinde ilgili açıklamayı aynı sayfada aç.
document.querySelectorAll('a[href^="#detail-"]').forEach(link => {
  link.addEventListener('click', () => {
    const detail = document.querySelector(link.getAttribute('href'));
    if (detail && detail.tagName.toLowerCase() === 'details') detail.open = true;
  });
});

function openDetailFromHash() {
  if (!location.hash.startsWith('#detail-')) return;
  const detail = document.querySelector(location.hash);
  if (detail && detail.tagName.toLowerCase() === 'details') detail.open = true;
}
window.addEventListener('hashchange', openDetailFromHash);
openDetailFromHash();


const quickWhatsAppRequest = document.getElementById('quickWhatsAppRequest');
if (quickWhatsAppRequest && quoteForm) {
  quickWhatsAppRequest.addEventListener('click', () => {
    const fullName = quoteForm.elements.fullName.value.trim();
    const phone = quoteForm.elements.phone.value.trim();
    const branch = quoteForm.elements.branch.value;
    const note = quoteForm.elements.note.value.trim();
    const consent = quoteForm.elements.consent.checked;
    const includesPersonalData = Boolean(fullName || phone || note);

    // Don't put personally entered details into WhatsApp unless the visitor has checked the consent box.
    if (includesPersonalData && !consent) {
      setFeedback('Yazdığınız kişisel bilgileri WhatsApp mesajına eklemek için iletişim onayını işaretleyin.', 'error');
      quoteForm.elements.consent.focus();
      return;
    }

    const hasDetails = Boolean(fullName || phone || branch || note);
    const message = hasDetails ? [
      'Merhaba Recep Dinç Sigorta, sigorta talebimi iletmek istiyorum.',
      '',
      fullName ? `Ad Soyad: ${fullName}` : '',
      phone ? `Telefon: ${phone}` : '',
      branch ? `Sigorta Türü: ${branch}` : '',
      note ? `Talep Detayım: ${note}` : ''
    ].filter(Boolean).join('\n') :
      'Merhaba Recep Dinç Sigorta, sigorta ihtiyacım hakkında bilgi almak ve teklif talebimi iletmek istiyorum. Bana yardımcı olabilir misiniz?';

    if (openWhatsApp(message)) {
      setFeedback('WhatsApp açılıyor. Talebinizin iletilmesi için WhatsApp ekranında Gönder tuşuna basın.', 'success');
    }
  });
}

const footerWhatsapp = document.getElementById('footerWhatsapp');
if (footerWhatsapp) {
  footerWhatsapp.addEventListener('click', () => {
    openWhatsApp('Merhaba Recep Dinç Sigorta, sigorta seçenekleri hakkında bilgi almak istiyorum.');
  });
}


// Touch layouts reveal each item once, without moving its parent at the same time.
(()=>{
 if(!window.IntersectionObserver || !Element.prototype.animate)return;
 const motion=matchMedia('(prefers-reduced-motion: reduce)');
 const touch=matchMedia('(max-width: 900px), (pointer: coarse)');
 const visible=new WeakSet(),running=new Map();
 const cards='.insurance-card,.rd-reader,.partner-card';
 const blocks='main > section:not(#anasayfa), #urun-detaylari';
 function stop(){for(const a of running.values())a.cancel();running.clear()}
 const observer=new IntersectionObserver(entries=>{
  for(const {target,isIntersecting,boundingClientRect:rect} of entries){
   if(!isIntersecting){visible.delete(target);continue}
   if(target.hidden||!rect.height)continue;
   if(touch.matches||motion.matches)observer.unobserve(target);
   if(motion.matches||target.matches(':focus-within')||rect.top<0||visible.has(target))continue;
   const card=target.matches(cards);
   if(touch.matches&&!card&&target.querySelector(cards))continue;
   if(!touch.matches&&target.matches('.partner-card'))continue;
   if(running.has(target))continue;
   const el=card?target:target.querySelector(':scope > .container')||target;
   const distance=touch.matches?22:card?64:105;
   running.get(el)?.cancel();
   const animation=el.animate([{translate:'0 '+distance+'px',opacity:touch.matches ? 0.28 : 0},{translate:'0 0',opacity:1}],
    {duration:touch.matches?410:card?760:950,delay:card&&!touch.matches?65*([...target.parentElement.children].indexOf(target)%3):0,
     easing:'cubic-bezier(.2,.75,.25,1)',fill:'backwards'});
   running.set(el,animation);
   animation.onfinish=()=>running.delete(el);
  }
 },{rootMargin:'0px 0px 0px 0px'});
 document.querySelectorAll(blocks+', '+cards).forEach(el=>{
  const rect=el.getBoundingClientRect();
  if(rect.height&&rect.top<innerHeight&&rect.bottom>0)visible.add(el);
  observer.observe(el);
 });
 motion.addEventListener('change',stop);
 touch.addEventListener('change',stop);
})();

// One mouse-wheel gesture advances the home page by one section.
(()=>{
 const home=document.querySelector('main > #anasayfa');
 if(!home)return;
 const header=document.querySelector('.site-header');
 const reduced=matchMedia('(prefers-reduced-motion: reduce)');
 let frame=0,last=-Infinity,direction=0;
 function stops(){
   const bar=header?.offsetHeight||0, room=innerHeight-bar;
   const max=Math.max(0,document.documentElement.scrollHeight-innerHeight);
   const list=[0];
   const y=el=>{let top=0;for(let n=el;n;n=n.offsetParent)top+=n.offsetTop;return top-bar;};
   const blocks=[...document.querySelectorAll('main > section:not(#anasayfa):not(.trust-strip),#urun-detaylari,footer')].filter(el=>el.offsetHeight);
   for(const el of blocks){
     const top=Math.min(max,y(el));
     if(top-list.at(-1)>80)list.push(top);
   }
   if(max-list.at(-1)>60)list.push(max);else list[list.length-1]=max;
   const pages=[0];
   for(const to of list.slice(1)){
     const start=pages.at(-1),distance=to-start;
     // Subdivide tall sections with overlap so no rows are skipped.
     if(distance>room+(start===0?165:54)){
       const steps=Math.ceil(distance/(room*.91));
       for(let i=1;i<steps;i++)pages.push(Math.round(start+distance*i/steps));
     }
     pages.push(to);
   }
   return pages;
 }
 function cancel(){
   cancelAnimationFrame(frame);frame=0;last=-Infinity;
 }
 function move(to){
   const from=scrollY,start=performance.now();
   function tick(now){
     const t=Math.max(0,Math.min(1,(now-start)/740));
     const eased=t*t*(3-2*t);
     window.scrollTo({top:from+(to-from)*eased,behavior:'instant'});
     frame=t<1?requestAnimationFrame(tick):0;
   }
   frame=requestAnimationFrame(tick);
 }
 window.addEventListener('wheel',e=>{
   if(e.defaultPrevented||!e.cancelable||e.ctrlKey||e.metaKey||e.shiftKey||!e.deltaY||
      Math.abs(e.deltaX)>Math.abs(e.deltaY)||matchMedia("(pointer: coarse)").matches||innerWidth<900||innerHeight<480||reduced.matches||
      e.target.closest('select,textarea,input,[contenteditable],dialog,#dinc-chat-root,.main-nav.open'))return;
   for(let a=e.target;a&&a!==document.body;a=a.parentElement){
     if(a.scrollHeight>a.clientHeight+2&&/auto|scroll/.test(getComputedStyle(a).overflowY))return;
   }
   const now=performance.now(),dir=Math.sign(e.deltaY);
   e.preventDefault();
   const same=direction===dir&&(frame||now-last<155);
   last=now;direction=dir;
   if(same)return;
   if(frame)cancelAnimationFrame(frame);
   frame=0;
   const pages=stops();
   const next=dir>0?pages.find(y=>y>scrollY+10):pages.reverse().find(y=>y<scrollY-10);
   if(next!==undefined)move(next);
 },{passive:false});
 for(const type of ['pointerdown','touchstart','keydown','resize','hashchange'])window.addEventListener(type,cancel,{passive:true});
})();

// Branch selection also works with the keyboard. Without JS all products stay visible.
(()=>{
 const picker=document.querySelector('#sigortalar .branch-picker');
 if(!picker)return;
 const cards=document.querySelectorAll('#sigortalar .insurance-card');
 picker.hidden=false;
 picker.addEventListener('click',event=>{
   const choice=event.target.closest('button');
   if(!choice)return;
   for(const button of picker.children)button.setAttribute('aria-pressed',String(button===choice));
   const group=choice.dataset.group;
   for(const card of cards)card.hidden=group!=='0'&&group!==card.dataset.group;
 });
})();
