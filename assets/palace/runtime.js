(()=>{
 'use strict';
 const $=id=>document.getElementById(id),content=JSON.parse($('palaceContent').textContent),stage=$('palaceStage'),host=$('palaceCanvas'),dialog=$('palaceDialog');
 let storage;try{storage=localStorage;}catch{}const book=window.ChanganPalaceState.create(content,storage);
 const townPeople=(window.CHANGAN_TOWN_CATALOG?.people||[]).filter(n=>n.world==='palace');let townActors=null,townTrack=null,townErrandEcho=null,townErrandFollowing=false;
 const world=window.ChanganPalaceWorld.layout(),physics=window.ChanganPalaceWorld.physics({...world,boxes:[...world.boxes,...townPeople.flatMap(n=>[{x:n.point[0],y:1.2,z:n.point[1],w:1.1,h:2.4,d:1.1,solid:true,kind:'town-person'},{x:n.point[0],y:.4,z:n.point[1]+1.15,w:1.08,h:.8,d:.85,solid:true,kind:'town-table'}])]}),allTargets=[...world.targets,...world.garden.targets,...townPeople.map(n=>({id:n.id,kind:'folk',title:n.name,x:n.point[0],z:n.point[1]}))],keys=new Set(),held=new Map();
 let survey=false,lastGuideAt=0,lastGuideX=Infinity,lastGuideZ=Infinity;let ready=false,started=false,disposed=false,hidden=false,raf=0,last=0,lastDraw=-Infinity,dirty=true,yaw=Math.PI,pitch=0,stickX=0,stickY=0,stickPointer=null,lookPointer=null,lookX=0,lookY=0,guide=false,near=null,noticeTimer=0,lastNearby=-Infinity,modelStats=null,renderer,scene,camera,sky,cityContext,interiors,exterior,artisans,gardenUI,leaving=false,geometry,routeMesh,ownedGeometries=[],textures=[],materials=[],batches=[],hemiLight=null,sunLight=null,seasonPoints=null;
 const palacePhases={
  morning:{name:'晨曦',sky:'6c92b0',fog:'96b1bd',sun:'#ffe0b5',sunI:1.75,hemiI:2.05,day:.68,lamp:.15,sunY:.30},
  noon:{name:'晴昼',sky:'6aa2d0',fog:'9dc2d8',sun:'#fff5e0',sunI:2.05,hemiI:2.28,day:1,lamp:0,sunY:.76},
  dusk:{name:'入夜',sky:'273240',fog:'435057',sun:'#d8c7b6',sunI:1.15,hemiI:1.50,day:.18,lamp:.85,sunY:.06},
  market:{name:'灯市',sky:'142430',fog:'172634',sun:'#c9d7e4',sunI:1.15,hemiI:1.50,day:0,lamp:1,sunY:-.18},
  quiet:{name:'夜深',sky:'0b1624',fog:'12202e',sun:'#9eb6d4',sunI:.92,hemiI:1.25,day:0,lamp:.70,sunY:-.32},
  dawn:{name:'将晓',sky:'40545d',fog:'627478',sun:'#e8ceb0',sunI:1.45,hemiI:1.78,day:.38,lamp:.38,sunY:.12}
 };
 const palaceSeasons={
  spring:{name:'春·花朝',spring:1,summer:0,autumn:0,snow:0,skyTint:'#2c4252',fogTint:'#2d4039',w:.06},
  summer:{name:'夏·荷风',spring:0,summer:1,autumn:0,snow:0,skyTint:'#123142',fogTint:'#163538',w:.08},
  autumn:{name:'秋·金桂',spring:0,summer:0,autumn:1,snow:0,skyTint:'#352f3b',fogTint:'#4a3b29',w:.13},
  winter:{name:'冬·瑞雪',spring:0,summer:0,autumn:0,snow:1,skyTint:'#4c5f74',fogTint:'#7b8ea0',w:.22}
 };
 let currentPhase='dusk',currentSeason='spring';
 const palaceEnv={day:{value:.18},lamp:{value:.85},sunY:{value:.06},spring:{value:1},summer:{value:0},autumn:{value:0},snow:{value:0},time:{value:0},camPos:{value:null}};
 function applyPalaceAtmosphere(){
  const p=palacePhases[currentPhase]||palacePhases.dusk,s=palaceSeasons[currentSeason]||palaceSeasons.spring;
  palaceEnv.day.value=p.day;palaceEnv.lamp.value=p.lamp;palaceEnv.sunY.value=p.sunY;
  palaceEnv.spring.value=s.spring;palaceEnv.summer.value=s.summer;palaceEnv.autumn.value=s.autumn;palaceEnv.snow.value=s.snow;
  const syncSel=(el,v)=>{if(!el)return;try{el.value=v;}catch{}for(const o of el.querySelectorAll('option'))o.toggleAttribute('selected',o.getAttribute('value')===v);};
  syncSel($('palaceHour'),currentPhase);
  syncSel($('palaceSeason'),currentSeason);
  if(!ready||!scene)return;
  const THREE=window.CHANGAN.THREE;
  const bg=new THREE.Color('#'+p.sky).lerp(new THREE.Color(s.skyTint),s.w*(.65+.35*p.day));
  const fg=new THREE.Color('#'+p.fog).lerp(new THREE.Color(s.fogTint),s.w*(.75+.25*p.day));
  scene.background.copy(bg);scene.fog.color.copy(fg);
  if(hemiLight)hemiLight.intensity=p.hemiI+s.snow*.18;
  if(sunLight){sunLight.color.set(p.sun);if(s.snow)sunLight.color.lerp(new THREE.Color('#e2eef8'),.25);sunLight.intensity=p.sunI+s.snow*.12;}
  sky?.setAtmosphere?.({horizonHex:bg.getHexString(),day:p.day,sunY:p.sunY,snow:s.snow,autumn:s.autumn,rain:params.get('weather')==='rain'});
  dirty=true;
 }
 function setPalacePhase(id){if(!palacePhases[id])return false;currentPhase=id;applyPalaceAtmosphere();return true;}
 function setPalaceSeason(id){if(!palaceSeasons[id])return false;currentSeason=id;applyPalaceAtmosphere();return true;}
 const removers=[],coarse=matchMedia('(pointer:coarse)').matches;let assetCancel=null,dossier=null;
 function listen(target,event,fn,options){target.addEventListener(event,fn,options);removers.push(()=>target.removeEventListener(event,fn,options));}
 const reading=()=>!!document.querySelector('dialog[open]');
 const escape=s=>String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
 function notice(text){clearTimeout(noticeTimer);$('palaceNotice').textContent=text;$('palaceNotice').hidden=false;noticeTimer=setTimeout(()=>$('palaceNotice').hidden=true,4200);}
 function clearInput(){keys.clear();held.clear();stickX=stickY=0;stickPointer=lookPointer=null;$('palaceKnob').style.transform='';last=0;}
 function leavePalace(){if(leaving)return;leaving=true;clearInput();releaseMouse();if(params.get('embedded')==='1'&&window.parent!==window){hidden=true;cancelAnimationFrame(raf);raf=0;window.parent.postMessage({type:'changan-palace-exit',version:1},location.origin);}else location.assign('./?palace-return=walk');}
 function releaseMouse(){if(document.pointerLockElement===renderer?.domElement)document.exitPointerLock?.();}
 function open(title,label,html,fromDossier=false,fromGarden=false){if(!fromDossier)dossier?.suspend();if(!fromGarden)gardenUI?.suspend();clearInput();releaseMouse();$('palaceDialogTitle').textContent=title;$('palaceDialogLabel').textContent=label;$('palaceDialogBody').innerHTML=html;if(!dialog.open)dialog.showModal();$('palaceDialogTitle').focus();dirty=true;}
 function close(){gardenUI?.suspend();dialog.close();clearInput();stage.focus();dirty=true;}
 function sourceList(sources){return '<ul class="source-list">'+sources.map(s=>'<li><a target="_blank" rel="noopener noreferrer" href="'+escape(s.url)+'">'+escape(s.title)+'</a></li>').join('')+'</ul>';}
 function character(id){return content.characters.find(p=>p.id===id);}
 function canReach(id){const t=allTargets.find(t=>t.id===id);return started&&t&&Math.hypot(physics.state.x-t.x,physics.state.z-t.z)<4.5&&physics.sight(physics.state.x,physics.state.z,t.x,t.z);}
 function objective(){if(townTrack)return townTrack;const personal=dossier?.objective();if(personal)return personal.id;const s=book.snapshot();if(s.complete)return null;const c=content.chapters[s.chapter];return c.needs.find(id=>!s.seen.includes(id))||c.person;}
 function sync(){
  const s=book.snapshot(),c=content.chapters[s.chapter],errand=window.ChanganTown?.errands?.objective(),personal=townTrack?{title:errand?.person===townTrack?errand.title:'宫中当值 · '+townPeople.find(n=>n.id===townTrack).name,text:errand?.person===townTrack?`${errand.step+1} / ${errand.total} · ${errand.text}`:'循路到案边，完成一件手上的差事。'}:dossier?.objective();$('palaceChapter').textContent=personal?personal.title:s.complete?'此卷已成 · '+content.endings[s.ending].title:String(s.chapter+1).padStart(2,'0')+' / 03 · '+c.name;
  $('palaceGoal').textContent=personal?personal.text:s.complete?'宫中的取舍已记下，可展开人物志，接下各自的托付。':s.seen.includes(c.needs[0])&&s.seen.includes(c.needs[1])?'走近'+character(c.person).name+'，听完这一议。':'先看'+c.needs.filter(id=>!s.seen.includes(id)).map(id=>content.evidence.find(e=>e.id===id).name).join('、')+'。';
  $('palaceGuide').textContent=s.complete&&!personal?'回看':guide?'收起引路':'显示引路';$('palaceGuide').setAttribute('aria-pressed',String(guide));$('palaceUntrack').hidden=!personal;
  if(!s.writable)notice('本机暂时不能保存；本页仍可继续，离开后可能无法续接。');dirty=true;lastNearby=-Infinity;updateEcho();updateGuide();
 }
 function people(){open('宫阙故人','三卷人物志 · 原创画像','<p>每位故人各有识人六问、三封手札、三站托付与灯下相约。直接读小传、对谈与接托付，无需先登录。</p><div class="people-list">'+content.characters.map(p=>'<button class="person-button" data-person="'+p.id+'"><img loading="lazy" decoding="async" width="512" height="768" src="assets/palace/'+p.portrait+'" alt="'+p.name+'的原创意象画像"><span>'+p.name+'<small>'+p.role+'</small><small class="dossier-count">六问 · 三札 · 独立托付</small></span></button>').join('')+'</div><p class="dialog-note">'+escape(content.boundary)+'</p>');}
 function biography(id){
  const p=character(id);if(!p)return '';const s=book.snapshot(),c=content.chapters[s.chapter],previous=content.chapters.findIndex(c=>c.person===id),past=book.review()[previous];
  let conversation='';
  if(c?.person===id){
   if(!canReach(id))conversation='<p>在人物卡中可以先读史料。要续这一议，请入宫走近本人，再按 E 或点交谈。</p>';
   else if(!c.needs.every(id=>s.seen.includes(id)))conversation='<p>他身旁的物证还未看全。先查看'+c.needs.filter(id=>!s.seen.includes(id)).map(id=>content.evidence.find(e=>e.id===id).name).join('、')+'，再回来相谈。</p>';
   else conversation='<p>'+escape(c.line)+'</p><div class="choices">'+c.choices.map(choice=>'<button data-choice="'+choice.id+'" data-speaker="'+p.id+'">'+escape(choice.label)+'</button>').join('')+'</div>';
  }else if(past)conversation='<p class="reply">你先前选择：'+escape(past.label)+'</p><p>'+escape(past.reply)+'</p>';
  else conversation='<p>这一议还未轮到此处。先循灯看完'+escape(content.chapters[s.chapter]?.name||'宫中旧卷')+'，再来接续。</p>';
  return '<div class="person-card"><img width="512" height="768" src="assets/palace/'+p.portrait+'" alt="'+p.name+'的原创意象画像"><div><p>'+escape(p.summary)+'</p><h3>史料中的人</h3><p>'+escape(p.history)+'</p><h3>本卷中的相逢</h3><p>'+escape(p.note)+'</p>'+sourceList(p.sources)+'</div></div><section class="dossier-main-story"><h3>宫中修缮议 · 原创</h3>'+conversation+'<p class="dialog-note">修缮议单独记在此网址本机。识人六问、手札、个人托付与相约另见上方篇目，免登录时记在本机，登录云端为可选；此处选择不增加人物关系。</p></section>';
 }
 function person(id,tab='bio'){if(!character(id))return;dossier.open(id,tab);}
 function inspect(id){const e=content.evidence.find(e=>e.id===id);if(!e||!canReach(id))return false;book.inspect(id);sync();open(e.name,e.place+' · 原创物证','<p>'+escape(e.text)+'</p><p class="dialog-note">此物为修缮故事设计，不是出土文物或历史文书的复刻。</p><button data-close>收好这一页，接着走</button>');return true;}
 function choose(personId,id){if(!canReach(personId)||!book.choose(personId,id))return false;const previous=book.review().at(-1);sync();open('这一议已记下','宫中夜话 · 原创对谈','<p class="reply">'+escape(previous.reply)+'</p>'+(book.snapshot().complete?'<button data-ending class="primary">展开结卷</button>':'<p>下一程：'+escape(content.chapters[book.snapshot().chapter].name)+'。合卷后循灯继续。</p><button data-close>合卷，接着走</button>'));return true;}
 function ending(){const s=book.snapshot();if(!s.complete)return;const e=content.endings[s.ending];open(e.title,'宫阙新卷 · 此夜的回响','<p class="complete-title">'+escape(e.title)+'</p><p>'+escape(e.text)+'</p><h3>你留下的三笔</h3>'+book.review().map(r=>'<p><span class="eyebrow">'+escape(r.chapter)+'</span><br>'+escape(r.label)+'</p>').join('')+'<button data-close>回宫中看看留下的变化</button><button data-replay>另开这一卷</button><p class="dialog-note">这是原创故事的结局，不是对真实历史事件的判定。此卷只保存在当前网址的本机，原城家书、云端手札和五卷异闻不受影响。</p>');}
 function research(){const a=content.architecture;open(a.title,'文献有据 · 形制有推定','<p>'+escape(a.intro)+'</p>'+[['文献与遗址支持',a.documented],['建筑形制的研究推定',a.inferred]].map(([title,items])=>'<section class="research-section"><h3>'+title+'</h3><ul>'+items.map(t=>'<li>'+escape(t)+'</li>').join('')+'</ul></section>').join('')+'<h3>故事仍有自己的边界</h3><p>'+escape(a.story)+'</p><h3>资料出处</h3>'+sourceList(a.sources));}
 function map(){const rooms=[['gate','承天门外','由三门道入宫，望门楼与前朝。'],['outer','承天门内','外朝庭与东西朝堂。'],['taiji','太极殿前庭','穿太极门，沿宽阔殿庭登阶观殿。'],['west','议事廊','魏徵与修缮议的第一程。'],['garden','后苑书阁','长孙皇后与衣料旧册。'],['court','两仪殿前','李世民与尚未落印的奏议。'],['rear','后寝院落','甘露殿意象与后苑廊庑。'],['pond','池苑理水','可过小桥，转闸理水，寻池上景笺。'],['ballcourt','小毬场','依风校方向，试三球步打。'],['rockery','松石径','从松石径开始访池桥与花圃。']];const svg='<svg class="palace-plan" viewBox="-155 -190 310 535" role="img" aria-label="当前可步行模型的宫图，北在上方"><rect x="-150" y="-179" width="300" height="520" fill="#243e3b" stroke="#b9a175"/><path d="M0 330V-170" stroke="#d2ba83" stroke-width="3"/>'+world.garden.areas.map(a=>'<rect x="'+(a.x-a.w/2)+'" y="'+(a.z-a.d/2)+'" width="'+a.w+'" height="'+a.d+'" fill="#516e59" stroke="#d1bc83" stroke-width="1"/>').join('')+world.buildings.map(b=>'<rect x="'+(b.x-b.w/2)+'" y="'+(b.z-b.d/2)+'" width="'+b.w+'" height="'+b.d+'" fill="'+(b.kind==='gate'?'#ad795a':'#6b837a')+'" stroke="#c3b18a" stroke-width=".6"/>').join('')+[[0,285,'承天门'],[0,222,'太极门'],[0,125,'太极殿'],[0,73,'两仪门'],[0,-44,'两仪殿'],[0,-126,'甘露殿']].map(([x,z,t])=>'<text x="'+x+'" y="'+(z+19)+'" fill="#f0ddae" text-anchor="middle" font-size="8">'+t+'</text>').join('')+'<text x="-138" y="-158" fill="#e6d6ae" font-size="11">北 ↑</text></svg>';open('长安大内 · 宫图','循中轴，入重门','<div class="palace-map-layout">'+svg+'<div class="palace-rooms">'+rooms.map(([id,title,text])=>'<article class="palace-room"><h3>'+title+'</h3><p>'+text+'</p><button data-land="'+id+'">移步此处</button></article>').join('')+'</div></div><p class="dialog-note">此图对应本作步行模型。殿名与前后秩序有文献依据；间距、间架和配殿位置为推定，非遗址实测平面。移步不会代做任务。</p><button data-research>查看营造考据</button>');}
 function surveyView(){if(!ready)return;survey=!survey;started=true;clearInput();releaseMouse();$('palaceWelcome').hidden=true;$('palaceControls').hidden=survey;$('palaceCrosshair').hidden=survey;$('palaceObjective').hidden=survey;$('palaceInteract').hidden=true;$('palacePlace').hidden=survey;$('palaceSurvey').textContent=survey?'回到步行':'观宫';if(routeMesh)routeMesh.visible=!survey&&guide;dirty=true;lastNearby=-Infinity;}
 function help(){open('宫中游玩小笺','先看物，再听人，后落款','<p>'+escape(content.intro)+'</p><ol class="palace-help"><li>从议事廊开始，可主动点「显示引路」查看短程地面标记，走近物件后按 E，或点下方提示。</li><li>每一议先看两件物证，再走近对应人物交谈。人物卡可随时阅读，作选择需要亲自走近。</li><li>桌面用 WASD 或方向键行走；点画面后鼠标可自由环顾，Esc 放开；空格跳跃。</li><li>手机左侧摇杆行走，右侧滑动环顾，右下跳跃。宫图可以直接移步各廊前。</li><li>本卷独立记在此网址本机。封存或禁用存储时，本页仍可走完，但可能不能续玩。</li></ol><h3>池苑与小毬场</h3><p>从顶栏「游苑」可找池苑理水、小毬场步打与松石寻景。按提示移步现场再玩，三项不必按顺序；它们的记录独立留在本机，不计入人物好感或修缮议。池苑小桥可实际步行穿过，两岸都能进出。</p><h3>史料与艺术边界</h3><p>'+escape(content.boundary)+'</p>'+sourceList(content.sources)+'<h3>三卷人物志</h3><p>从上方「人物志」选择故人，可读小传、答识人六问、展开三封手札、接三站个人托付，再赴灯下相约。问答与手札可随时读；接托付、记现场行动与相约须走近对应的人或物。</p><p>人物关系表示信任与理解。对谈答对每问10点，初次答错4点；重答只补差额。首次托付取舍与三站各5点，最多20点；关系封顶60。手札在10、30、60点展开，三站完成且60点后可相约。</p><p>人物志无需登录，默认可在本机续存；已连接账号时可另用云端进度。两个网址的本机记录各自保存。修缮议仍只记在此网址本机。一次只循一条个人支线，左上「暂搁支线」可接回修缮议，已记进度保留。相约可自行慢读三幕，合卷可暂别，读完确认后才入游记。</p><button data-people>展开人物图录</button>');}
 function interact(){if(near?.kind==='folk'){window.ChanganTown.open(near.id);return;}if(near?.kind==='garden'){gardenUI.enter(near.id);return;}if(near&&dossier?.interact(near.id))return;if(near?.kind==='person')person(near.id);else if(near)inspect(near.id);}
 function teleport(id){const landing=world.spawns[id]||world.garden.spawns[id];if(!ready||!landing)return false;survey=false;$('palaceSurvey').textContent='观宫';physics.place(landing);yaw=landing.yaw;pitch=0;started=true;$('palaceWelcome').hidden=true;$('palaceControls').hidden=false;$('palaceCrosshair').hidden=false;$('palaceObjective').hidden=false;close();sync();return true;}
 function visitPerson(id,page='quest'){const t=world.targets.find(t=>t.kind==='person'&&t.id===id);if(!ready||!t)return;physics.place({x:t.x,z:t.z+2.5});yaw=Math.PI;pitch=0;start();dossier.open(id,page);}
 function start(){if(!ready)return;survey=false;$('palaceSurvey').textContent='观宫';started=true;$('palaceWelcome').hidden=true;$('palaceControls').hidden=false;$('palaceCrosshair').hidden=false;$('palaceObjective').hidden=false;stage.focus();sync();notice(coarse?'左侧摇杆行走，右侧滑动环顾；前往议事廊；需要时可点「显示引路」。':'WASD 行走，点画面自由环顾；前往议事廊；需要时可点「显示引路」。');}
 function updateGardenEcho(hit){if(!ready)return;const saved=gardenUI.snapshot(),dummy=new window.CHANGAN.THREE.Object3D();for(const batch of batches){let changed=false;for(let i=0;i<batch.items.length;i++){const b=batch.items[i];if(!b.gardenTag)continue;let x=b.x,y=b.y,z=b.z;if(b.gardenTag==='ball'&&hit){x=96+hit.x;z=90-hit.z;}const visible=b.gardenTag==='lotus'?saved.water:true;dummy.position.set(x,y,z);dummy.rotation.set(b.rx||0,b.ry||0,b.rz||0);dummy.scale.set(visible?b.w:.001,visible?b.h:.001,visible?b.d:.001);dummy.updateMatrix();batch.mesh.setMatrixAt(i,dummy.matrix);changed=true;}if(changed)batch.mesh.instanceMatrix.needsUpdate=true;}dirty=true;}
 function updateNearby(now){if(now-lastNearby<130)return;lastNearby=now;near=null;const place=world.buildings.filter(b=>b.kind==='hall'||b.kind==='gate').reduce((a,b)=>Math.hypot(physics.state.x-b.x,physics.state.z-b.z)<Math.hypot(physics.state.x-a.x,physics.state.z-a.z)?b:a);const area=world.garden.areas.find(a=>Math.abs(physics.state.x-a.x)<a.w/2&&Math.abs(physics.state.z-a.z)<a.d/2);$('palacePlace').textContent=area?.title||place.title;$('palacePlace').hidden=!started||survey;if(!started||survey||reading()){$('palaceInteract').hidden=true;return;}let best=Infinity;for(const t of allTargets){const dx=t.x-physics.state.x,dz=t.z-physics.state.z,d=Math.hypot(dx,dz);if(d>4.5||d<.01||(dx*Math.sin(yaw)+dz*Math.cos(yaw))/d<.05||!physics.sight(physics.state.x,physics.state.z,t.x,t.z))continue;if(d<best){near=t;best=d;}}
  $('palaceInteract').hidden=!near;if(near){const personal=dossier?.objective();$('palaceInteract').textContent=(personal?.id===near.id?personal.action:near.kind==='folk'?'交谈 · '+near.title:near.kind==='garden'?'游玩 · '+near.title:near.kind==='person'?'交谈 · '+character(near.id).name:'查看 · '+content.evidence.find(e=>e.id===near.id).name)+(coarse?'':' · E');}
 }
 function updateEcho(){if(!ready)return;const s=book.snapshot(),dummy=new window.CHANGAN.THREE.Object3D();for(const batch of batches){if(batch.color!=='lamp'&&!batch.items.some(b=>b.echo))continue;for(let i=0;i<batch.items.length;i++){const b=batch.items[i],dim=b.echo?!(s.complete&&(b.echo==='seal'?s.ending!=='dawn':b.echo===s.ending)):batch.color==='lamp'&&s.ending==='lantern'&&b.x>20;dummy.position.set(b.x,b.y,b.z);dummy.rotation.set(b.rx||0,b.ry||0,b.rz||0);dummy.scale.set(dim?.001:b.w,dim?.001:b.h,dim?.001:b.d);dummy.updateMatrix();batch.mesh.setMatrixAt(i,dummy.matrix);}batch.mesh.instanceMatrix.needsUpdate=true;}}
 function updateGuide(){if(!ready)return;routeMesh.visible=guide&&!survey&&!!objective();const target=allTargets.find(t=>t.id===objective());if(!target){routeMesh.count=0;return;}const p=physics.state,points=window.ChanganPalaceWorld.route(world,physics,[p.x,p.z],[target.x,target.z+2.5]);lastGuideX=p.x;lastGuideZ=p.z;const THREE=window.CHANGAN.THREE,dummy=new THREE.Object3D();let index=0;for(let i=1;i<points.length&&index<512;i++){const a=points[i-1],b=points[i],d=Math.hypot(b[0]-a[0],b[1]-a[1]);for(let n=.4;n<=d&&index<512;n+=2.5){const x=a[0]+(b[0]-a[0])*n/d,z=a[1]+(b[1]-a[1])*n/d;dummy.position.set(x,physics.groundAt(x,z)+.07,z);dummy.scale.set(.12,.025,.48);dummy.updateMatrix();routeMesh.setMatrixAt(index++,dummy.matrix);}}routeMesh.count=index;routeMesh.instanceMatrix.needsUpdate=true;}
 function framePalace(){const THREE=window.CHANGAN.THREE,center=new THREE.Vector3(0,4,83),direction=new THREE.Vector3(292,240,357).normalize(),right=new THREE.Vector3(direction.z,0,-direction.x).normalize(),up=direction.clone().cross(right).normalize(),tan=Math.tan(camera.fov*Math.PI/360);let distance=0;for(const x of[world.bounds.minX,world.bounds.maxX])for(const z of[world.bounds.minZ,world.bounds.maxZ])for(const y of[0,32]){const point=new THREE.Vector3(x,y,z).sub(center),toward=point.dot(direction);distance=Math.max(distance,toward+Math.abs(point.dot(right))/(tan*camera.aspect)*1.12,toward+Math.abs(point.dot(up))/tan*1.12);}camera.position.copy(center).addScaledVector(direction,distance);camera.lookAt(center);camera.near=Math.max(1,distance/100);camera.far=distance+1000;camera.updateProjectionMatrix();scene.fog.near=distance+100;scene.fog.far=distance+1200;}
 function animate(now){window.ChanganTown?.sample(now);raf=0;if(disposed||hidden)return;const dt=last?Math.min(.1,(now-last)/1000):0;last=now;let moving=false;
  if(ready&&started&&!survey&&!reading()){let forward=(keys.has('KeyW')||keys.has('ArrowUp')?1:0)-(keys.has('KeyS')||keys.has('ArrowDown')?1:0)-stickY,right=(keys.has('KeyD')||keys.has('ArrowRight')?1:0)-(keys.has('KeyA')||keys.has('ArrowLeft')?1:0)+stickX;for(const action of held.values()){forward+=action==='forward'?1:action==='back'?-1:0;right+=action==='right'?1:action==='left'?-1:0;}const length=Math.max(1,Math.hypot(forward,right));forward/=length;right/=length;const v=window.ChanganPalaceWorld.direction(yaw,forward,right),oldY=physics.state.y;const speed=keys.has('ShiftLeft')||keys.has('ShiftRight')?14:10.5;physics.tick(dt,v.x*speed,v.z*speed);if(physics.state.z>330&&Math.abs(physics.state.x)<14&&v.z>.1){leavePalace();return;}moving=!!(forward||right||!physics.state.grounded||oldY!==physics.state.y);if(moving)dirty=true;updateNearby(now);if(now-lastGuideAt>900&&Math.hypot(physics.state.x-lastGuideX,physics.state.z-lastGuideZ)>10){lastGuideAt=now;updateGuide();}}
  if(ready&&dirty&&now-lastDraw>(coarse?33:16)){
   if(started&&!survey){const p=physics.state,cp=Math.cos(pitch);camera.position.set(p.x,p.y+1.62,p.z);camera.lookAt(p.x+Math.sin(yaw)*cp,p.y+1.62+Math.sin(pitch),p.z+Math.cos(yaw)*cp);if(camera.far!==1100||camera.near!==.12){camera.near=.12;camera.far=1100;camera.updateProjectionMatrix();}scene.fog.near=340;scene.fog.far=900;}else framePalace();
   palaceEnv.time.value=now/1000;if(palaceEnv.camPos.value)palaceEnv.camPos.value.copy(camera.position);
   sky?.update(camera);renderer.render(scene,camera);dirty=false;lastDraw=now;
  }
  raf=requestAnimationFrame(animate);
 }
 function schedule(){if(!raf&&!disposed&&!hidden)raf=requestAnimationFrame(animate);}
 function resize(){if(!ready)return;const w=Math.max(1,host.clientWidth),h=Math.max(1,host.clientHeight),ratio=Math.min(devicePixelRatio||1,coarse?1:1.4,Math.sqrt(900000/(w*h)));renderer.setPixelRatio(ratio);renderer.setSize(w,h,false);camera.aspect=w/h;camera.updateProjectionMatrix();dirty=true;}
 async function build(){
  try{
   await new Promise((resolve,reject)=>{const s=document.createElement('script');let settled=false;const finish=error=>{if(settled)return;settled=true;clearTimeout(timer);assetCancel=null;s.onload=s.onerror=null;if(error){s.remove();reject(error);}else resolve();},timer=setTimeout(()=>finish(Error('Palace renderer download timed out')),120000);assetCancel=()=>finish(Error('Palace left before download'));s.src='assets/changan-browser.js';s.onload=()=>finish();s.onerror=()=>finish(Error('Palace renderer unavailable'));document.head.append(s);});
   if(disposed)return;const THREE=window.CHANGAN?.THREE||globalThis.CHANGAN.THREE;window.CHANGAN={...(window.CHANGAN||globalThis.CHANGAN),THREE};
   renderer=new THREE.WebGLRenderer({antialias:!coarse,alpha:false,powerPreference:'low-power'});renderer.outputColorSpace=THREE.SRGBColorSpace;renderer.toneMapping=THREE.ACESFilmicToneMapping;renderer.toneMappingExposure=1.0;host.append(renderer.domElement);scene=new THREE.Scene();scene.background=new THREE.Color('#172634');scene.fog=new THREE.Fog('#172634',340,900);sky=window.ChanganPalaceSky.create(THREE,params.get('sky'),params.get('weather')==='rain');scene.add(sky.mesh);camera=new THREE.PerspectiveCamera(57,1,.12,1100);hemiLight=new THREE.HemisphereLight('#a9bdd2','#584c43',1.5);scene.add(hemiLight);sunLight=new THREE.DirectionalLight('#c9d7e4',1.15);sunLight.position.set(-30,70,40);scene.add(sunLight);palaceEnv.camPos.value=new THREE.Vector3();geometry=new THREE.BoxGeometry(1,1,1);ownedGeometries.push(geometry);const cylinder=new THREE.CylinderGeometry(.5,.5,1,10),ballGeometry=new THREE.SphereGeometry(.5,10,7);const gardenRock=new THREE.DodecahedronGeometry(.5,0);gardenRock.computeBoundingBox();const rb=gardenRock.boundingBox,rs=new THREE.Vector3();rb.getSize(rs);const rc=new THREE.Vector3();rb.getCenter(rc);gardenRock.translate(-rc.x,-rc.y,-rc.z);gardenRock.scale(1/rs.x,1/rs.y,1/rs.z);ownedGeometries.push(cylinder,ballGeometry,gardenRock);const roofGeometries=new Map();const turnedColumn=new THREE.LatheGeometry([new THREE.Vector2(.49,-.5),new THREE.Vector2(.5,-.43),new THREE.Vector2(.5,-.30),new THREE.Vector2(.47,.2),new THREE.Vector2(.43,.5)],12),columnBase=new THREE.LatheGeometry([new THREE.Vector2(.5,-.5),new THREE.Vector2(.5,-.30),new THREE.Vector2(.43,-.12),new THREE.Vector2(.38,.28),new THREE.Vector2(.30,.5)],12),ring=new THREE.TorusGeometry(.38,.085,5,16);
   const lotusGeo=new THREE.BufferGeometry();{const lp=[];for(let layer=0;layer<2;layer++){const cnt=layer?6:8,rOut=layer?.36:.5,yTop=layer?.48:.34;for(let j=0;j<cnt;j++){const a=j*Math.PI*2/cnt+layer*.35,a0=a-.36,a1=a+.36;lp.push(0,-.42,0,Math.cos(a0)*rOut*.65,0,Math.sin(a0)*rOut*.65,Math.cos(a)*rOut,yTop,Math.sin(a)*rOut,0,-.42,0,Math.cos(a)*rOut,yTop,Math.sin(a)*rOut,Math.cos(a1)*rOut*.65,0,Math.sin(a1)*rOut*.65);}}lotusGeo.setAttribute('position',new THREE.Float32BufferAttribute(lp,3));lotusGeo.computeVertexNormals();}
   ownedGeometries.push(turnedColumn,columnBase,ring,lotusGeo);
   const colors={ground:'#5f574d',earth:'#ffffff',paving:'#ffffff',path:'#bac0c4',signwood:'#312116',cream:'#c8bda6',ceiling:'#6c513c',foundation:'#696c6b',resTile:'#424e56',window:'#c48145',plaster:'#c7ad88',joint:'#6c7368',wall:'#ae6044',tile:'#515f63',upperTile:'#344f50',ridge:'#58666f',wood:'#564137',stone:'#899297',red:'#ad3624',gold:'#dca85b',lattice:'#9e8361',leaf:'#324d42',water:'#264d56',paper:'#dbcfaa',ink:'#30383b',silk:'#b8bba4',screen:'#684d3f',skin:'#c7a17e',purple:'#605169',teal:'#426e65',ochre:'#b08c47',lamp:'#f2d7a0',lotusLeaf:'#526f53',lotusFlower:'#c1ae9f',ball:'#cbb68a',rock:'#6f7972',earthBed:'#6e5f47'};
   function paintPalace(mat,isRoof=false){
    mat.onBeforeCompile=shader=>{
     shader.uniforms.dayFactor=palaceEnv.day;shader.uniforms.lampFactor=palaceEnv.lamp;shader.uniforms.seasonSnow=palaceEnv.snow;
     shader.vertexShader='varying vec3 courtP;varying vec3 courtN;\n'+shader.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\n courtP=(instanceMatrix*vec4(position,1.)).xyz;courtN=normalize(mat3(instanceMatrix)*normal);');
     shader.fragmentShader='uniform float dayFactor,lampFactor,seasonSnow;varying vec3 courtP;varying vec3 courtN;\n'+shader.fragmentShader.replace('#include <opaque_fragment>',`
      float a=abs(courtP.x),z=courtP.z;
      float gateZ=abs(z-285.)<abs(z-222.)?285.:222.;
      float h=gateZ==285.?8.87:4.87;
      float dx=abs(a-7.);
      if(gateZ==285.&&a>17.23&&a<31.69)dx=abs(mod(a-17.23,4.82)-2.41);
      float glow=exp(-.15*dot(vec3(dx,courtP.y-h,abs(z-gateZ)-7.31),vec3(dx,courtP.y-h,abs(z-gateZ)-7.31)))*lampFactor;
      float heightShade=mix(.6,1.,smoothstep(0.,3.,courtP.y));
      float fibres=fract(52.982*fract(dot(gl_FragCoord.xy,vec2(.06711,.005837))));
      vec3 toneTint=mix(vec3(.88,.92,1.1),vec3(1.04,1.03,1.0),dayFactor);
      outgoingLight*=heightShade*(.953+.094*fibres)*toneTint;
      outgoingLight+=glow*(diffuseColor.rgb*vec3(1.66,.68,.24)+vec3(.043,.017,.004));
      ${isRoof?`if(seasonSnow>.01){float up=smoothstep(.42,.82,abs(courtN.y));vec3 sc=mix(vec3(.58,.66,.78),vec3(.92,.95,.99),dayFactor);outgoingLight=mix(outgoingLight,sc,seasonSnow*up*.74);}`:''}
      #include <opaque_fragment>`);
    };
   }
   const glow={lamp:1.32,window:.64,gold:.26,red:.12,wall:.065,lotusFlower:.22};
   const groups=new Map();for(const b of world.boxes){if(b.shape==='earth'||b.shape==='paving'||b.replaced)continue;const key=b.color+':'+b.shape+(['hip','gable','earth','paving'].includes(b.shape)?':'+b.w+':'+b.h+':'+b.d:'');if(!groups.has(key))groups.set(key,[]);groups.get(key).push(b);}const dummy=new THREE.Object3D();
   let built=0;for(const[key,items]of groups){if(disposed)return;const first=items[0],color=first.color;let meshGeometry=first.shape==='column'?turnedColumn:first.shape==='base'?columnBase:first.shape==='ring'?ring:first.shape==='lotus'?lotusGeo:first.shape==='round'?cylinder:first.shape==='ball'?ballGeometry:first.shape==='garden-rock'?gardenRock:geometry;
    if(first.shape==='hip'||first.shape==='gable'){if(!roofGeometries.has(key)){const r=window.ChanganPalaceWorld.roofMesh(first),g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(r.vertices,3));g.setAttribute('color',new THREE.Float32BufferAttribute(r.colors,3));g.computeVertexNormals();roofGeometries.set(key,g);ownedGeometries.push(g);}meshGeometry=roofGeometries.get(key);}
    const roof=first.shape==='hip'||first.shape==='gable';const material=new THREE.MeshLambertMaterial({color:colors[color],vertexColors:roof,...(roof||first.shape==='lotus'?{side:THREE.DoubleSide}:{}),...(glow[color]?{emissive:colors[color],emissiveIntensity:glow[color]}:{})});
    if(color==='water'){
     material.onBeforeCompile=shader=>{
      shader.vertexShader='varying vec3 wp;\n'+shader.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\n wp=(instanceMatrix*vec4(position,1.)).xyz;');
      shader.fragmentShader='varying vec3 wp;\n'+shader.fragmentShader.replace('#include <opaque_fragment>',`
       float w1=sin(wp.x*.95+sin(wp.z*.85)*1.6);
       float w2=sin(wp.z*2.15-wp.x*.72+cos(wp.x*1.15)*1.3);
       float w3=sin((wp.x*1.7+wp.z*3.4)+w1*1.4);
       float w=w1*.45+w2*.35+w3*.2;
       float sheen=smoothstep(.58,.96,w);
       outgoingLight=mix(vec3(.012,.042,.058),vec3(.032,.088,.105),.48+.36*w)+vec3(.09,.13,.15)*sheen*.42;
       float bridgeGlow=exp(-.065*pow(wp.z+126.,2.));
       float lanternGlow=exp(-.04*(pow(abs(wp.x+46.)-5.,2.)+pow(wp.z+126.,2.)))+exp(-.04*(pow(abs(wp.x+46.)-15.,2.)+pow(wp.z+126.,2.)));
       outgoingLight+=vec3(.32,.17,.05)*(bridgeGlow*.22+lanternGlow*.65)*(.72+.28*w);
       #include <opaque_fragment>`);
     };
    }else paintPalace(material,roof);materials.push(material);const mesh=new THREE.InstancedMesh(meshGeometry,material,items.length);mesh.name='palace-'+key;for(let i=0;i<items.length;i++){const b=items[i];dummy.position.set(b.x,b.y,b.z);dummy.rotation.set(b.rx||0,b.ry||0,b.rz||0);dummy.scale.set(b.w,b.h,b.d);dummy.updateMatrix();mesh.setMatrixAt(i,dummy.matrix);}mesh.instanceMatrix.needsUpdate=true;scene.add(mesh);batches.push({mesh,color,items});if(++built%8===0)await new Promise(resolve=>setTimeout(resolve,0));}
   const routeMaterial=new THREE.MeshBasicMaterial({color:'#aab9b9',transparent:true,opacity:.42,depthWrite:false});materials.push(routeMaterial);routeMesh=new THREE.InstancedMesh(geometry,routeMaterial,512);routeMesh.count=0;routeMesh.frustumCulled=false;scene.add(routeMesh);
   exterior=window.ChanganPalaceGarden.surfaces(THREE,palaceEnv);scene.add(exterior.mesh);
   interiors=window.ChanganPalaceInteriors.create(THREE,world);scene.add(interiors.group);
   cityContext=window.ChanganPalaceCity.create(THREE);scene.add(cityContext.group);
   // Single lightweight seasonal particle batch for palace grounds (Points, never blocks plaque raycasts).
   {
    const cnt=320,pp=new Float32Array(cnt*3),ps=new Float32Array(cnt*3);
    const rnd=i=>{const n=Math.sin(i*12.9898+78.233)*43758.5453;return n-Math.floor(n);};
    for(let i=0;i<cnt;i++){pp[i*3]=(rnd(i*3+1)-.5)*56;pp[i*3+1]=rnd(i*3+2)*22;pp[i*3+2]=(rnd(i*3+3)-.5)*56;ps[i*3]=rnd(i*5+1);ps[i*3+1]=rnd(i*5+2);ps[i*3+2]=rnd(i*5+3);}
    const pg=new THREE.BufferGeometry();pg.setAttribute('position',new THREE.BufferAttribute(pp,3));pg.setAttribute('aSeed',new THREE.BufferAttribute(ps,3));ownedGeometries.push(pg);
    const pm=new THREE.ShaderMaterial({transparent:true,depthWrite:false,uniforms:{time:palaceEnv.time,dayFactor:palaceEnv.day,spring:palaceEnv.spring,summer:palaceEnv.summer,autumn:palaceEnv.autumn,snow:palaceEnv.snow,camPos:palaceEnv.camPos},
     vertexShader:`attribute vec3 aSeed;uniform float time,dayFactor,spring,summer,autumn,snow;uniform vec3 camPos;varying vec3 vCol;varying float vAlpha;
     void main(){
      float fs=spring*1.25+summer*(-.3)+autumn*1.55+snow*2.2;
      float sw=spring*2.0+summer*1.4+autumn*2.4+snow*1.3;
      vec3 p=position;p.y=mod(p.y-time*fs+aSeed.x*22.,22.);p.x+=sin(time*(.7+aSeed.y)+aSeed.z*6.283)*sw;p.z+=cos(time*(.6+aSeed.z)+aSeed.x*6.283)*sw*.75;
      vec3 rel=mod(p-camPos+vec3(28.,0.,28.),vec3(56.,22.,56.))-vec3(28.,0.,28.);
      vec3 wp=vec3(camPos.x+rel.x,max(.8,camPos.y-3.+rel.y),camPos.z+rel.z);
      vec4 mv=modelViewMatrix*vec4(wp,1.);gl_Position=projectionMatrix*mv;
      gl_PointSize=clamp((spring*5.2+summer*6.0+autumn*5.8+snow*5.4)*(22./max(2.,-mv.z)),2.,9.);
      vCol=mix(vec3(1.,.78,.84),vec3(1.,.93,.95),aSeed.x)*spring+vec3(.78,1.,.48)*summer+mix(vec3(.96,.68,.20),vec3(.84,.28,.16),aSeed.y)*autumn+vec3(.93,.97,1.)*snow;
      float aSum=summer*(1.-smoothstep(.12,.55,dayFactor))*(.45+.55*sin(time*3.+aSeed.x*12.56))*.8;
      vAlpha=(spring*.7+aSum+autumn*.78+snow*.88)*smoothstep(1.,4.,-mv.z)*(1.-smoothstep(20.,30.,-mv.z));
     }`,
     fragmentShader:`varying vec3 vCol;varying float vAlpha;
     void main(){
      float d=length(gl_PointCoord-.5);
      if(d>.5||vAlpha<.01)discard;
      gl_FragColor=vec4(vCol,(1.-smoothstep(.18,.5,d))*vAlpha);
      #include <colorspace_fragment>
     }`
    });materials.push(pm);seasonPoints=new THREE.Points(pg,pm);seasonPoints.name='palace-season-particles';seasonPoints.frustumCulled=false;scene.add(seasonPoints);
   }
   // Raised lettering is real gold geometry; no image request or UV face can erase it.
   const signGeometry=window.ChanganPalaceLettering.geometry(THREE,world.signs);ownedGeometries.push(signGeometry);const signMaterial=new THREE.MeshBasicMaterial({color:'#edcc80',side:THREE.DoubleSide,toneMapped:false,polygonOffset:true,polygonOffsetFactor:-2,polygonOffsetUnits:-2});materials.push(signMaterial);const signMesh=new THREE.Mesh(signGeometry,signMaterial);signMesh.name='mounted-traditional-plaques';signMesh.userData.traditionalText=world.signs.map(s=>s.text);scene.add(signMesh);
   if(window.ChanganTown&&window.ChanganTownModels){townActors=window.ChanganTownModels.people(THREE,scene,townPeople,(x,z)=>physics.groundAt(x,z),()=>window.ChanganTown.snapshot());
   townActors.group.visible=false;
   townErrandEcho=window.ChanganErrandScene?.create(THREE,scene,'palace',townPeople,(x,z)=>physics.groundAt(x,z),()=>window.ChanganTown.errands?.snapshot());
   window.ChanganTown.attach({world:'palace',crossWorld(world){if(world==='city')leavePalace();},active:()=>started&&!survey&&!hidden&&!reading(),near:id=>canReach(id),distance:id=>{const n=townPeople.find(n=>n.id===id);return Math.hypot(physics.state.x-n.point[0],physics.state.z-n.point[1]);},go(id){if(!townPeople.some(n=>n.id===id))return;if(!started)start();clearInput();townTrack=id;townErrandFollowing=window.ChanganTown.errands?.objective()?.person===id;guide=true;sync();notice('循引路找到'+townPeople.find(n=>n.id===id).name+'；走到本人案边再动手。');}});
   listen(window,'changan-errands-progress',()=>{townErrandEcho?.refresh();if(townErrandFollowing){const o=window.ChanganTown.errands?.objective();if(o?.world==='palace')townTrack=o.person;else{townTrack=null;townErrandFollowing=false;guide=false;}}dirty=true;sync();});listen(window,'changan-town-progress',()=>{townActors.refresh();dirty=true;});listen(document.getElementById('townDialog'),'close',()=>{clearInput();dirty=true;});}
   if(window.ChanganPalaceInteriors?.artisans){artisans=window.ChanganPalaceInteriors.artisans(THREE,world,townPeople,(x,z)=>physics.groundAt(x,z),palaceEnv);scene.add(artisans.mesh);}
   ready=true;modelStats={boxes:world.boxes.length,solidBoxes:world.boxes.filter(b=>b.solid).length,batches:batches.length+1+cityContext.batches+interiors.batches+exterior.batches+(artisans?artisans.batches:0)+(seasonPoints?1:0),exteriorImages:false,gardenPlaces:world.garden.areas.length,interiorHalls:interiors.specs.length,floorTiles:interiors.tiles,wovenMats:interiors.mats,cityVistaQuads:cityContext.quads,cityExcerptLoaded:true,characters:3,town:townActors?.summary(),errands:townErrandEcho?.summary(),buildings:world.buildings.length,roofs:world.boxes.filter(b=>b.kind==='roof').length,styles:[...new Set(world.halls.map(h=>h.style))],fixedPlaques:world.signs.length,plaqueLetterTriangles:signGeometry.attributes.position.count/3,sky:'procedural-night',roadsideLampPoles:0,spatialCells:physics.spatialCells,pointLights:0,cityModelDownloaded:false};applyPalaceAtmosphere();resize();sync();updateGardenEcho();$('palaceSurvey').disabled=false;$('palaceBegin').disabled=false;$('palaceBegin').textContent=book.snapshot().seen.length?'接着这页奏议':'提灯入宫';$('palaceStatus').textContent='重门、朝庭与廊庑已展开；可点「观宫」先览全貌。';schedule();if(character(params.get('visit')))visitPerson(params.get('visit'),params.get('page')||'quest');else if(params.get('embedded')==='1'){physics.place({x:0,z:301});start();}if(params.get('embedded')==='1'&&window.parent!==window)window.parent.postMessage({type:'changan-palace-ready',version:1},location.origin);
   listen(renderer.domElement,'webglcontextlost',e=>{e.preventDefault();hidden=true;clearInput();cancelAnimationFrame(raf);raf=0;$('palaceWelcome').hidden=false;$('palaceBegin').disabled=true;$('palaceStatus').textContent='画面暂时歇下，已记下的奏议仍在。可重新展开，或先读人物史料。';$('palaceRetry').hidden=false;});
   listen(renderer.domElement,'pointerdown',e=>{if(!started||survey||reading())return;lookPointer=e.pointerId;lookX=e.clientX;lookY=e.clientY;if(e.pointerType==='mouse'&&renderer.domElement.requestPointerLock){try{const p=renderer.domElement.requestPointerLock();p?.catch?.(()=>notice('可按住画面环顾；空格跳跃，E 查看。'));}catch{notice('可按住画面环顾；空格跳跃，E 查看。');}}else renderer.domElement.setPointerCapture?.(e.pointerId);});
   listen(renderer.domElement,'pointermove',e=>{if(!started||survey||reading())return;let dx=0,dy=0;if(document.pointerLockElement===renderer.domElement){dx=e.movementX;dy=e.movementY;}else if(lookPointer===e.pointerId){dx=e.clientX-lookX;dy=e.clientY-lookY;lookX=e.clientX;lookY=e.clientY;}else return;yaw-=dx*.0034;pitch=Math.max(-1.35,Math.min(1.35,pitch-dy*.003));dirty=true;lastNearby=-Infinity;});
   for(const event of['pointerup','pointercancel','lostpointercapture'])listen(renderer.domElement,event,e=>{if(e.pointerId===lookPointer)lookPointer=null;});
  }catch(error){if(disposed)return;console.error(error);$('palaceStatus').textContent='宫阙画面暂未展开，可重试，或先阅读人物与史料。';$('palaceRetry').hidden=false;$('palaceBegin').disabled=true;}
 }
 dossier=window.ChanganPalaceDossier?.create({content,dialog,open:(title,label,html)=>open(title,label,html,true),close,notice,canReach,biography,listen,onChange:sync,onFollow:()=>{if(!ready){notice('宫阙画面还在展开，可先读人物志；画面就绪后再循灯。');return false;}if(!started)start();return true;}})||{open(id){const p=character(id);if(p)open(p.name,p.role,biography(id)+'<p class="dialog-note">人物志暂未下载完整，重新打开页面可重试；小传与宫中修缮议仍可继续。</p>',true);},objective:()=>null,interact:()=>false,stop(){},suspend(){},dispose(){},snapshot:()=>({unavailable:true})};
 gardenUI=window.ChanganPalaceGarden.createUI({storage,open:(title,label,html)=>open(title,label,html,false,true),close,canReach,go:teleport,listen,dialog,onChange:updateGardenEcho});
 listen($('palaceGarden'),'click',()=>gardenUI.catalog());
 if($('palaceHour'))listen($('palaceHour'),'change',e=>setPalacePhase(e.target.value));
 if($('palaceSeason'))listen($('palaceSeason'),'change',e=>setPalaceSeason(e.target.value));
 listen(document.querySelector('.palace-header .back'),'click',e=>{e.preventDefault();leavePalace();});listen($('palaceSurvey'),'click',surveyView);listen($('palaceResearch'),'click',research);listen($('palaceBegin'),'click',start);listen($('palaceRetry'),'click',()=>location.reload());listen($('palaceRead'),'click',people);listen($('palacePeople'),'click',people);listen($('palaceMap'),'click',map);listen($('palaceHelp'),'click',help);listen($('palaceDialogClose'),'click',close);listen($('palaceInteract'),'click',interact);listen($('palaceUntrack'),'click',()=>{townTrack=null;townErrandFollowing=false;guide=false;dossier.stop();sync();notice('个人托付已暂搁，云端进度保留；继续宫中修缮议。');});listen($('palaceGuide'),'click',()=>{if(book.snapshot().complete&&!dossier.objective()&&!townTrack)ending();else{guide=!guide;sync();}});
 function jumpFromControl(){if(started&&!reading()){physics.jump();dirty=true;}}
 listen($('palaceJump'),'pointerdown',event=>{
  if(event.pointerType!=='touch')return;
  event.preventDefault();jumpFromControl();
 });
 listen($('palaceJump'),'click',event=>{
  if(event?.pointerType!=='touch'&&!event?.sourceCapabilities?.firesTouchEvents)jumpFromControl();
 });
 listen(dialog,'close',()=>{if(dialog.open)return;gardenUI.suspend();clearInput();dirty=true;});listen(dialog,'click',e=>{const b=e.target.closest('button');if(!b)return;if(b.hasAttribute('data-research'))research();else if(b.dataset.person)person(b.dataset.person);else if(b.dataset.choice)choose(b.dataset.speaker,b.dataset.choice);else if(b.dataset.land)teleport(b.dataset.land);else if(b.hasAttribute('data-close'))close();else if(b.hasAttribute('data-people'))people();else if(b.hasAttribute('data-ending'))ending();else if(b.hasAttribute('data-replay'))open('另开这一卷','只重游本卷','<p>重新走一遍宫中的取舍？本卷物证与选择会从头记起。原城家书、人物缘分与异闻记录保留。</p><button data-confirm-replay>另开本卷</button><button data-close>先留着这一夜</button>');else if(b.hasAttribute('data-confirm-replay')){book.replay();teleport('gate');notice('这一卷重新展开，原城记录保留。');}});
 listen(window,'changan-play-store-open',()=>{clearInput();releaseMouse();});
 listen(window,'keydown',e=>{if(!started||survey||reading()||hidden||e.ctrlKey||e.metaKey||e.altKey)return;if(e.code==='Space'&&['BUTTON','A','INPUT','TEXTAREA'].includes(e.target?.tagName))return;if(['KeyW','KeyA','KeyS','KeyD','ArrowUp','ArrowDown','ArrowLeft','ArrowRight','ShiftLeft','ShiftRight'].includes(e.code)){e.preventDefault();keys.add(e.code);}else if(e.code==='Space'){e.preventDefault();if(!e.repeat)physics.jump();dirty=true;}else if(e.code==='KeyE'&&!e.repeat){e.preventDefault();interact();}});
 listen(window,'keyup',e=>keys.delete(e.code));listen(window,'blur',clearInput);listen(window,'resize',resize);listen(document,'pointerlockchange',()=>{if(document.pointerLockElement!==renderer?.domElement)clearInput();});
 const stick=$('palaceStick');listen(stick,'pointerdown',e=>{if(stickPointer!==null)return;stickPointer=e.pointerId;stick.setPointerCapture?.(e.pointerId);moveStick(e);});function moveStick(e){if(e.pointerId!==stickPointer)return;const r=stick.getBoundingClientRect(),dx=e.clientX-r.left-r.width/2,dy=e.clientY-r.top-r.height/2,scale=Math.min(1,33/Math.max(1,Math.hypot(dx,dy)));stickX=dx*scale/33;stickY=dy*scale/33;$('palaceKnob').style.transform='translate('+dx*scale+'px,'+dy*scale+'px)';}
 listen(stick,'pointermove',moveStick);for(const type of['pointerup','pointercancel','lostpointercapture'])listen(stick,type,e=>{if(e.pointerId===stickPointer){stickPointer=null;stickX=stickY=0;$('palaceKnob').style.transform='';}});
 for(const b of document.querySelectorAll('[data-palace-move]')){listen(b,'pointerdown',e=>{b.setPointerCapture?.(e.pointerId);held.set(e.pointerId,b.dataset.palaceMove);});for(const type of['pointerup','pointercancel','lostpointercapture'])listen(b,type,e=>held.delete(e.pointerId));}
 listen(document,'visibilitychange',()=>{hidden=document.hidden;clearInput();if(hidden){cancelAnimationFrame(raf);raf=0;}else{dirty=true;schedule();}});
 listen(window,'pagehide',e=>{hidden=true;clearInput();releaseMouse();cancelAnimationFrame(raf);raf=0;if(!e.persisted)dispose();});listen(window,'pageshow',e=>{if(e.persisted){hidden=document.hidden;last=0;dirty=true;schedule();}});
 function dispose(){if(disposed)return;disposed=true;townActors?.dispose();townErrandEcho?.dispose();window.ChanganTown?.dispose();dossier?.dispose();gardenUI?.dispose();assetCancel?.();cancelAnimationFrame(raf);clearTimeout(noticeTimer);clearInput();releaseMouse();for(const remove of removers)remove();for(const batch of batches)batch.mesh.dispose();routeMesh?.dispose();for(const t of textures)t.dispose();for(const m of materials)m.dispose();for(const g of ownedGeometries)g.dispose();sky?.dispose();cityContext?.dispose();interiors?.dispose();exterior?.dispose();artisans?.dispose();scene?.clear();renderer?.dispose();renderer?.domElement.remove();}
 window.ChanganPalace={start,openPerson:person,openPeople:people,openMap:map,setPhase:setPalacePhase,setSeason:setPalaceSeason,snapshot:()=>({ready,started,survey,disposed,atmosphere:{phase:currentPhase,season:currentSeason},player:{...physics.state,yaw,pitch},progress:book.snapshot(),dossier:dossier.snapshot(),garden:gardenUI.snapshot(),scene:modelStats}),dispose};
 const params=new URLSearchParams(location.search),requested=params.get('person');if(palacePhases[params.get('phase')])currentPhase=params.get('phase');if(palaceSeasons[params.get('season')])currentSeason=params.get('season');if(character(requested))person(requested,params.get('page')||'bio');else if(location.hash==='#people')people();build();
})();
