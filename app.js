'use strict';
const $ = sel => document.querySelector(sel);
const $$ = sel => [...document.querySelectorAll(sel)];
const esc = x => String(x ?? '').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const glyph = {
 moon:'M21 13A9 9 0 0 1 11 3a9 9 0 1 0 10 10Z',
 sun:'M12 2v2m0 16v2M2 12h2m16 0h2M5 5l1 1m12 12 1 1M5 19l1-1M18 6l1-1M17 12a5 5 0 1 1-10 0 5 5 0 1 1 10 0',
 gear:'M10 2h4l.6 2.5 2 .9 2.3-1.1 2.8 3-1.4 2.1.6 1.7 2.1.9-.6 4-2.5.3-1.2 1.6.4 2.4-3.7 1.6-1.6-1.9h-3.6l-1.6 1.9-3.7-1.6.4-2.4-1.2-1.6-2.5-.3L1 12l2.1-.9.6-1.7-1.4-2.1 2.8-3 2.3 1.1 2-.9ZM15.5 12a3.5 3.5 0 1 1-7 0 3.5 3.5 0 1 1 7 0',
 search:'M18 10.5a7.5 7.5 0 1 1-15 0 7.5 7.5 0 1 1 15 0ZM16 16l5 5',
 x:'M6 6l12 12M6 18 18 6',filter:'M3 7h3m4 0h11M3 17h11m4 0h3M10 7a2 2 0 1 1-4 0 2 2 0 1 1 4 0M18 17a2 2 0 1 1-4 0 2 2 0 1 1 4 0',
 down:'m6 9 6 6 6-6',arrow:'M12 3v17m-6-6 6 6 6-6',
 list:'M4 5h.1M4 12h.1M4 19h.1M9 5h12M9 12h12M9 19h12',
 eye:'M2 12Q12-4 22 12Q12 28 2 12ZM15 12a3 3 0 1 1-6 0 3 3 0 1 1 6 0',
 auto:'M4 4h16M4 20h16M12 8v8m-4-4 4 4 4-4',
 star:'m12 2 3.1 6.5 7.1 1-5.1 5 1.2 7-6.3-3.4-6.3 3.4 1.2-7-5.1-5 7.1-1Z',
 more:'M5 12a.8.8 0 1 1-1.6 0 .8.8 0 1 1 1.6 0M12.8 12a.8.8 0 1 1-1.6 0 .8.8 0 1 1 1.6 0M20.6 12a.8.8 0 1 1-1.6 0 .8.8 0 1 1 1.6 0',
 plus:'M4 12h16M12 4v16',minus:'M4 12h16',turn:'M4 4v8q0 3 3 3h13m-5-5 5 5-5 5',
 edit:'m4 15 12-12q1-1 2 0l3 3q1 1 0 2L9 20l-6 1ZM14 5l5 5',
 hide:'M3 3l18 18M6 6Q3 8 2 12q5 9 14 6m4-3 2-3Q18 4 11 5m-2 5q-2 6 5 5',
 clock:'M3 12a9 9 0 1 0 9-9 9 9 0 0 0-8 4L2 9m0-5v5h5m5-2v5l3 2',
 save:'M12 3v12m-5-5 5 5 5-5M4 15v5h16v-5',
 load:'M12 15V3m-5 5 5-5 5 5M4 15v5h16v-5',
 check:'m4 12 5 5L20 6'
};
const icon = name=>'<svg viewBox="0 0 24 24" aria-hidden="true"><path d="'+glyph[name]+'"/></svg>';
$$('[data-icon]').forEach(e=>e.innerHTML=icon(e.dataset.icon));
const button=(a,text,cls='',attrs='')=>'<button data-act="'+a+'" class="'+cls+'" '+attrs+'>'+text+'</button>';
const ib=(a,label,g=a,cls='')=>button(a,icon(g),'icon '+cls,'aria-label="'+esc(label)+'"');
const title=t=>'<h3>'+esc(t)+'</h3>';
const help=t=>'<p class="help">'+esc(t)+'</p>';
const menu=(a,g,t,s='')=>button(a,icon(g)+esc(t)+'<span>'+esc(s)+'</span>','menu');
const toggle=(key,t,on)=>'<label class="option">'+esc(t)+'<input type="checkbox" id="'+key+'" '+(on?'checked':'')+'></label>';
const on=key=>$('#'+key).checked;
let timer;
function toast(text) {
  $('#toast').textContent=text;
  $('#toast').hidden=false;
  clearTimeout(timer);
  timer=setTimeout(()=>$('#toast').hidden=true,2900);
}

