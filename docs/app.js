const {SHOP, EDITORIAL_CHAT, shopCategories, buildShop, buildEditorialChat, normalizeScreen, products, buyButtons, orderScreens, withPurchase} =
 await import('./journeys.js'+new URL(import.meta.url).search);
const siteRoot=new URL('./',import.meta.url);
const siteURL=relativePath=>new URL(relativePath,siteRoot).href;
const demoOnly=document.querySelector('meta[name=xiuji-mode]')?.content==='preview';
const $=s=>document.querySelector(s);
const stage=$('#stage'),phone=$('#phone'),experience=$('#experience');
const catalog=await fetch(siteURL('catalog.json'),{cache:'no-store'}).then(r=>r.json());
const known=new Map(catalog.screens.map(s=>[s.id,s]));
known.set(EDITORIAL_CHAT,{name:'Messages · XIUJI Editorial'});
const cache=new Map(),timers=new Set(),values=new Map(),scrollState=new Map();
let current='',active=null,overlay=null,navSerial=0,photo=null,photoURL='',resultURL='',aborter=null,isGenerating=false,sampleMode=false;
const historyStack=[];let config={configured:false};
const chatMessages = new Map();
const postComments = [];
let shopCategory = 'All';
let bagScreen = '931:22649';
let directPurchase = sessionStorage.getItem('xiuji-direct-purchase');
function selectPurchase(id){
 directPurchase=id;
 if(id)sessionStorage.setItem('xiuji-direct-purchase',id);
 else sessionStorage.removeItem('xiuji-direct-purchase');
}
const designState={scale:80,rotation:0,dx:0,dy:0};
const motion=!matchMedia('(prefers-reduced-motion: reduce)').matches;
const phoneViewport = matchMedia('(max-width: 640px), (max-width: 950px) and (pointer: coarse) and (max-height: 540px)');
function resize(){
 const {width,height}=experience.getBoundingClientRect();
 if(!width||!height)return;
 if(phoneViewport.matches){
  const landscape=width>height;
  const fittedWidth=landscape?Math.min(width,height*402/874):width;
  const scaleX=fittedWidth/402,scaleY=height/874;
  phone.style.width=fittedWidth+'px';
  phone.style.height=height+'px';
  stage.style.transform='scale('+scaleX+','+scaleY+')';
  stage.style.setProperty('--art-scale-x',Math.min(1,scaleY/scaleX));
  stage.style.setProperty('--art-scale-y',Math.min(1,scaleX/scaleY));
  return;
 }
 const scale=Math.min(1,(width-32)/402,(height-(width<=900?48:32))/874);
 phone.style.width=402*scale+'px';
 phone.style.height=874*scale+'px';
 stage.style.transform='scale('+scale+')';
 stage.style.removeProperty('--art-scale-x');
 stage.style.removeProperty('--art-scale-y');
}
new ResizeObserver(resize).observe(experience);
phoneViewport.addEventListener('change',resize);
resize();
function toast(message){$('#toast').textContent=message;$('#toast').classList.add('show');clearTimeout(toast.timer);toast.timer=setTimeout(()=>$('#toast').classList.remove('show'),3200);}
function color(c,opacity=1){if(!c)return 'transparent';if(typeof c==='string')return c;return 'rgba('+[c.r*255,c.g*255,c.b*255,(c.a??1)*opacity].join(',')+')';}
function paint(f){if(!f||f.visible===false)return null;if(f.type==='SOLID')return color(f.color,f.opacity??1);if(f.gradientStops){const stops=f.gradientStops.map(s=>color(s.color)+' '+s.position*100+'%').join(',');if(f.type==='GRADIENT_RADIAL')return 'radial-gradient(ellipse at center,'+stops+')';const t=f.gradientTransform;const angle=t?Math.atan2(t[1][0],t[0][0])*180/Math.PI+90:180;return 'linear-gradient('+angle+'deg,'+stops+')';}return null;}
function descendants(n,predicate){if(predicate(n))return n;for(const c of n.children||[]){const r=descendants(c,predicate);if(r)return r;}return null;}
function label(n){const texts=[];function w(a){if(a.characters?.trim())texts.push(a.characters);for(const c of a.children||[])w(c);}w(n);return texts.join(' ').slice(0,150)||n.name.replace(/.*[\/→]/,'').replace(/图标|按钮|标签/g,'').trim()||'Open';}
function styling(el,n,parent){
 const s=el.style,l=parent?.layout,inFlex=l&&l.mode!=='NONE'&&n.layoutPositioning!=='ABSOLUTE';
 s.width=n.width+'px';s.height=n.height+'px';
 if(inFlex){s.position='relative';s.flexShrink='0';}else{s.left=(n.x-(parent?.type==='GROUP'?parent.x:0))+'px';s.top=(n.y-(parent?.type==='GROUP'?parent.y:0))+'px';}
 if(n.opacity!==undefined&&n.opacity!==1)s.opacity=n.opacity;
 if(n.rotation)s.transform='rotate('+(-n.rotation)+'deg)';
 if(n.cornerRadius)s.borderRadius=n.cornerRadius+'px';if(n.type==='ELLIPSE')s.borderRadius='50%';
 if(n.topLeftRadius!==undefined)s.borderRadius=[n.topLeftRadius,n.topRightRadius,n.bottomRightRadius,n.bottomLeftRadius].map(v=>(v||0)+'px').join(' ');
 if(n.clipsContent)s.overflow='clip';
 if(!n.asset){const paints=(n.fills||[]).map(paint).filter(Boolean).reverse();if(n.type==='TEXT'){const solid=(n.fills||[]).find(f=>f.type==='SOLID'&&f.visible!==false);s.color=color(solid?.color,solid?.opacity??1);}else if(paints.length===1)s.background=paints[0];else if(paints.length>1)s.background=paints.map(p=>p.startsWith('rgb')?'linear-gradient('+p+','+p+')':p).join(',');
 const stroke=(n.strokes||[]).find(f=>f.visible!==false&&f.type==='SOLID');if(stroke&&n.strokeWeight)s.boxShadow='inset 0 0 0 '+n.strokeWeight+'px '+color(stroke.color,stroke.opacity??1);}
 if(n.imageFill){s.backgroundImage='url("'+siteURL(n.imageFill)+'")';s.backgroundSize=n.imageFit==='FIT'?'contain':'cover';s.backgroundPosition='center';s.backgroundRepeat='no-repeat';}
 const shadows=(n.effects||[]).filter(e=>e.visible!==false&&e.type==='DROP_SHADOW').map(e=>e.offset.x+'px '+e.offset.y+'px '+e.radius+'px '+(e.spread||0)+'px '+color(e.color));if(shadows.length)s.boxShadow=[s.boxShadow,...shadows].filter(Boolean).join(',');
 if(n.type==='TEXT'){s.fontFamily='"'+(n.fontName?.family||'Noto Sans SC')+'",Arial,sans-serif';s.fontSize=(n.fontSize||14)+'px';const style=n.fontName?.style||'';s.fontWeight=n.fontName?.variationSettings?.wght||(/Bold/.test(style)?700:/Medium/.test(style)?500:/Semi/.test(style)?600:400);s.lineHeight=n.lineHeight?.unit==='PIXELS'?n.lineHeight.value+'px':n.lineHeight?.unit==='PERCENT'?n.lineHeight.value+'%':'normal';s.textAlign=(n.textAlignHorizontal||'LEFT').toLowerCase();if(n.letterSpacing?.value)s.letterSpacing=n.letterSpacing.unit==='PERCENT'?n.letterSpacing.value/100+'em':n.letterSpacing.value+'px';if(n.textDecoration==='UNDERLINE')s.textDecoration='underline';}
 if(n.layout&&n.layout.mode!=='NONE'){const a=n.layout;s.display='flex';s.flexDirection=a.mode==='VERTICAL'?'column':'row';s.gap=(a.itemSpacing||0)+'px';s.padding=[a.paddingTop||0,a.paddingRight||0,a.paddingBottom||0,a.paddingLeft||0].map(v=>v+'px').join(' ');const map={MIN:'flex-start',MAX:'flex-end',CENTER:'center',SPACE_BETWEEN:'space-between',BASELINE:'baseline'};s.justifyContent=map[a.primaryAxisAlignItems]||'flex-start';s.alignItems=map[a.counterAxisAlignItems]||'flex-start';if(a.layoutWrap==='WRAP')s.flexWrap='wrap';}
}
function bindClick(el,n){
 const rs=n.reactions?.filter(r=>r.trigger?.type==='ON_CLICK'&&r.actions?.length)||[];
 if(!rs.length)return;
 el.setAttribute('role','button');el.tabIndex=0;el.setAttribute('aria-label',label(n));
 el.addEventListener('pointerdown',()=>el.classList.add('pressed'));const release=()=>el.classList.remove('pressed');el.addEventListener('pointerup',release);el.addEventListener('pointerleave',release);el.addEventListener('pointercancel',release);
 const click=e=>{e.stopPropagation();if(el.dataset.dragged==='true'){el.dataset.dragged='false';return;}if(intercept(n))return;runActions(rs[0].actions);};
 el.addEventListener('click',click);el.addEventListener('keydown',e=>{if(e.target!==el)return;if(e.key==='Enter'||e.key===' '){e.preventDefault();click(e);}});
}
function glass(host,body,track,content){
 host.classList.add('glass-scroll');
 for(const side of ['top','bottom']){
  const edge=document.createElement('div');edge.className='glass-edge '+side;edge.setAttribute('aria-hidden','true');host.append(edge);
 }
 const savedPosition=scrollState.get(host.dataset.id)||0;
 const update=()=>{
  host.classList.toggle('has-overflow',body.scrollHeight>body.clientHeight+1);
  host.classList.toggle('past-start',body.scrollTop>1);
  host.classList.toggle('before-end',body.scrollHeight-body.scrollTop-body.clientHeight>1);
 };
 const sizeTrack=()=>{
  const css=getComputedStyle(host);
  const top=parseFloat(css.getPropertyValue('--edge-top-overlap'))||0;
  const bottom=parseFloat(css.getPropertyValue('--edge-bottom-overlap'))||0;
  track.style.height=(top+content.scrollHeight+bottom)+'px';
  update();
 };
 body.addEventListener('scroll',()=>{update();scrollState.set(host.dataset.id,body.scrollTop);},{passive:true});
 requestAnimationFrame(()=>{
  if(!host.isConnected)return;
  sizeTrack();
  body.scrollTop=savedPosition;
  update();
  const observer=new ResizeObserver(sizeTrack);
  observer.observe(host);
  for(const child of content.children)observer.observe(child);
 });
}
function extendScrollUnderChrome(screen,data){
 const viewport=data.children?.find(n=>n.overflowDirection==='VERTICAL'&&n.width>=390&&n.y>=92&&n.y<=150);
 if(!viewport)return;
 const children=Array.from(screen.children);
 const host=children.find(el=>el.dataset.id===viewport.id);
 if(!host)return;
 const top=viewport.y-54;
 const bottom=Math.max(0,840-viewport.y-viewport.height);
 host.style.setProperty('--edge-top-overlap',top+'px');
 host.style.setProperty('--edge-bottom-overlap',bottom+'px');
 host.style.top=(viewport.y-top)+'px';
 host.style.height=(viewport.height+top+bottom)+'px';
 host.classList.add('glass-under-chrome');
 for(const node of data.children){
  if(node.id===viewport.id||node.asset)continue;
  const chrome=children.find(el=>el.dataset.id===node.id);
  if(!chrome)continue;
  if(node.y+node.height<=54||node.y>=viewport.y+viewport.height+bottom)continue;
  if(node.y+node.height<=viewport.y+4||node.y>=viewport.y+viewport.height-4||
    /消息入口|Message Inbox|发布作品/.test(node.name)){
   chrome.classList.add('glass-chrome');
   if(node.width>=390&&!node.reactions?.some(r=>r.actions?.length))chrome.classList.add('glass-chrome-panel');
  }
 }
}
function inputFor(el,n,parent){
 if(n.type!=='TEXT'||!parent)return;
 const pn=parent.name||'',txt=n.characters||'';
 const inputParent=/输入框|评论输入|input|editName|editPhone|editAddress|editDetail|editTextField|searchInput|publishContent|publishTitle|supportDescription/i.test(pn);
 if(!inputParent||/count|字数|\/20|\/200/.test(n.name)||txt.length>240)return;
 if(/^\d+\/\d+$/.test(txt))return;
 const inp=document.createElement(txt.includes('\n')||n.height>45?'textarea':'input');
 inp.className='native-input';inp.setAttribute('aria-label',txt||'Enter text');inp.spellcheck=false;inp.value=values.get(n.id)||'';inp.placeholder=txt;Object.assign(inp.style,{fontFamily:el.style.fontFamily,fontWeight:el.style.fontWeight,fontSize:el.style.fontSize,lineHeight:el.style.lineHeight,color:el.style.color});
 if(/phone|手机号|手机号码/i.test(pn+txt)){inp.type='tel';inp.inputMode='tel';}if(/code|验证码/i.test(pn+txt)){inp.inputMode='numeric';inp.maxLength=6;}
 inp.addEventListener('click',e=>e.stopPropagation());inp.addEventListener('input',()=>values.set(n.id,inp.value));el.textContent='';el.append(inp);
}
function renderNode(n,parent,path){
 const el=document.createElement('div');el.className='node'+(n.type==='TEXT'?' text':'');el.dataset.id=n.id;el.dataset.name=n.name;el.dataset.key=path;styling(el,n,parent);
 if(n.diyStep!==undefined){
  el.classList.add('diy-stepper');el.setAttribute('aria-label','AI DIY progress');
  for(const [index,name] of ['Photo','Create','Edit','Customize'].entries()){
   const step=document.createElement('span'),number=document.createElement('b');
   number.textContent=index+1;step.append(number,name);
   if(index===n.diyStep)step.setAttribute('aria-current','step');
   el.append(step);
  }
 } else if(n.asset){const img=document.createElement('img');img.className='asset';img.src=siteURL(n.asset);img.alt='';img.draggable=false;if(n.fit)img.style.objectFit=n.fit;else if(n.asset.startsWith('assets/original/'))img.style.objectFit='cover';if(n.id==='931:29115'&&n.asset===products['931:29110'].asset){img.style.objectFit='contain';el.style.background='#a4b9ce';img.alt='Black male character umbrella';}el.append(img);}
 else if(n.type==='TEXT')el.textContent=values.get(n.id)||n.characters||'';
 let target=el;
 if(n.overflowDirection&&n.overflowDirection!=='NONE'){
  el.style.overflow='clip';
  const body=document.createElement('div');body.className='scroll-body';el.append(body);
  target=body;
  if(n.overflowDirection==='HORIZONTAL')body.style.overflowY='hidden';
  else{
   const track=document.createElement('div');track.className='scroll-track';
   target=document.createElement('div');target.className='scroll-content';
   track.append(target);body.append(track);
   glass(el,body,track,target);
  }
 }
 const sameNames={};for(const c of n.children||[]){const k=c.name+'#'+(sameNames[c.name]=(sameNames[c.name]||0)+1);target.append(renderNode(c,n,path+'/'+k));}
 bindClick(el,n);inputFor(el,n,parent);
 for(const r of n.reactions||[])if(r.trigger?.type==='AFTER_TIMEOUT'){if(n.id==='931:25802'&&isGenerating)continue;const timer=setTimeout(()=>{timers.delete(timer);runActions(r.actions);},(r.trigger.timeout||1)*1000);timers.add(timer);}
 enhance(el,n,parent);
 return el;
}
function enhance(el,n,parent){
 const photoActionLabels={'I931:22741;437:296':'Create from Sample Photo','I931:22718;437:298':(demoOnly?'About Photo Upload':'Upload My Photo')};
 if(!photo&&photoActionLabels[n.id]){
  el.textContent=photoActionLabels[n.id];el.style.width='auto';el.style.whiteSpace='nowrap';
 }
 if(n.name.startsWith('浅蓝导航底座')){el.replaceChildren();el.classList.add('navigation-base');}
 if(/当前页面 · 棕色圆圈/.test(n.name))el.classList.add('navigation-selection');
 if(n.type==='TEXT'&&n.name==='材质')el.textContent='Material';
 if(n.type==='TEXT'&&parent&&/缩放调节/.test(parent.name)&&/^\d+%$/.test(n.characters||''))el.textContent=designState.scale+'%';
 if(n.type==='TEXT'&&parent&&/旋转调节/.test(parent.name)&&/^-?\d+°$/.test(n.characters||''))el.textContent=designState.rotation+'°';
 if(n.type==='TEXT'&&(n.characters||'').includes('80% Size'))el.textContent=n.characters.replace('80% Size',designState.scale+'% Size');
 if(n.name==='滑动条'&&parent&&/缩放|旋转/.test(parent.name)){
  const isScale=/缩放/.test(parent.name);const inp=document.createElement('input');inp.type='range';inp.className='range-control';inp.min=isScale?'30':'-45';inp.max=isScale?'130':'45';inp.value=String(isScale?designState.scale:designState.rotation);inp.setAttribute('aria-label',isScale?'Pattern scale':'Pattern rotation');
  const knob=n.children?.find(c=>c.name==='滑块'),knobEl=knob?el.querySelector('[data-id="'+knob.id+'"]'):null;
  if(knobEl)knobEl.style.left=((Number(inp.value)-Number(inp.min))/(Number(inp.max)-Number(inp.min))*(n.width-16))+'px';
  inp.addEventListener('click',e=>e.stopPropagation());inp.addEventListener('input',e=>{e.stopPropagation();const v=+inp.value;if(isScale)designState.scale=v;else designState.rotation=v;const ratio=(v-Number(inp.min))/(Number(inp.max)-Number(inp.min));if(knobEl)knobEl.style.left=(ratio*(n.width-16))+'px';const group=el.parentElement;const value=Array.from(group.children).find(c=>c.dataset.name?.match(/^-?\d+[%°]$/));if(value)value.textContent=v+(isScale?'%':'°');const pattern=active?.querySelector('.drag-pattern');if(pattern){if(isScale)pattern.style.scale=v/80;else pattern.style.rotate=v+'deg';}});
  el.append(inp);
 }
 if(n.name==='选中图案控制框'){
  el.classList.add('drag-pattern');el.dataset.dx=designState.dx;el.dataset.dy=designState.dy;el.style.translate=designState.dx+'px '+designState.dy+'px';el.style.scale=designState.scale/80;el.style.rotate=designState.rotation+'deg';let start=null;
  el.addEventListener('pointerdown',e=>{e.stopPropagation();el.setPointerCapture(e.pointerId);start={x:e.clientX,y:e.clientY,dx:parseFloat(el.dataset.dx)||0,dy:parseFloat(el.dataset.dy)||0};});
  el.addEventListener('pointermove',e=>{
   if(!start)return;
   const bounds=stage.getBoundingClientRect();
   const dx=start.dx+(e.clientX-start.x)*402/bounds.width;
   const dy=start.dy+(e.clientY-start.y)*874/bounds.height;
   if(Math.abs(e.clientX-start.x)+Math.abs(e.clientY-start.y)>4)el.dataset.dragged='true';
   el.style.translate=dx+'px '+dy+'px';el.dataset.dx=dx;el.dataset.dy=dy;designState.dx=dx;designState.dy=dy;
  });
  const finish=()=>{start=null;el.classList.remove('pressed');};el.addEventListener('pointerup',finish);el.addEventListener('pointercancel',finish);
 }
 if(resultURL&&n.asset&&(n.patternAsset||/图案|pattern|DogPattern|豆包|犬头像/i.test(n.name))&&n.width>30){const img=el.querySelector('img');if(img){img.src=resultURL;img.style.objectFit='contain';}}
 if(photoURL&&n.asset&&/照片|原图|photo|图片\/doubao/i.test(n.name)&&n.width>80&&(!sampleMode||n.id==='931:22715')){const img=el.querySelector('img');if(img){img.src=photoURL;img.style.objectFit='cover';}}
 if(resultURL&&n.name==='选中图案控制框'){el.style.backgroundImage='url("'+resultURL+'")';el.style.backgroundSize='contain';el.style.backgroundPosition='center';el.style.backgroundRepeat='no-repeat';}
 if(resultURL&&n.asset&&n.name==='图片/umbrella'&&n.width>=300&&n.height>=300){const img=document.createElement('img');img.src=resultURL;img.alt='Your custom embroidery placement';Object.assign(img.style,{position:'absolute',left:(65+designState.dx/3.7)+'%',top:(36+designState.dy/3.5)+'%',width:'26.5%',height:'45.5%',objectFit:'contain',scale:String(designState.scale/80),rotate:designState.rotation+'deg',pointerEvents:'none'});el.append(img);}
}
async function readScreen(id){
 const response=await fetch(siteURL('screens/'+id.replace(':','-')+'.json'),{cache:'no-store'});
 if(!response.ok)throw new Error('This screen could not be loaded.');
 return response.json();
}
async function load(id){
 if(!cache.has(id)){
  let data;
  if(id===SHOP) data=buildShop(...await Promise.all([readScreen(SHOP),readScreen('931:23759')]));
  else if(id===EDITORIAL_CHAT) data=buildEditorialChat(...await Promise.all([readScreen('931:25425'),readScreen('931:25391')]));
  else data=await readScreen(id);
  cache.set(id,normalizeScreen(data));
 }
 return cache.get(id);
}
function applyShopCategory(category, scroll){
 shopCategory=category;
 const categoryRow=active.querySelector('[data-id="931:23765"]');
 const filters={Bedroom:[1,2],Carry:[1,2],Stitching:[3]};
 const rows=['931:23786','931:23795'].map(id=>active.querySelector('[data-id="'+id+'"]'));
 const items=rows.flatMap(row=>Array.from(row.children))
  .sort((a,b)=>Number(a.dataset.id.split(':')[1])-Number(b.dataset.id.split(':')[1]));
 items.forEach((item,index)=>{item.hidden=!(filters[category]||[0,1,2,3]).includes(index);});
 if(filters[category]) {
  for(const [index,item] of items.entries())rows[item.hidden?1:0].append(item);
 } else {
  items.forEach((item,index)=>rows[index<2?0:1].append(item));
 }
 rows[1].hidden=Boolean(filters[category]);
 const body=active.querySelector('[data-id="931:22473"]');
 body.style.height=(filters[category]?1230:1487)+'px';
 for(const tab of categoryRow.children){
  const selected=tab.textContent.trim()===category;
  tab.classList.toggle('shop-selected',selected);
  tab.setAttribute('aria-pressed',selected);
 }
 if(scroll) active.querySelector('.scroll-body').scrollTo({top:647,behavior:motion?'smooth':'instant'});
}
function wireConversation(screen,id){
 const messages=chatMessages.get(id)||[];
 const container=screen.querySelector('[data-id="931:25429"]');
 const log=document.createElement('div');log.className='local-chat';log.setAttribute('aria-live','polite');
 container.append(log);
 const input=screen.querySelector('[data-id="931:25453"] input');
 const button=screen.querySelector('[data-id="931:25455"]');
 if(!input||!button)return;
 input.value='';
 const draw=()=>{log.replaceChildren(...messages.map(message=>{const bubble=document.createElement('p');bubble.textContent=message;return bubble;}));log.scrollTop=log.scrollHeight;};
 const send=()=>{const message=input.value.trim();if(!message)return;messages.push(message);chatMessages.set(id,messages);input.value='';values.delete('931:25453');draw();};
 button.setAttribute('role','button');button.setAttribute('aria-label','Send message');button.tabIndex=0;
 button.onclick=send;button.onkeydown=e=>{if(e.key==='Enter'||e.key===' '){e.preventDefault();send();}};
 input.onkeydown=e=>{if(e.key==='Enter'){e.preventDefault();send();}};
 draw();
}
function wireComments(screen){
 const input=screen.querySelector('[data-id="931:25511"] input');
 if(!input)return;
 const list=screen.querySelector('[data-id="931:25465"]');
 const local=document.createElement('div');local.className='local-comments';
 list.append(local);
 const draw=()=>{local.replaceChildren(...postComments.map(comment=>{const p=document.createElement('p');p.textContent=comment;return p;}));list.style.height=(853+local.offsetHeight)+'px';};
 const send=()=>{const comment=input.value.trim();if(!comment)return;postComments.push(comment);input.value='';values.delete('931:25511');draw();local.lastChild?.scrollIntoView({block:'nearest'});};
 input.value='';
 input.onkeydown=e=>{if(e.key==='Enter'){e.preventDefault();send();}};
 const button=document.createElement('button');button.className='comment-send';button.textContent='Post';button.hidden=true;
 input.closest('.node').parentElement.append(button);
 input.addEventListener('input',()=>{button.hidden=!input.value.trim();});
 button.onclick=()=>{send();button.hidden=true;};draw();
}
function closeOverlay(){if(!overlay)return;const old=overlay;overlay=null;if(motion)old.animate([{opacity:1},{opacity:0}],{duration:150}).finished.then(()=>old.remove());else old.remove();}
async function navigate(id,opts={}){
 if(id==='coming-soon'){toast('Coming soon');return;}
 if(id==='no-standard-coupons'){toast('The available coupon applies to custom orders only.');return;}
 const category=shopCategories.get(id);
 if(category){id=SHOP;if(current===SHOP){applyShopCategory(category,true);return;}}
 if(!known.has(id)){toast('This screen is unavailable.');return;}
 if(opts.overlay){closeOverlay();const data=await load(id),wrap=document.createElement('div');wrap.className='overlay-shade';const content=renderNode(data,null,'overlay');content.classList.add('overlay-screen');content.style.left=(402-data.width)/2+'px';content.style.top=(874-data.height)/2+'px';if(data.height<200){content.style.top='auto';content.style.bottom='116px';wrap.style.background='transparent';wrap.style.backdropFilter='none';}wrap.append(content);wrap.addEventListener('click',e=>{if(e.target===wrap)closeOverlay();});stage.append(wrap);overlay=wrap;if(motion)content.animate([{opacity:0,translate:'0 16px',scale:'.98'},{opacity:1,translate:'0 0',scale:'1'}],{duration:240,easing:'cubic-bezier(.2,.8,.2,1)'});if(data.height<200)setTimeout(()=>{if(overlay===wrap)closeOverlay();},2200);return;}
 const serial=++navSerial;for(const t of timers)clearTimeout(t);timers.clear();closeOverlay();
 try{
  const original=await load(id);
  const product=orderScreens.has(id)&&products[directPurchase];
  const data=product?withPurchase(original,product):original;
  if(serial!==navSerial)return;if(current&&current!==id&&!opts.back&&!opts.replace)historyStack.push(current);
  const old=active;if(old){old.inert=true;old.setAttribute('aria-hidden','true');}const next=renderNode(data,null,'screen');next.classList.add('screen');next.style.left='0';next.style.top='0';extendScrollUnderChrome(next,data);stage.append(next);active=next;current=id;
  if(id==='931:22697'&&!photo){
   next.querySelector('[data-id="931:22718"]').setAttribute('aria-label',(demoOnly?'About Photo Upload':'Upload My Photo'));
   next.querySelector('[data-id="931:22741"]').setAttribute('aria-label','Create from Sample Photo');
  }
  if(id===SHOP)applyShopCategory(category||(opts.back?shopCategory:'All'),Boolean(category));
  if(id===EDITORIAL_CHAT||id==='931:25425')wireConversation(next,id);
  if(id==='931:25461')wireComments(next);
  history.replaceState(null,'','#screen='+encodeURIComponent(id));document.title='XIUJI · '+known.get(id).name.replace(/^\d+\s*[·/]\s*/,'');
  if(old&&motion&&!opts.instant){const duration=Math.max(140,Math.min(450,(opts.transition?.duration||.2)*1000));const fade=opts.transition?.type!=='MOVE_IN'&&opts.transition?.type!=='PUSH';next.animate(fade?[{opacity:0},{opacity:1}]:[{opacity:0,translate:'18px 0'},{opacity:1,translate:'0 0'}],{duration,easing:'cubic-bezier(.2,.7,.2,1)'});setTimeout(()=>old.remove(),duration+30);}else old?.remove();
  stage.querySelector('.boot')?.remove();
  if(resultURL&&/Pattern Result/.test(data.name))addResultTools(next);
 }catch(e){toast(e.message);}
}
function back(){if(overlay){closeOverlay();return;}navigate(historyStack.pop()||'931:22415',{back:true});}
function runActions(actions){for(const a of actions||[]){if(a.type==='BACK'){back();continue;}if(a.type==='CLOSE'){closeOverlay();continue;}if(a.type==='NODE'){if(a.navigation==='SCROLL_TO'){active.querySelector('[data-id="'+a.destinationId+'"]')?.scrollIntoView({behavior:motion?'smooth':'instant',block:'center'});continue;}navigate(a.destinationId,{overlay:a.navigation==='OVERLAY',transition:a.transition});}}}
function intercept(n){
 const actions=n.reactions?.flatMap(r=>r.actions||[])||[];
 if(n.name.startsWith('nav/bag')){navigate(bagScreen);return true;}
 if(buyButtons.has(n.id)&&products[current]){
  selectPurchase(current);navigate('931:47104');return true;
 }
 if(n.name.startsWith('nav/shop')&&current===SHOP){applyShopCategory('All',false);active.querySelector('.scroll-body').scrollTo({top:0,behavior:'smooth'});return true;}
 if(/Add to Bag/i.test(label(n))){const target=actions.find(a=>a.destinationId&&/Bag/i.test(known.get(a.destinationId)?.name||''));if(target){selectPurchase(null);bagScreen=target.destinationId;}}
 if(n.name.includes('去结算'))selectPurchase(null);
 if(actions.some(a=>a.destinationId==='931:25603')&&/^Pay\b/.test(label(n))&&!directPurchase)bagScreen='931:22649';
 if(actions.some(a=>a.destinationId==='931:25779')){openUpload();return true;}
 if(actions.some(a=>a.destinationId==='931:25802')){
  if(photo&&!(sampleMode&&current==='931:22748'))generate();else startSample();return true;
 }
 if(n.name==='按钮/保存图案 → library'&&resultURL){const a=document.createElement('a');a.href=resultURL;a.download='xiuji-embroidery.png';a.click();toast('Pattern downloaded');return true;}
 return false;
}
function addResultTools(screen){const bar=document.createElement('div');bar.className='real-result-tools';const b=document.createElement('button');b.textContent='Download pattern';b.onclick=()=>{const a=document.createElement('a');a.href=resultURL;a.download='xiuji-embroidery.png';a.click();};bar.append(b);screen.append(bar);}
function openUpload(){if(!$('#upload-dialog').open)$('#upload-dialog').showModal();$('#upload-status').textContent=demoOnly?'Try the sample photo to explore all four steps. Personal photo generation is available in the full app.':config.configured?'Ready to create from your photo.':'Use the sample to try all four steps, or connect an image service in AI Settings to generate from your own photo.';}
async function refreshConfig(){if(demoOnly)return;try{const r=await fetch('/api/config');if(r.ok)config=await r.json();$('#ai-status').textContent=config.configured?'Image service connected.':'No image service configured yet.';if(config.baseUrl)$('#ai-config').elements.baseUrl.value=config.baseUrl;if(config.model)$('#ai-config').elements.model.value=config.model;if(config.prompt)$('#ai-config').elements.prompt.value=config.prompt;}catch{$('#ai-status').textContent='Run the included local server to configure image generation.';}}
$('#photo-file').addEventListener('change',()=>{
 const f=$('#photo-file').files[0];if(!f)return;if(!['image/png','image/jpeg','image/webp'].includes(f.type)){toast('Choose a PNG, JPEG or WebP image.');return;}if(f.size>15*1024*1024){toast('Please choose an image smaller than 15 MB.');return;}photo=f;if(photoURL)URL.revokeObjectURL(photoURL);photoURL=URL.createObjectURL(f);$('#photo-preview').src=photoURL;$('#photo-preview').hidden=false;$('#photo-name').textContent=f.name;$('#generate-button').disabled=false;$('#upload-status').textContent='Photo selected. Your photo stays here until you choose Generate.';
});
function startSample(){
 if(isGenerating)return;
 sampleMode=true;resultURL='';
 $('#upload-dialog').close();
 navigate('931:25802');toast('Using the sample photo');
}
$('#sample-button').onclick=startSample;
$('#generate-button').onclick=()=>generate();
async function generate(){
 if(!photo){openUpload();return;}await refreshConfig();if(!config.configured){openUpload();$('#upload-status').textContent='Your photo is ready. Connect an image service to generate it, or choose the sample to continue now.';return;}
 if(isGenerating)return;isGenerating=true;sampleMode=false;$('#upload-dialog').close();await navigate('931:25802');
 const busy=document.createElement('div');busy.className='ai-working';busy.innerHTML='<span class="thread-spinner"></span><strong>Stitching your idea into a pattern…</strong><p>Your photo is being transformed by your connected image model. This may take a few minutes.</p><button type="button">Cancel generation</button>';active.append(busy);aborter=new AbortController();busy.querySelector('button').onclick=()=>aborter.abort();
 try{const body=new FormData();body.append('image',photo);body.append('prompt',$('#photo-prompt').value.trim()||config.prompt||'');const r=await fetch('/api/generate',{method:'POST',body,signal:aborter.signal});const response=await r.json();if(!r.ok)throw new Error(response.error||'Generation failed.');resultURL=response.image;isGenerating=false;await navigate('931:22748');toast('Your embroidery pattern is ready.');}
 catch(e){isGenerating=false;await navigate('931:25821');toast(e.name==='AbortError'?'Generation canceled.':e.message);$('#upload-status').textContent=e.name==='AbortError'?'Generation canceled. You can try again.':e.message;}
 finally{isGenerating=false;aborter=null;busy.remove();}
}
$('#ai-config').onsubmit=async e=>{e.preventDefault();const form=e.currentTarget,button=form.querySelector('button[type=submit]');button.disabled=true;try{const data=Object.fromEntries(new FormData(form));const r=await fetch('/api/config',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(data)});const response=await r.json();if(!r.ok)throw new Error(response.error||'Could not save settings.');form.elements.apiKey.value='';await refreshConfig();toast('Image service settings saved.');}catch(e){$('#ai-status').textContent=e.message;}finally{button.disabled=false;}};
for(const el of document.querySelectorAll('[data-close]'))el.onclick=()=>el.closest('dialog').close();
for(const dialog of document.querySelectorAll('dialog'))dialog.addEventListener('click',e=>{if(e.target===dialog){const r=dialog.getBoundingClientRect();if(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom)dialog.close();}});
$('#journeys-button').onclick=()=>$('#journeys-dialog').showModal();$('#ai-settings-button').onclick=()=>{refreshConfig();$('#ai-dialog').showModal();};
$('#hint-button').onclick=()=>{stage.classList.toggle('hints');$('#hint-button').setAttribute('aria-pressed',stage.classList.contains('hints'));};
$('#reset-button').onclick=()=>{historyStack.length=0;scrollState.clear();navigate('931:22415');};
for(const flow of catalog.flows){const b=document.createElement('button'),title=document.createElement('strong'),detail=document.createElement('span');title.textContent=flow.name;detail.textContent=flow.detail;b.append(title,detail);b.onclick=()=>{$('#journeys-dialog').close();navigate(flow.id);};$('#flow-list').append(b);}
$('#screen-count').textContent='('+catalog.screens.length+')';
function screenList(query=''){$('#screen-list').replaceChildren();for(const s of catalog.screens.filter(s=>!shopCategories.has(s.id)&&s.name.toLowerCase().includes(query.toLowerCase()))){const b=document.createElement('button');b.textContent=s.name;b.onclick=()=>{$('#journeys-dialog').close();navigate(s.id);};$('#screen-list').append(b);}}
$('#screen-search').oninput=e=>screenList(e.target.value);screenList();
addEventListener('keydown',e=>{if(e.key==='Escape'&&!document.querySelector('dialog[open]'))closeOverlay();if(e.altKey&&e.key==='ArrowLeft'){e.preventDefault();back();}});
addEventListener('hashchange',()=>{const id=new URLSearchParams(location.hash.slice(1)).get('screen');if(id&&id!==current&&known.has(id))navigate(id,{replace:true});});
if(demoOnly)for(const selector of ['#ai-settings-button','.upload-zone','.upload-prompt','#generate-button'])$(selector).hidden=true;
const initial=new URLSearchParams(location.hash.slice(1)).get('screen');
await navigate(known.has(initial)?initial:'931:22415',{instant:true});refreshConfig();
