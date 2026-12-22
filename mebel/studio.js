'use strict';

const $ = selector => document.querySelector(selector);
const $$ = selector => [...document.querySelectorAll(selector)];
const icon = id => '<svg class="ico" aria-hidden="true"><use href="#'+id+'"/></svg>';
const amount = new Intl.NumberFormat('ru-RU', {maximumFractionDigits:0});
const money = value => amount.format(value) + ' ₽';
const meters = length => length.toFixed(1).replace('.',',') + ' м';
const escapeHTML = value => String(value).replace(/[&<>"']/g, ch =>
  ({'&':'&amp;', '<':'&lt;', '>':'&gt;', '"':'&quot;', "'":'&#39;'})[ch]);
const reduced = matchMedia('(prefers-reduced-motion: reduce)');

const projects = [
  {
    name: 'Кухня «Неро»', group:'Кухни', image:'hero.webp',
    finish:'Орех, тёмный камень', samples:['walnut','graphite','marble'],
    story:'Остров служит рабочим столом и местом для завтрака. В высоких колоннах слева скрыта техника, а открытые полки с тёплой подсветкой оставили для любимой посуды.',
    shape:'Прямая с островом', length:'4,8 м + остров 2,6 м', fronts:'Шпон ореха и эмаль'
  },
  {
    name:'Кухня «Брера»', group:'Кухни', image:'0.webp',
    finish:'Орех, травертин', samples:['walnut','travertine','linen'],
    story:'Мойку вынесли на остров, чтобы готовить лицом к гостиной. Высокие пеналы из ореха обрамляют светлые навесные шкафы, а рельеф на острове подчёркивает рисунок камня.',
    shape:'Прямая с островом', length:'4,2 м + остров 2,4 м', fronts:'Шпон ореха и матовая эмаль'
  },
  {
    name:'Шкаф «Луче»', group:'Шкафы', image:'1.webp',
    finish:'Эмаль, рифлёное стекло', samples:['clay','glass','bronze'],
    story:'За центральными створками видны повседневные вещи. Для сезонной одежды предусмотрены закрытые боковые секции и антресоли. Свет включается при открывании дверей.',
    shape:'Встроенный', length:'3,6 м', fronts:'Эмаль и рифлёное стекло'
  },
  {
    name:'Гостиная «Рива»', group:'Гостиные', image:'2.webp',
    finish:'Дуб, светлый камень', samples:['oak','travertine','chalk'],
    story:'За дубовыми панелями проложены провода для экрана и акустики. По бокам разместили два вместительных шкафа, а подвесная консоль оставляет пол свободным.',
    shape:'С пеналами', length:'4,5 м', fronts:'Шпон дуба и эмаль'
  },
  {
    name:'Прихожая «Арко»', group:'Прихожие', image:'3.webp',
    finish:'Дуб, матовая эмаль', samples:['chalk','oak','bronze'],
    story:'В центре шкафа устроили нишу с мягким сиденьем и крючками. Внизу есть место для обуви, на верхних полках удобно хранить чемоданы.',
    shape:'С банкеткой', length:'3,2 м', fronts:'Матовая эмаль и шпон дуба'
  }
];
const path = item => './assets/' + item.image;
const header = $('#header');
const menu = $('#mobile-menu');
const toggle = $('.menu-toggle');

function setMenu(open) {
  header.classList.toggle('menu-open', open);
  toggle.setAttribute('aria-expanded', open);
  toggle.setAttribute('aria-label', open ? 'Закрыть меню' : 'Открыть меню');
  menu.hidden = !open;
}
toggle.onclick = () => setMenu(menu.hidden);
document.addEventListener('click', event => {
  if (!menu.hidden && !toggle.contains(event.target)) setMenu(false);
});
document.addEventListener('keydown', event => {
  if (event.key === 'Escape' && !menu.hidden) {
    setMenu(false);
    toggle.focus();
  }
});
header.addEventListener('focusout', event => {
  if (event.relatedTarget && !header.contains(event.relatedTarget)) setMenu(false);
});
function syncHeader() {
  header.classList.toggle('scrolled', window.scrollY > 50);
}
window.addEventListener('scroll', syncHeader, { passive:true });
syncHeader();

const hero = $('.hero');
const scenes = $$('.scene');
let current = 0;
function showScene(number) {
  current = (number + projects.length) % projects.length;
  const item = projects[current];
  hero.classList.toggle('first', current === 0);
  scenes.forEach((scene, i) => {
    scene.classList.toggle('active', i === current);
    scene.setAttribute('aria-hidden', i !== current);
  });
  const title = $('.headline');
  if (title.textContent !== item.group) {
    title.classList.toggle('long', item.group.length > 6);
    title.classList.toggle('wardrobe', item.group === 'Шкафы');
    const word = document.createElement('span');
    word.textContent = item.group;
    title.replaceChildren(word);
    $('.subline').textContent = current < 2 ? 'и корпусная мебель на заказ' : 'по индивидуальным размерам';
  }
  $('#current').textContent = String(current+1).padStart(2,'0');
  $('.track span').style.transform = 'translateX('+current*100+'%)';
  $('#featured').innerHTML = '<span class="samples" aria-hidden="true">' +
    item.samples.map(x=>'<span class="sample '+x+'"></span>').join('') +
    '</span><span><strong>'+item.name+'</strong><small>'+item.finish+'</small></span>'+icon('up-right');
  $('#featured').setAttribute('aria-label','Открыть проект. '+item.name);
}
$('.prev').onclick = () => showScene(current-1);
$('.forward').onclick = () => showScene(current+1);
$('#featured').onclick = () => openProject(current);
hero.onkeydown = event => {
  if (event.key === 'ArrowLeft') showScene(current-1);
  if (event.key === 'ArrowRight') showScene(current+1);
};
let touch;
hero.addEventListener('touchstart', event => {
  touch = event.touches.length === 1 ? event.touches[0] : null;
}, {passive:true});
hero.addEventListener('touchend', event => {
  if (!touch) return;
  const dx = event.changedTouches[0].clientX - touch.clientX;
  const dy = event.changedTouches[0].clientY - touch.clientY;
  if (Math.abs(dx) > Math.max(50, Math.abs(dy)*1.6)) showScene(current+(dx<0?1:-1));
  touch = null;
}, {passive:true});
showScene(0);

const page = document.documentElement;
let introTimer;
function finishIntro() {
  clearTimeout(introTimer);
  page.classList.remove('opening');
}
function playIntro() {
  finishIntro();
  setMenu(false);
  showScene(0);
  $('.headline span').dataset.word = 'Кухни';
  window.scrollTo({top:0,behavior:'instant'});
  if(reduced.matches)return;
  void hero.offsetHeight;
  page.classList.add('opening');
  introTimer = setTimeout(finishIntro,2550);
}
if (page.classList.contains('opening')) {
  introTimer=setTimeout(finishIntro,2550);
}
$('#replay').onclick=playIntro;
for(const name of ['pointerdown','keydown','wheel']) {
  document.addEventListener(name,()=>{
    if(page.classList.contains('opening'))finishIntro();
  },{passive:true,capture:true});
}

// Only static catalogue data goes into these controls.
function choices(selector, labels, selected, callback) {
  const box = $(selector);
  box.replaceChildren(...labels.map((html,index) => {
    const button = document.createElement('button');
    button.type = 'button';
    button.innerHTML = html;
    button.setAttribute('aria-pressed',selected === index);
    button.onclick = () => {
      for (const other of box.children) other.setAttribute('aria-pressed',other === button);
      callback(index);
    };
    return button;
  }));
}
const categories = ['Все', ...new Set(projects.map(p=>p.group))];
function renderGallery(filter) {
  $('#gallery').innerHTML = projects.map((p,i) => {
    if (filter && p.group !== categories[filter]) return '';
    return '<button class="card" data-id="'+i+'"><img loading="lazy" src="'+path(p)+'" alt="">' +
      '<span class="card-content"><span><strong>'+p.name+'</strong><small>'+p.finish+'</small></span>'+
      '<span class="circle">'+icon('up-right')+'</span></span></button>';
  }).join('');
}
choices('#categories',categories,0,renderGallery);
renderGallery(0);
$('#gallery').onclick = event => {
  const card = event.target.closest('.card');
  if (card) openProject(Number(card.dataset.id));
};
$$('dialog').forEach(dialog => {
  dialog.onclick = event => {
    if (event.target === dialog || event.target.closest('[data-close]')) dialog.close();
  };
});
function openProject(index) {
  const p = projects[index];
  const modal = $('#project');
  $('#project-title').textContent = p.name;
  $('.project-photo img').src = path(p);
  $('.project-photo img').alt = p.name;
  $('.project-info p').textContent = p.story;
  $('.project-info dl').innerHTML = [['Планировка',p.shape],['Длина',p.length],['Фасады',p.fronts]].map(
    ([key,val])=>'<div><dt>'+key+'</dt><dd>'+val+'</dd></div>'
  ).join('');
  $('.project-photo').onclick = () => {
    $('#zoom img').src = path(p);
    $('#zoom img').alt = p.name;
    $('#zoom').showModal();
  };
  $('#want-project').onclick = () => {
    draft.project = index;
    modal.close();
    showRequest();
  };
  modal.showModal();
  modal.scrollTop = 0;
}

const finishes = [
  ['Шпон ореха','walnut','Рисунок древесины проходит через соседние фасады. Чтобы линии совпали, листы шпона подбираем по порядку.',59,33],
  ['Травертин','travertine','На столешнице камень гладкий, на передней панели острова — с мелкими вертикальными бороздками.',66,72],
  ['Матовая эмаль','linen','Светлую эмаль подбираем к стенам при вашем освещении. Покрытие закрывает фасад и торцы без видимого шва.',40,29]
];
function showFinish(index) {
  const [name,sample,text] = finishes[index];
  $$('.spot').forEach((el,i)=>el.setAttribute('aria-expanded', index===i));
  $('#material-info').innerHTML = '<strong><span class="sample '+sample+'"></span>'+name+'</strong><p>'+text+'</p>';
}
finishes.forEach(([name,,,x,y],i) => {
  const btn = document.createElement('button');
  btn.className = 'spot';
  btn.style.left = x+'%';
  btn.style.top = y+'%';
  btn.innerHTML = icon('plus');
  btn.setAttribute('aria-label',name);
  btn.setAttribute('aria-controls','material-info');
  btn.onclick = () => {
    const active = btn.getAttribute('aria-expanded') === 'true';
    $('#material-info').hidden = active;
    if (active) btn.setAttribute('aria-expanded',false);
    else showFinish(i);
  };
  $('#hotspots').append(btn);
});
showFinish(0);
const comparison=$('.compare');
const divider=$('#compare');
let userSplit=false;
function setSplit(value) {
  comparison.style.setProperty('--split',value+'%');
  if(Number(divider.value)!==value)divider.value=value;
}
divider.oninput=()=>{userSplit=true;setSplit(divider.value)};
divider.onpointerdown=()=>{userSplit=true};

// All scroll effects share one frame and are measured before any writes.
const sections=$$('#projects h2,#calculator h2,.studio-copy h2,.contact-copy h2');
const stage=$('.material-stage');
const heading=$('.headline');
const clamp=x=>Math.min(1,Math.max(0,x));
const easeOut=x=>1-(1-clamp(x))**3;
let frame=0;
function scrollFrame() {
  frame=0;
  if(window.scrollY>5 && page.classList.contains('opening'))finishIntro();
  const still=reduced.matches;
  const height=window.innerHeight;
  const scroll=Math.max(window.scrollY,0);
  const heroHeight=hero.offsetHeight;
  const sceneProgress=still?0:clamp(scroll/heroHeight);
  const start=(box,range)=>still?1:clamp((height-box.top)/range);
  const titles=sections.map(el=>[el,start(el.getBoundingClientRect(),Math.min(height*.32,205))]);
  const shots=$$('.card').map((el,i)=>{
    const box=el.getBoundingClientRect();
    const delay=innerWidth>950 ? [0,.14,0,.08,.17][i]||0 : 0;
    return [el,clamp((start(box,Math.min(box.height*.95,height*.59))-delay)/(1-delay))];
  });
  const m=start(stage.getBoundingClientRect(),height*.6);
  const split=start(comparison.getBoundingClientRect(),height*.58);
  heading.style.setProperty('--sink',sceneProgress*233+'%');
  hero.style.setProperty('--parallax',sceneProgress*heroHeight*.15+'px');
  for(const [el,t] of titles)el.style.setProperty('--mask',99-103*easeOut(t)+'%');
  for(const [el,t] of shots) {
    el.style.setProperty('--crop',(1-easeOut(t))*92+'%');
    el.style.setProperty('--zoom',1+(1-t)*.18);
    el.style.setProperty('--caption',clamp((t-.38)*2.1));
    el.style.setProperty('--lift',(1-easeOut((t-.38)*2))*24+'px');
  }
  stage.style.setProperty('--inlay',(1-easeOut(m))*21+'%');
  stage.style.setProperty('--magnify',1+(1-m)*.18);
  stage.style.setProperty('--pins',clamp((m-.35)*2.4));
  stage.style.setProperty('--info',(1-easeOut((m-.35)*2))*46+'px');
  if(!userSplit)setSplit(Math.round(100-60*split*split*(3-2*split)));
}
function queueMotion() {
  if(!frame)frame=requestAnimationFrame(scrollFrame);
}
window.addEventListener('scroll',queueMotion,{passive:true});
window.addEventListener('resize',queueMotion);
window.addEventListener('pageshow',queueMotion);
reduced.addEventListener('change',()=>{finishIntro();queueMotion()});
new ResizeObserver(queueMotion).observe(document.body);
document.fonts.ready.then(queueMotion);
queueMotion();

const layouts = {
  straight:'M3 11H57V23H3Z M21 11V23M39 11V23',
  corner:'M4 3H56V14H16V33H4Z M16 3V14M36 3V14M4 23H16',
  u:'M3 3H57V33H46V14H14V33H3Z M14 3V14M46 3V14M30 3V14',
  island:'M4 3H56V13H4Z M18 23H42V33H18Z M20 3V13M40 3V13',
  doors:'M8 2H52V33H8Z M19 2V33M30 2V33M41 2V33',
  open:'M8 2H52V33H8Z M19 2V33M41 2V33M19 11H41M19 22H41',
  tv:'M4 25H56V33H4Z M16 3H44V19H16Z M21 25V33M39 25V33',
  wall:'M4 3H56V33H4Z M13 3V33M47 3V33M20 10H40V22H20Z M13 27H47',
  seat:'M4 3H56V33H4Z M18 3V33M42 3V33M18 10H42M18 26H42M28 10V14M33 10V14'
};
// Demo price per linear metre, layout multiplier, fixed extras.
const furniture = [
  {name:'Кухня',legend:'Форма кухни',rate:54000,photo:0,forms:[
    ['Прямая','straight',1],['Угловая','corner',1.14],['П-образная','u',1.25],['С островом','island',1.45]],
    extra:['Столешница из камня',48000]},
  {name:'Шкаф',legend:'Конструкция шкафа',rate:32000,photo:2,forms:[
    ['Корпусный','doors',1],['Встроенный','open',.9],['Угловой','corner',1.18]],
    extra:['Зеркальные двери',18500]},
  {name:'Гостиная',legend:'Компоновка гостиной',rate:39000,photo:3,forms:[
    ['ТВ-тумба','tv',.82],['С пеналами','wall',1.2],['Стеллаж','open',1]],
    extra:['Стеновые панели',26000]},
  {name:'Прихожая',legend:'Компоновка прихожей',rate:35000,photo:4,forms:[
    ['Прямая','doors',1],['Угловая','corner',1.15],['С банкеткой','seat',1.12]],
    extra:['Зеркало в полный рост',14500]}
];
const facades = [['ЛДСП','oak',1],['МДФ в плёнке','clay',1.15],['Эмаль','linen',1.32],['Шпон','walnut',1.55]];
const defaults = () => ({kind:0,shape:0,length:3,material:2,options:[]});
let config = defaults();
const range = $('#range');
const field = $('#meters');
const viewer = $('#viewer');
const large = $('#large-view');
const mobileView = matchMedia('(max-width:950px)');
const expandView = $('.view-expand');
function placeViewer() {
  const target=large.open?large:mobileView.matches?$('.mini-estimate'):$('.estimate');
  if(viewer.parentNode!==target)target.prepend(viewer);
  expandView.setAttribute('aria-label',large.open?'Свернуть эскиз':'Увеличить эскиз');
  expandView.title=expandView.getAttribute('aria-label');
  expandView.innerHTML=icon(large.open?'close':'expand');
}
expandView.onclick=()=>{
  if (large.open) large.close();
  else {
    large.showModal();
    placeViewer();
    expandView.focus({preventScroll:true});
  }
};
large.onclose=()=>{
  placeViewer();
  expandView.focus({preventScroll:true});
};
mobileView.addEventListener('change',placeViewer);
placeViewer();
let model;
function refreshModel(q) {
  if(!model)return;
  model.render({...config,layout:furniture[config.kind].forms[config.shape][1],caption:q.title+' · '+q.detail});
}
const prepareModel=new IntersectionObserver(entries=>{
  if(!entries.some(e=>e.isIntersecting))return;
  prepareModel.disconnect();
  model=createFurnitureView(viewer);
  refreshModel(estimate());
},{rootMargin:'540px'});
prepareModel.observe($('#calculator'));
const extras = () => [['Встроенная подсветка',12000],['Фурнитура с доводчиками',16500],furniture[config.kind].extra];

function estimate() {
  const type = furniture[config.kind];
  const shape = type.forms[config.shape];
  const material = facades[config.material];
  const options = extras().filter((_,i)=>config.options.includes(i));
  const sum = type.rate * shape[2] * config.length * material[2] + options.reduce((total,x)=>total+x[1],0);
  return {
    title:type.name+' · '+meters(config.length), image:projects[type.photo].image,
    detail:[shape[0],material[0], ...options.map(x=>x[0])].join(' · '),
    price:Math.round(sum/100)*100
  };
}
function updatePrice() {
  const q = estimate();
  const change=$('#price').textContent && $('#price').textContent!==money(q.price);
  $('#configuration').innerHTML = '<strong>'+q.title+'</strong><p>'+q.detail+'</p>';
  $('#price').textContent = money(q.price);
  $('#mobile-price').textContent = money(q.price);
  if (change && !reduced.matches) {
    const total=mobileView.matches?$('#mobile-price'):$('#price');
    total.getAnimations().forEach(animation=>animation.cancel());
    total.animate([{color:'#945c30',translate:'0 2px'},{color:'#191816',translate:'0 0'}],{duration:280,easing:'ease-out'});
  }
  $('.large-summary span').textContent=q.title+' · '+q.detail;
  $('.large-summary strong').textContent=money(q.price);
  const selected=extras().filter((_,i)=>config.options.includes(i));
  const base=q.price-selected.reduce((sum,[,v])=>sum+v,0);
  $('#breakdown dl').innerHTML=[['Мебель с выбранными фасадами',base], ...selected]
    .map(([name,value])=>'<div><dt>'+name+'</dt><dd>'+money(value)+'</dd></div>').join('');
  refreshModel(q);
}
function setLength(value, editing = false) {
  const n = Math.min(10, Math.max(1,Math.round(value*10)/10));
  if (!Number.isFinite(n)) return;
  config.length = n;
  if (!editing) field.value = n.toFixed(1).replace('.',',');
  range.value = n;
  range.setAttribute('aria-valuetext', meters(n));
  range.style.setProperty('--progress', (n-1)/9*100+'%');
  $('#less').disabled = n === 1;
  $('#more').disabled = n === 10;
  updatePrice();
}
function renderType() {
  const type = furniture[config.kind];
  $('#shape-label').textContent = type.legend;
  choices('#shapes', type.forms.map(([name,layout]) =>
    '<svg viewBox="0 0 60 36" aria-hidden="true"><path d="'+layouts[layout]+'"/></svg>'+name
  ),config.shape,i=>{ config.shape = i; updatePrice(); });
  $('#options').innerHTML = extras().map(([name,value],i) =>
    '<label class="option"><input type="checkbox" value="'+i+'" '+(config.options.includes(i)?'checked':'')+'>'+name+'<small>+ '+money(value)+'</small></label>'
  ).join('');
  updatePrice();
}
function renderCalculator() {
  choices('#types', furniture.map(x=>x.name), config.kind, i=>{
    if (i===config.kind) return;
    config.kind = i;
    config.shape = 0;
    config.options = config.options.filter(n=>n<2);
    renderType();
  });
  choices('#materials',facades.map(([label,style]) => '<span class="sample '+style+'"></span>'+label), config.material, i=>{
    config.material = i;
    updatePrice();
  });
  setLength(config.length);
  renderType();
}
$('#options').onchange = () => {
  config.options = $$('#options input:checked').map(el=>Number(el.value));
  updatePrice();
};
$('#less').onclick = () => setLength(config.length-.1);
$('#more').onclick = () => setLength(config.length+.1);
range.oninput = () => setLength(Number(range.value));
field.onfocus = () => field.select();
field.oninput = () => {
  if (/^\d{1,2}([.,]\d*)?$/.test(field.value)) setLength(Number(field.value.replace(',','.')), true);
};
field.onblur = () => setLength(config.length);
field.onkeydown = e => {
  if (e.key==='Enter') field.blur();
  if (e.key==='ArrowUp' || e.key==='ArrowDown') { e.preventDefault(); setLength(config.length+(e.key === 'ArrowUp' ? .1 : -.1)); }
};
$('#reset').onclick = () => { config = defaults(); model?.reset(); renderCalculator(); };
function applyQuote() {
  draft.quote = estimate();
  showRequest();
}
$('#apply-quote').onclick = applyQuote;
$('#mobile-transfer').onclick = applyQuote;
renderCalculator();

const request = $('#request');
const success = $('.success');
const cabinet = $('#cabinet');
const find = $('.find input');
const statuses = ['Новая','В работе','Закрыта'];
const storageKey = 'linea.studio.orders.v1';
let draft = {};
let orders = [];
let local = true;
let statusFilter = 0;

function showRequest() {
  request.hidden = false;
  success.hidden = true;
  renderAttachments();
  const destination = window.matchMedia('(max-width:950px)').matches ? $('.contact-panel') : $('#contacts');
  destination.scrollIntoView({behavior:reduced.matches ? 'instant' : 'smooth',block:'start'});
}
function renderAttachments() {
  const quote = draft.quote;
  const item = projects[draft.project];
  const attachment = (key,src,title,detail,remove) =>
    '<div class="attachment"><img src="'+src+'" alt=""><div><strong>'+title+'</strong><small>'+detail+
    '</small></div><button type="button" aria-label="'+remove+'" data-remove="'+key+'">'+icon('close')+'</button></div>';
  $('#attachments').innerHTML = (item ? attachment('project',path(item),item.name,'Выбранный проект','Убрать проект') : '') +
    (quote ? attachment('quote',path(quote),'Расчёт на '+money(quote.price),quote.title+' · '+quote.detail,'Убрать расчёт') : '');
}
$('#attachments').onclick = event => {
  const button = event.target.closest('[data-remove]');
  if (!button) return;
  delete draft[button.dataset.remove];
  renderAttachments();
};
$('#again').onclick = showRequest;
function useMemory() {
  local = false;
  $('#storage-note').textContent = 'Хранилище браузера недоступно. Заявка сохранится до перезагрузки страницы.';
  $('.storage-info').textContent = 'Хранилище недоступно. Изменения видны только до перезагрузки страницы.';
}
function readOrders() {
  if (!local) return;
  try {
    const list = JSON.parse(localStorage.getItem(storageKey) || '[]');
    if (!Array.isArray(list)) throw Error('Format');
    orders = list.filter(entry => entry && typeof entry.name === 'string' &&
      typeof entry.phone === 'string' && Number.isInteger(entry.id) && statuses[entry.status] &&
      Number.isFinite(entry.created));
  } catch { useMemory(); }
}
function persist() {
  if (!local) return;
  try { localStorage.setItem(storageKey,JSON.stringify(orders)); }
  catch { useMemory(); }
}
readOrders();
function validate(input, error) {
  input.setAttribute('aria-invalid',Boolean(error));
  $('#'+input.name+'-error').textContent = error;
}
for (const input of $$('.fields input')) {
  input.oninput = () => validate(input,'');
}
request.onsubmit = event => {
  event.preventDefault();
  const {client,phone,note} = request.elements;
  const digits = phone.value.replace(/\D/g,'');
  const validNumber = /^\+?[\d\s()\-]+$/.test(phone.value.trim()) && digits.length>=10 && digits.length<=15;
  validate(client, /[\p{L}]/u.test(client.value) ? '' : 'Введите имя');
  validate(phone, validNumber ? '' : 'Введите номер из 10–15 цифр');
  const invalid = request.querySelector('[aria-invalid="true"]');
  if (invalid) {
    invalid.focus();
    return;
  }
  readOrders();
  const id = (orders[0]?.id || 0)+1;
  const row = {
    id, created:Date.now(), status:0, name:client.value.trim(),
    phone:phone.value.trim(), comment:note.value.trim(),
    project:projects[draft.project]?.name, quote:draft.quote
  };
  orders.unshift(row);
  persist();
  draft = {};
  request.reset();
  renderAttachments();
  request.hidden = true;
  success.hidden = false;
  $('.success p').textContent = '№ '+id+' · Новая. ' + (local ? 'Заявка сохранена в этом браузере.' : 'Заявка доступна до перезагрузки страницы.');
  $('.success button').focus({preventScroll:true});
  success.scrollIntoView({block:'nearest'});
};

function renderRows() {
  const needle = find.value.toLocaleLowerCase('ru').trim();
  const rows = orders.filter(item => {
    if (statusFilter && item.status !== statusFilter-1) return false;
    const searchText = [item.name, item.phone, '№'+item.id, item.project, item.quote?.title, item.quote?.detail, item.comment].join(' ').toLocaleLowerCase('ru');
    return searchText.includes(needle) || (/^[+0-9 ()-]+$/.test(needle) && /\d/.test(needle) &&
      item.phone.replace(/\D/g,'').includes(needle.replace(/\D/g,'')));
  });
  const result = $('#requests');
  if (!rows.length) {
    result.innerHTML = '<p class="empty">'+(orders.length ? 'Заявок с такими параметрами нет.' : 'Здесь появится первая заявка с сайта.')+'</p>';
    return;
  }
  result.innerHTML = rows.map(item => {
    const q = item.quote;
    const time = new Date(item.created).toLocaleString('ru-RU',{dateStyle:'short',timeStyle:'short'});
    let detail = item.project ? '<b>'+escapeHTML(item.project)+'</b>' : '';
    if (q) detail += '<b>'+escapeHTML(q.title)+' · '+money(q.price)+'</b><p>'+escapeHTML(q.detail)+'</p>';
    if (item.comment) detail += '<p>'+escapeHTML(item.comment)+'</p>';
    return '<article class="entry"><div><strong>'+escapeHTML(item.name)+'</strong><a href="tel:'+item.phone.replace(/[^\d+]/g,'')+'">'+
      escapeHTML(item.phone)+'</a><small>№ '+item.id+' · '+time+'</small></div><div>'+(detail || 'Консультация')+
      '</div><label><select aria-label="Статус заявки № '+item.id+'" data-id="'+item.id+'" data-status="'+item.status+'">'+
      statuses.map((name,i)=>'<option value="'+i+'" '+(i===item.status?'selected':'')+'>'+name+'</option>').join('')+
      '</select>'+icon('chevron')+'</label></article>';
  }).join('');
}
function renderInbox() {
  const filters = ['Все', ...statuses].map((name,i) => {
    const count = i ? orders.filter(o=>o.status===i-1).length : orders.length;
    return name+'<span>'+count+'</span>';
  });
  choices('#statuses',filters,statusFilter,i=>{ statusFilter = i; renderRows(); });
  renderRows();
}
find.oninput = renderRows;
$('#requests').onchange = e => {
  const input = e.target;
  const id = Number(input.dataset.id);
  readOrders();
  const entry = orders.find(item=>item.id===id);
  if (!entry) { renderInbox(); return; }
  entry.status = Number(input.value);
  persist();
  renderInbox();
  const target = $('#requests select[data-id="'+id+'"]') || $('#statuses [aria-pressed=true]');
  target.focus({preventScroll:true});
  $('#notice').textContent = 'Заявка № '+id+' · '+statuses[entry.status];
};
$$('[data-admin]').forEach(button => button.onclick = () => {
  setMenu(false);
  readOrders();
  statusFilter = 0;
  find.value = '';
  $('#notice').textContent = '';
  renderInbox();
  cabinet.showModal();
  cabinet.scrollTop = 0;
});
window.addEventListener('storage', e => {
  if (local && (e.key===storageKey || e.key===null)) {
    readOrders();
    if (cabinet.open) renderInbox();
  }
});