// Separate the user's deck, large graphics and small, frequently changed study records.
const prefix='kobun2:';
let db,deck,records,settings,personal=false;
let list=[],nodes=[],steps=[],openCount=0,current=0,filter=null,previous=null,searchStart=null;
let query='',topH=0,focusId,edited,anchor,dirty=false;
// A service worker update can deliver the previous HTML with the new script.
$('#top').insertAdjacentHTML('afterend','<div id="guide" aria-hidden="true" hidden></div>');
$('#cards').insertAdjacentHTML('beforebegin','<div id="lead" hidden><span>上にスワイプして答えを表示</span></div>');
const guide=$('#guide'),lead=$('#lead');
const storageKey=k=>prefix+(personal?'book:':'sample:')+k;
function load(k,initial){
  try{return JSON.parse(localStorage.getItem(storageKey(k)))??initial}catch{return initial}
}
function save(k,v){
  try{localStorage.setItem(storageKey(k),JSON.stringify(v))}
  catch{toast('保存できません。設定からバックアップを作成してください。')}
}
async function database(){
  db=await new Promise((resolve,reject)=>{
    const r=indexedDB.open(prefix+'data',1);
    r.onupgradeneeded=()=>r.result.createObjectStore('decks');
    r.onsuccess=()=>resolve(r.result);
    r.onerror=()=>reject(r.error);
  });
  return new Promise((resolve,reject)=>{
    const r=db.transaction('decks').objectStore('decks').get('current');
    r.onsuccess=()=>resolve(r.result);
    r.onerror=()=>reject(r.error);
  });
}
function storeDeck(value){
  return new Promise((resolve,reject)=>{
    const tx=db.transaction('decks','readwrite');
    tx.objectStore('decks').put(value,'current');
    tx.oncomplete=resolve;
    tx.onabort=()=>reject(tx.error);
  });
}
const record=id=>records[id]||{};
function change(id,patch){
  records[id]={...record(id),...patch};
  save('rec:'+id,records[id]);
}
const byId=id=>deck.cards.find(w=>w.id===id);
const card=id=>({...byId(id),...record(id).edit});
const errors=id=>record(id).errors||[];
const clean=s=>s.replace(/[{}*]/g,'').replace(/｜(.+?)《.+?》/g,'$1');
// Match the outer span first. Each span may contain complete pairs of the
// other style, including at either end where the delimiters form ***.
const markerSpan=/\*\*((?:[^*\n]|\*[^*\n]+\*)+)\*\*/;
const boldSpan=/\*((?:[^*\n]|\*\*[^*\n]+\*\*)+)\*/;
const emphasis=new RegExp(markerSpan.source+'|'+boldSpan.source,'g');
function formatEmphasis(_,marked,bold){
  if(marked!==undefined)return '<mark>'+marked.replace(/\*([^*]+)\*/g,'<strong>$1</strong>')+'</mark>';
  return '<strong>'+bold.replace(/\*\*([^*]+)\*\*/g,'<mark>$1</mark>')+'</strong>';
}
function rich(s){
  return esc(s).replace(/｜([^｜《\n]+)《([^》\n]+)》/g,'<ruby>$1<rt>$2</rt></ruby>')
    .replace(emphasis,formatEmphasis)
    .replace(/\{([^{}\n]+)\}/g,'<span class="red">$1</span>');
}
function paragraph(text){
  return text.split('\n').filter(Boolean).map(line=>{
    const fig=line.match(/^\[図:([\w-]+):(.+)\]$/);
    if(fig && deck.assets[fig[1]])return '<img loading="lazy" src="'+deck.assets[fig[1]]+'" alt="'+esc(fig[2])+'">';
    const table=line.match(/^\[表:(.+)\]$/);
    if(table){
      const rows=table[1].split('｜').map(row=>row.split('／'));
      return '<div class="table"><table>'+rows.map((row,i)=>'<tr>'+row.map((cell,j)=>{
        const tag=i&&j?'td':'th';
        return '<'+tag+'>'+rich(cell)+'</'+tag+'>';
      }).join('')+'</tr>').join('')+'</table></div>';
    }
    const box=line.match(/^\[式:(.*)\]$/);
    return box?'<div class="formula">'+rich(box[1])+'</div>':'<p>'+rich(line)+'</p>';
  }).join('');
}
const badge=n=>'<span class="badge">'+esc(n)+'</span>';
const section=(s,html,cls='')=>html?'<section class="'+cls+'">'+title(s)+'<div>'+html+'</div></section>':'';
function contents(w,rec={}){
  let out='';
  if(!rec.noMean)out+=section('訳',w.meanings.split('\n').filter(Boolean).map((line,i)=>
    '<div class="sense">'+badge(i+1)+'<div>'+rich(line)+'</div></div>').join(''),'senses');
  if(!rec.noNote){
    out+=section('解説',paragraph(w.explanation));
    out+=section('関連語',paragraph(w.related),'extra');
  }
  if(!rec.noEx)out+=section('例文',w.examples.map(ex=>
    '<div class="example"><div class="original">'+(ex.label?badge(ex.label):'')+rich(ex.jp).replaceAll('\n','<br>')+
    (ex.source?'<span class="source">（'+esc(ex.source)+'）</span>':'')+'</div>'+
    (ex.translation?'<div class="translation">'+icon('turn')+'<div>'+paragraph(ex.translation)+'</div></div>':'')+
    (ex.note?'<aside>'+paragraph(ex.note)+'</aside>':'')+'</div>').join(''));
  return out;
}
function heading(w){
  const rec=record(w.id),n=errors(w.id).length;
  const long=clean(w.title).length>=7;
  const term=long&&w.title.includes('・')&&!/[*{｜]/.test(w.title)
    ?w.title.match(/[^・]+・?|・/gu).map(x=>'<span class="variant">'+esc(x)+'</span>').join(''):rich(w.title);
  return '<div class="cardHead'+(long?' long':'')+'"><div class="row wordline">'+
    button('word','<span class="num">'+esc(w.id)+'</span><span class="term">'+term+'</span><span class="read">'+rich(w.reading)+'</span>','word','aria-expanded="false"')+
    ib('star',rec.star?'お気に入りから外す':'お気に入りに追加','star','star'+(rec.star?' active':''))+ib('more','単語の設定')+
    '</div><div class="row sub"><span>'+esc(w.pos)+'</span><span class="grow"></span><span>間違い</span><div class="row step">'+
    button('minus',icon('minus'),'','aria-label="直近の間違いを取り消す" '+(!n?'disabled':''))+
    button('history',n,'count'+(n?' miss':''),'aria-label="間違いの履歴 '+n+'回"')+
    button('plus',icon('plus'),'','aria-label="間違いを記録"')+'</div></div></div>';
}
function reveal(el,yes){
  const id=el.dataset.id;
  if(el===nodes[0])lead.style.visibility=yes?'hidden':'';
  el.classList.toggle('open',yes);
  el.querySelector('.word').setAttribute('aria-expanded',yes);
  const body=el.querySelector('.content');
  if(yes&&!body.hasChildNodes())body.innerHTML=contents(card(id),record(id));
  body.hidden=!yes||!body.hasChildNodes();
}
function normalizeSearch(text){
  return clean(text).normalize('NFKC')
    .toLowerCase().replace(/[ァ-ヶ]/g,c=>String.fromCharCode(c.charCodeAt()-96));
}
const stripBrackets=text=>text.replace(/[\p{Ps}\p{Pe}\p{Pi}\p{Pf}]/gu,'');
const optionalNote=/\([^()]*\)|\[[^[\]]*\]|〔[^〔〕]*〕|【[^【】]*】|〈[^〈〉]*〉|《[^《》]*》/g;
function omitNotes(text){
  // Remove complete bracketed notes from the inside out, leaving unmatched text alone.
  let previous;
  do{
    previous=text;
    text=text.replace(optionalNote,'');
  }while(text!==previous);
  return text;
}
function searchKeys(w){
  const fields=settings.searchMode==='meaning'?w.meanings.split('\n'):[w.title,w.reading];
  return fields.flatMap(field=>{
    const text=normalizeSearch(field);
    return [text,omitNotes(text)].map(s=>stripBrackets(s).replace(/\s+/g,''));
  });
}
function matches(w){
  const r=record(w.id);
  if(r.hidden || (filter?.star&&!r.star))return false;
  if(filter?.wrong){
    const from=new Date();
    from.setHours(0,0,0,0);from.setDate(from.getDate()-filter.days+1);
    if(errors(w.id).filter(t=>!filter.days||t>=from.getTime()).length<filter.min)return false;
  }
  if(!query)return true;
  const keys=searchKeys(w);
  return query.split(/\s+/).every(term=>keys.some(key=>key.includes(term)));
}
function updateSearchMode(){
  const label=settings.searchMode==='meaning'?'訳を検索':'単語を検索';
  $('#q').placeholder=label;
  $('#q').setAttribute('aria-label',label);
  for(const button of $$('[data-act=searchMode]')){
    button.setAttribute('aria-pressed',button.dataset.mode===settings.searchMode);
  }
}
function applyView(){
  const theme=settings.dark?'dark':'light';
  document.documentElement.dataset.theme=theme;
  document.documentElement.style.setProperty('--size',settings.size+'px');
  $('#theme').innerHTML=icon(settings.dark?'sun':'moon');
  $('#theme').ariaLabel=settings.dark?'ライトモード':'ダークモード';
  $('meta[name=theme-color]').content=settings.dark?'#202225':'#ffffff';
  $('#load').hidden=personal;
  $('#reveal').innerHTML=settings.all?icon('auto')+'自動表示に戻す':icon('eye')+'すべて表示';
  $('#reveal').setAttribute('aria-pressed',settings.all);
  $('#filter').classList.toggle('activeBtn',!!filter);
  updateSearchMode();
}
function measure(){
  topH=$('#top').offsetHeight;
  document.documentElement.style.setProperty('--top',topH+'px');
  guide.hidden=lead.hidden=settings.all||!steps.length;
  if(guide.hidden)return;
  const y=topH+Math.round((innerHeight-topH)*settings.threshold/100);
  document.documentElement.style.setProperty('--guide-y',y+'px');
  // Leave room to cross in both directions even for the very first word.
  const firstBottom=steps[0].getBoundingClientRect().bottom+scrollY-lead.offsetHeight;
  const space=Math.max(0,Math.round(y+46-firstBottom));
  lead.style.height=space+'px';
  lead.firstElementChild.hidden=space<48;
}
function resizeStudy(){
  if(!settings)return;
  const oldHeight=lead.offsetHeight,oldY=scrollY;
  measure();
  if(oldY>0&&lead.offsetHeight!==oldHeight)window.scrollTo(0,oldY+lead.offsetHeight-oldHeight);
  syncAnswers();
  updateProgress();
}
function position(){
  if(!nodes[current])return null;
  return {id:list[current].id,offset:Math.round(nodes[current].getBoundingClientRect().top-topH),open:nodes[current].classList.contains('open')};
}
function savePosition(){
  if(query)return;
  if(filter)save('review',{filter,pos:position()});
  else if(nodes.length)save('pos',position());
}
// In automatic mode precisely the cards whose controls have passed the line are open.
function setPrefix(count){
  while(openCount>count)reveal(nodes[--openCount],false);
  while(openCount<count)reveal(nodes[openCount++],true);
}
function syncAnswers(){
  if(guide.hidden)return;
  const line=guide.getBoundingClientRect().top;
  // Closing a card never moves the buttons of an earlier one. Read first, then close.
  let count=openCount;
  while(count>0&&steps[count-1].getBoundingClientRect().bottom>line)count--;
  setPrefix(count);
  // Expanding a card moves the following controls, so measure each after expansion.
  while(openCount<steps.length&&steps[openCount].getBoundingClientRect().bottom<=line){
    setPrefix(openCount+1);
  }
}
function go(pos,redraw=false){
  let i=pos?list.findIndex(w=>w.id===pos.id):0;
  if(i<0)i=Math.min(current,list.length-1);
  current=Math.max(0,i);
  const el=nodes[current];
  const same=el&&pos?.id===el.dataset.id;
  setPrefix(settings.all?nodes.length:current+Number(!!(same&&pos.open)));
  if(redraw)measure();
  const offset=same&&Number.isFinite(pos.offset)?pos.offset:13;
  let y=el&&pos ? el.getBoundingClientRect().top+scrollY-topH-offset:0;
  if(el&&!guide.hidden&&pos?.align){
    const delta=steps[current].getBoundingClientRect().bottom-guide.getBoundingClientRect().top;
    // On short screens and long entries, keep the entire new heading in view.
    y=pos.open?scrollY+delta+1:Math.min(y,scrollY+delta-46);
  }
  // WebKit can truncate fractional offsets. Round once to match position().
  window.scrollTo(0,Math.max(0,Math.round(y)));
  syncAnswers();
  updateProgress();
}
function updateProgress(){
  if(!nodes.length)current=0;
  else if(!guide.hidden){
    // The guide is either in the last open answer or at the following heading.
    const inAnswer=openCount>0&&nodes[openCount-1].getBoundingClientRect().bottom>=guide.getBoundingClientRect().top;
    current=inAnswer?openCount-1:Math.min(openCount,nodes.length-1);
  }else{
    const point=topH+22;
    let lo=0,hi=nodes.length-1;
    while(lo<hi){
      const mid=(lo+hi)>>1;
      if(nodes[mid].getBoundingClientRect().bottom<point)lo=mid+1;else hi=mid;
    }
    current=lo;
  }
  const w=list[current]||deck.cards[0],n=nodes.length?current+1:0;
  if(lastProgress?.n===n&&lastProgress.total===list.length&&lastProgress.chapter===w.chapter)return;
  lastProgress={n,total:list.length,chapter:w.chapter};
  $('#chapter span').textContent=w.chapter;
  $('#progress').innerHTML='<b>'+n+'</b> / '+list.length;
  $('#bar').style.width=(list.length?n/list.length*100:0)+'%';
}
function draw(pos=null){
  applyView();
  list=deck.cards.map(w=>card(w.id)).filter(matches);
  $('#clear').hidden=!$('#q').value;
  const ctx=$('#context');
  ctx.hidden=!query&&!filter;
  ctx.innerHTML='<span>'+(query?'検索結果':filter?[filter.star?'お気に入り':'',filter.wrong?(filter.days?filter.days+'日以内':'全期間')+'・'+filter.min+'回以上':''].filter(Boolean).join(' / '):'')+'　'+list.length+'件</span><div class="grow"></div>'+
    button(query?'clear':'unfilter',query?'検索を終了':'絞り込みを解除');
  $('#cards').innerHTML=list.map(w=>
    '<article data-id="'+esc(w.id)+'">'+heading(w)+'<div class="content" hidden></div></article>').join('');
  nodes=$$('article');
  steps=nodes.map(el=>el.querySelector('.step'));
  openCount=0;
  lead.style.visibility='';
  $('#end').innerHTML=nodes.length?'ここまでで'+nodes.length+'件です'+button('again','最初から復習','outline'):
    (query||filter?'一致する単語がありません':'すべての単語が非表示です')+
    button(query?'clear':filter?'unfilter':'hidden',query?'検索を終了':filter?'絞り込みを解除':'非表示の単語を管理','outline');
  go(pos,true);
}
let lastProgress,saveTimer;
function scrollStudy(){
  if(!nodes.length||$('#panel').open)return;
  syncAnswers();
  updateProgress();
  clearTimeout(saveTimer);
  saveTimer=setTimeout(savePosition,140);
}
history.scrollRestoration='manual';
addEventListener('scroll',scrollStudy,{passive:true});
addEventListener('resize',resizeStudy);
addEventListener('pagehide',savePosition);
document.addEventListener('visibilitychange',()=>{if(document.hidden)savePosition()});

const panel=$('#panel'),body=$('#body');
function sheet(name,html,actions=''){
  $('#panelTitle').textContent=name;
  body.innerHTML=html;
  $('#actions').innerHTML=actions;
  body.scrollTop=0;
  if(!panel.open)panel.showModal();
}
function closePanel(){
  if(dirty&&!confirm('編集した内容を保存せずに閉じますか？'))return;
  dirty=false;
  panel.close();
}
panel.oncancel=e=>{e.preventDefault();closePanel()};
panel.onclick=e=>{if(e.target===panel)closePanel()};
const primary=(a,t)=>button(a,t,'primary');
const secondary=(a,t)=>button(a,t,'outline');
function chapters(){
  const active=list[current]?.chapter,parts=new Map();
  for(const w of deck.cards){
    if(!record(w.id).hidden&&!parts.has(w.chapter))parts.set(w.chapter,w);
  }
  const html=[...parts.values()].map(w=>button('jump',
    '<span class="num">'+esc(w.id)+'</span>'+esc(w.chapter)+(active===w.chapter?icon('check'):''),
    'menu'+(active===w.chapter?' selected':''),'data-go="'+esc(w.id)+'"')).join('');
  sheet('章を移動',html||help('表示中の章はありません。'));
  const activeBtn=body.querySelector('.selected');
  if(activeBtn)body.scrollTop+=activeBtn.getBoundingClientRect().top-body.getBoundingClientRect().top+(activeBtn.offsetHeight-body.clientHeight)/2;
}
function filters(){
  const f=filter||{star:false,wrong:true,days:settings.days,min:settings.min};
  sheet('絞り込み',toggle('favorites','お気に入りだけ',f.star)+toggle('wrong','間違えた単語だけ',f.wrong)+
    '<div id="range">'+title('間違えた期間と回数')+
    '<div class="row split"><label><input type="number" inputmode="numeric" min="0" max="9999" id="days" value="'+f.days+'">日以内</label>'+
    '<label><input type="number" inputmode="numeric" min="1" max="9999" id="times" value="'+f.min+'">回以上</label></div>'+
    help('今日を含めて数えます。0日で全期間を対象にします。')+'</div>',
    secondary('unfilter','解除')+primary('applyFilter','絞り込む'));
  $('#wrong').onchange=()=>$('#range').hidden=!on('wrong');
  $('#wrong').onchange();
}
function snapshot(){
  return {pos:position()};
}
function restore(s){
  draw(s?.pos);
}
function clearSearch(){
  $('#q').value='';$('#q').blur();query='';
  if(searchStart)restore(searchStart);else $('#clear').hidden=true;
  searchStart=null;
}
$('#q').oninput=()=>{
  const q=stripBrackets(normalizeSearch($('#q').value)).trim();
  if(q&&!query){savePosition();searchStart=snapshot()}
  if(!q){
    query='';if(searchStart)restore(searchStart);
    searchStart=null;$('#clear').hidden=!$('#q').value;return;
  }
  query=q;draw();
};
$('#q').onkeydown=e=>{
  if(e.key==='Enter'&&!e.isComposing)e.target.blur();
  if(e.key==='Escape')clearSearch();
};
function unfilter(){
  if(query)clearSearch();
  if(filter){filter=null;save('review',null);restore(previous);previous=null;savePosition()}
  panel.close();
}
function applyFilter(){
  if(on('wrong')&&(!$('#days').checkValidity()||!$('#times').checkValidity()||!$('#times').value||!$('#days').value)){
    alert('日数は0以上、回数は1以上の整数を入力してください。');return;
  }
  if(!on('wrong')&&!on('favorites'))return unfilter();
  if(query)clearSearch();
  if(!filter){savePosition();previous=snapshot()}
  if(on('wrong')){
    settings.days=Number($('#days').value);settings.min=Number($('#times').value);
    save('settings',settings);
  }
  filter={wrong:on('wrong'),star:on('favorites'),days:settings.days,min:settings.min};
  panel.close();draw();savePosition();
}
function more(){
  const w=card(focusId),r=record(focusId);
  sheet(w.id+'　'+clean(w.title),menu('edit','edit','内容を編集')+
    menu('history','clock','間違いの履歴',errors(w.id).length+' 回')+
    title('この単語で表示する部分')+toggle('mean','訳',!r.noMean)+toggle('note','解説・関連語',!r.noNote)+toggle('ex','例文・現代語訳',!r.noEx)+
    menu('hide','hide','単語ごと非表示にする')+
    help('非表示にした単語は設定から元に戻せます。')+(w.page?help('掲載ページ　p.'+w.page):''),primary('close','完了'));
  for(const key of ['mean','note','ex'])$('#'+key).onchange=()=>{
    change(focusId,{noMean:!on('mean'),noNote:!on('note'),noEx:!on('ex')});
    draw(anchor);
  };
}
function historyList(){
  const dates=errors(focusId).slice().reverse(),fmt=new Intl.DateTimeFormat('ja-JP',{year:'numeric',month:'long',day:'numeric',hour:'2-digit',minute:'2-digit',second:'2-digit'});
  sheet(clean(card(focusId).title)+' の間違い　'+dates.length+'回',
    dates.map(t=>'<div class="option">'+fmt.format(t)+'</div>').join('')||help('まだ間違いは記録されていません。'));
}
function preferences(){
  const hidden=deck.cards.filter(w=>record(w.id).hidden).length;
  sheet('設定',title('学習')+
    '<label class="option">文字の大きさ<select id="font">'+[[15,'小'],[16,'標準'],[18,'大'],[20,'特大']].map(([n,s])=>'<option value="'+n+'" '+(n===settings.size?'selected':'')+'>'+s+'</option>').join('')+'</select></label>'+
    '<div class="guideSetting"><label for="threshold">点線の高さ<output for="threshold" id="lineValue"></output></label>'+
    '<div class="row slider"><span class="miniPage" aria-hidden="true"></span>上<input type="range" id="threshold" min="8" max="85" step="1" value="'+settings.threshold+'">下</div>'+
    help('＋・−ボタンの下端が点線に重なると答えが開き、点線より下に戻ると閉じます。')+'</div>'+
    menu('hidden','hide','非表示の単語',hidden+'件')+title('教材・学習記録')+
    help((personal?'読み込み済み':'見本の単語')+'　'+deck.cards.length+'件')+
    menu('load','load','教材・バックアップを読み込む')+
    menu('export','save','バックアップを保存')+
    help('学習記録や編集はこの端末のこのアプリ内に保存されます。Safariとホーム画面、ほかの端末との同期にはバックアップを使ってください。')+
    title('iPhoneで使うには')+help('Safariの共有メニューで「ホーム画面に追加」を選びます。追加したアイコンから開いて教材を読み込んでください。'));
  $('#font').onchange=()=>{settings.size=Number($('#font').value);save('settings',settings);draw(anchor)};
  const range=$('#threshold');
  function previewLine(){
    const value='上から '+range.value+'%';
    $('#lineValue').textContent=value;
    range.setAttribute('aria-valuetext',value);
    $('.miniPage').style.setProperty('--height',range.value+'%');
  }
  previewLine();
  range.oninput=()=>{
    previewLine();
    settings.threshold=range.valueAsNumber;
    save('settings',settings);
    resizeStudy();
    anchor=position();
    savePosition();
  };
}
function hiddenList(){
  const hidden=deck.cards.filter(w=>record(w.id).hidden);
  sheet('非表示の単語',hidden.map(w=>button('restore',
    '<span class="num">'+esc(w.id)+'</span>'+esc(clean(card(w.id).title))+'<span>再表示</span>','menu','data-go="'+w.id+'"')).join('')||help('非表示の単語はありません。'));
}
function field(label,key,value,lines=1){
  return '<label class="field">'+esc(label)+'<textarea data-key="'+key+'" rows="'+lines+'">'+esc(value)+'</textarea></label>';
}
function exFields(ex,i){
  const f=(l,k,n)=>field(l,'ex.'+i+'.'+k,ex[k],n);
  return title('例文 '+(i+1))+'<div class="row split">'+f('番号・記号','label')+f('出典','source')+'</div>'+
    f('原文','jp',2)+f('現代語訳','translation',2)+f('補足','note',2)+button('removeEx','この例文を削除','','data-index="'+i+'"');
}
let activeText;
function editor(w){
  activeText=null;
  edited=structuredClone(w);
  sheet('内容を編集',help('文字を選んで下のボタンで装飾できます。*太字*、**マーカー**、{赤字} は手入力もでき、太字とマーカーは重ねて使えます。')+
    '<div class="row tools">'+secondary('bold','太字')+secondary('marker','<mark>マーカー</mark>')+secondary('red','<span class="red">赤字</span>')+'</div>'+
    field('単語','title',w.title)+'<div class="row split">'+field('読み・表記','reading',w.reading)+field('活用・品詞','pos',w.pos)+'</div>'+
    field('訳（意味ごとに改行）','meanings',w.meanings,4)+field('解説','explanation',w.explanation,7)+field('関連語','related',w.related,2)+
    w.examples.map(exFields).join('')+secondary('addEx','＋ 例文を追加')+
    (record(w.id).edit?menu('reset','clock','編集前の教材に戻す'):''),
    secondary('preview','確認')+primary('save','保存'));
  $$('.field textarea').forEach(x=>{
    x.onfocus=()=>activeText=x;
    x.oninput=()=>{dirty=true};
  });
  $$('.tools button').forEach(b=>b.onpointerdown=e=>e.preventDefault());
}
function collect(){
  $$('textarea[data-key]').forEach(x=>{
    const [k,i,sub]=x.dataset.key.split('.');
    if(k==='ex')edited.examples[i][sub]=x.value;
    else edited[k]=x.value;
  });
}
function wrapText(action){
  const x=activeText;
  if(!x){alert('装飾したい文字を選択してください。');return}
  const [left,right]={bold:['*','*'],marker:['**','**'],red:['{','}']}[action];
  const a=x.selectionStart,b=x.selectionEnd;
  x.setRangeText(left+x.value.slice(a,b)+right,a,b);
  x.focus();x.setSelectionRange(a+left.length,b+left.length);dirty=true;
}
function commit(){
  collect();
  if(!edited.title.trim()){alert('単語を入力してください。');return}
  const patch={};
  for(const k of ['title','reading','pos','meanings','explanation','related','examples']){
    if(JSON.stringify(edited[k])!==JSON.stringify(byId(focusId)[k]))patch[k]=edited[k];
  }
  change(focusId,{edit:Object.keys(patch).length?patch:null});
  dirty=false;panel.close();draw(anchor);toast('編集を保存しました');
}

function validate(data){
  const str=x=>typeof x==='string';
  const ids=new Set();
  if(data.format!=='kobun-v1'||!Array.isArray(data.cards)||!data.cards.length||data.cards.length>3000)throw Error();
  for(const w of data.cards){
    if(!str(w.id)||Object.hasOwn(Object.prototype,w.id)||!/^[a-zA-Z0-9_-]{1,16}$/.test(w.id)||ids.has(w.id)||!w.title||
      !['chapter','title','reading','pos','meanings','explanation','related'].every(k=>str(w[k]))||
      !Array.isArray(w.examples)||w.examples.some(e=>!['label','jp','source','translation','note'].every(k=>str(e[k]))))throw Error();
    ids.add(w.id);
    const r=data.study?.records?.[w.id];
    if(r?.errors&&(!Array.isArray(r.errors)||!r.errors.every(t=>Number.isFinite(t)&&Math.abs(t)<8e15)))throw Error();
    if(r?.edit){
      if(Object.keys(r.edit).some(k=>!['title','reading','pos','meanings','explanation','related','examples'].includes(k)))throw Error();
      validate({format:'kobun-v1',cards:[{...w,...r.edit}],assets:{}});
    }
  }
  if(!data.assets||Object.values(data.assets).some(v=>!str(v)||!/^data:image\/(svg\+xml|png|jpeg|webp);base64,[a-zA-Z0-9+/=]+$/.test(v)))throw Error();
  for(const s of [data.study?.settings,data.study?.review?.filter]){
    if(s&&(!Number.isInteger(s.days)||s.days<0||s.days>9999||!Number.isInteger(s.min)||s.min<1||s.min>9999))throw Error();
  }
}
function exportBook(){
  const here=query?searchStart?.pos:position();
  const study={records,settings,pos:filter?previous?.pos:here,review:filter?{filter,pos:here}:null};
  const file=new Blob([JSON.stringify({...deck,study})],{type:'application/json'});
  const a=document.createElement('a');
  a.href=URL.createObjectURL(file);a.download='kobun-backup-'+new Date().toISOString().slice(0,10)+'.json';
  document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(a.href),60000);
}
$('#file').onchange=async e=>{
  const file=e.target.files[0];if(!file)return;
  e.target.value='';
  let data;
  try{data=JSON.parse(await file.text());validate(data)}
  catch{alert('古文単語帳の教材またはバックアップ（.json）を選択してください。');return}
  const {study,...book}=data;
  if(study&&!confirm('バックアップの教材・編集内容と学習記録に置き換えますか？'))return;
  if(!study&&personal&&!confirm('教材を'+book.cards.length+'件の内容に更新しますか？ 同じ番号の編集と記録は残ります。'))return;
  try{
    await storeDeck(book);personal=true;
    if(study){
      for(const w of book.cards)save('rec:'+w.id,study.records?.[w.id]||{});
      save('settings',study.settings);save('pos',study.pos);save('review',study.review||null);
    }
    panel.close();start(book);toast(book.cards.length+'件を読み込みました');
  }catch{alert('読み込めませんでした。端末の空き容量とSafariの保存設定を確認してください。')}
};
document.addEventListener('click',e=>{
  const b=e.target.closest('[data-act]');
  if(!b||!deck)return;
  const a=b.dataset.act,el=b.closest('article');
  if(el)focusId=el.dataset.id;
  if(!panel.open)anchor=position();
  switch(a){
    case 'chapters':chapters();break;
    case 'jump':{
      const resetList=query||filter;
      panel.close();$('#q').value=query='';filter=previous=searchStart=null;
      save('review',null);
      const target={id:b.dataset.go,offset:13,open:false,align:true};
      if(resetList||settings.all)draw(target);else go(target);
      savePosition();break;
    }
    case 'searchMode':
      if(settings.searchMode===b.dataset.mode)break;
      settings.searchMode=b.dataset.mode;
      save('settings',settings);
      if(query)draw();
      else updateSearchMode();
      break;
    case 'clear':clearSearch();break;
    case 'filter':filters();break;
    case 'unfilter':unfilter();break;
    case 'applyFilter':applyFilter();break;
    case 'theme':settings.dark=!settings.dark;save('settings',settings);applyView();break;
    case 'settings':preferences();break;
    case 'reveal':
      settings.all=!settings.all;save('settings',settings);
      draw(anchor?{...anchor,open:settings.all,align:!settings.all}:null);
      savePosition();break;
    case 'again':draw();savePosition();break;
    case 'word':
      if(settings.all)reveal(el,!el.classList.contains('open'));
      else go({id:focusId,align:true,offset:13,open:!el.classList.contains('open')});
      savePosition();break;
    case 'more':more();break;
    case 'star':{
      const star=!record(focusId).star;
      change(focusId,{star});b.classList.toggle('active',star);
      b.ariaLabel=star?'お気に入りから外す':'お気に入りに追加';
      if(filter?.star&&!star)draw(anchor);
      break;
    }
    case 'history':historyList();break;
    case 'plus':case 'minus':{
      const dates=errors(focusId).slice();
      if(a==='plus')dates.push(Date.now());else dates.pop();
      change(focusId,{errors:dates});
      const n=el.querySelector('.count');
      n.textContent=dates.length;n.classList.toggle('miss',!!dates.length);
      n.ariaLabel='間違いの履歴 '+dates.length+'回';
      el.querySelector('[data-act=minus]').disabled=!dates.length;
      if(filter?.wrong&&!matches(card(focusId)))draw(anchor);
      break;
    }
    case 'hide':
      change(focusId,{hidden:true});panel.close();draw(anchor);savePosition();toast('非表示にしました。設定から戻せます');break;
    case 'hidden':hiddenList();break;
    case 'restore':change(b.dataset.go,{hidden:false});draw(anchor);hiddenList();break;
    case 'edit':editor(card(focusId));break;
    case 'bold':case 'marker':case 'red':wrapText(a);break;
    case 'addEx':
      collect();edited.examples.push({label:'',jp:'',translation:'',note:'',source:''});editor(edited);
      body.scrollTop=body.scrollHeight;dirty=true;break;
    case 'removeEx':{
      const y=body.scrollTop;collect();edited.examples.splice(+b.dataset.index,1);editor(edited);body.scrollTop=y;dirty=true;break;
    }
    case 'preview':
      collect();sheet('編集の確認','<div class="term">'+rich(edited.title)+'</div>'+rich(edited.reading)+' '+esc(edited.pos)+'<div class="content">'+contents(edited)+'</div>',
        secondary('back','編集に戻る')+primary('save','保存'));break;
    case 'back':editor(edited);break;
    case 'save':commit();break;
    case 'reset':
      if(confirm('この単語を編集前の内容に戻しますか？')){
        change(focusId,{edit:null});dirty=false;panel.close();draw(anchor);
      }break;
    case 'close':closePanel();break;
    case 'load':$('#file').click();break;
    case 'export':exportBook();break;
  }
});
function start(book){
  personal=!!book;
  deck=book||{format:'kobun-v1',cards:sample,assets:{}};
  records=Object.create(null);
  for(const w of deck.cards)records[w.id]=load('rec:'+w.id,{});
  settings={days:15,min:1,all:false,dark:matchMedia('(prefers-color-scheme: dark)').matches,size:16,threshold:22,...load('settings',{})};
  if(!Number.isInteger(settings.threshold)||settings.threshold<8||settings.threshold>85)settings.threshold=22;
  if(settings.searchMode!=='meaning')settings.searchMode='word';
  $('#q').value=query='';filter=previous=searchStart=null;
  current=0;
  const pos=load('pos',null);
  const review=load('review',null);
  if(review?.filter){
    previous={pos};
    filter=review.filter;
    draw(review.pos);
    return;
  }
  draw(pos);
}
database().then(start).catch(()=>{start(null);toast('端末の保存領域を開けません。見本を表示します。')});
if('serviceWorker' in navigator)navigator.serviceWorker.register('./sw.js').catch(()=>toast('オフライン用の保存ができませんでした'));
