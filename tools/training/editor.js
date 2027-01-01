'use strict';
const local = location.origin==='http://127.0.0.1:8787';
if (!local && location.protocol !== 'file:') {
  document.body.textContent = '로컬 운영자 도구입니다. tools/training/index.html 파일을 직접 열어주세요.';
  throw Error('Local files only');
}
const $ = id => document.getElementById(id);
let revision;
let months = [], original = null, dirty = false;
let month, weekIndex = 0;
const week = () => month.weeks[weekIndex];
const monthLabel = date => date.slice(0,4)+'년 '+Number(date.slice(5))+'월';
const emptyDrill = () => ({description:'',point:''});
function emptyWeek() {
  const w = {title:'',mission:''};
  for (const key of fields) {
    w[key] = [emptyDrill()];
    w[key+'Video'] = ['','',''];
  }
  return w;
}
function node(tag, text='', cls='') {
  const element=document.createElement(tag);
  element.textContent=text;
  if(cls)element.className=cls;
  return element;
}
function button(text, action, cls='') {
  const b=node('button',text,cls);
  b.onclick=action;
  return b;
}
function mark() {
  dirty=true;
  $('state').textContent=local?'변경됨 · 저장 필요':'변경됨 · 다운로드 필요';
}
function bind(control,object,key){
  control.value=object[key]??'';
  control.oninput=()=>{
    if(Array.isArray(object)) while(object.length<=key)object.push('');
    object[key]=control.value;
    mark();
  };
}
const mediaForEditor=value=>trainingMedia(value,new URL('../../public/',document.baseURI));
function mediaButtons(input){
  input.type='text';
  input.inputMode='url';
  input.placeholder='영상 또는 이미지 링크';
  const buttons=node('div','','media-actions');
  const open=button('열기 ↗',()=>window.open(mediaForEditor(input.value).href,'_blank','noopener,noreferrer'));
  open.type='button';
  function update(){
    const media=mediaForEditor(input.value);
    open.disabled=!media;
    open.textContent=media?(media.image?'이미지 ↗':'영상 ↗'):'열기 ↗';
    input.setCustomValidity(input.value&&!media?'영상 또는 이미지 주소를 확인하세요.':'');
  }
  input.addEventListener('input',update);
  update();
  buttons.append(open);
  if(local){
    const file=node('input');
    file.type='file';
    file.hidden=true;
    file.accept='image/png,image/jpeg,image/webp';
    const choose=button('이미지 첨부',()=>file.click());
    choose.type='button';
    file.onchange=async()=>{
      const image=file.files[0];
      file.value='';
      if(!image)return;
      if(image.size>10*1024*1024)return alert('이미지는 10MB까지 가능합니다.');
      if(!confirm('배포하면 비공개 일정의 이미지도 주소로 열 수 있습니다. 파일을 공개 폴더에 저장하고 이 칸의 링크를 교체할까요?'))return;
      const main=document.querySelector('main');
      main.inert=true;
      try{
        const response=await fetch('/api/image',{method:'POST',headers:{'X-Training-Editor':'1'},body:image});
        const text=await response.text();
        if(!response.ok)throw Error(text);
        input.value=text;
        input.dispatchEvent(new Event('input',{bubbles:true}));
      }catch(error){alert(error.message);}
      finally{main.inert=false;}
    };
    buttons.append(choose,file);
  }
  return buttons;
}
function field(parent,label,object,key,rows){
  const wrapper=node('label',label);
  const input=node(rows?'textarea':'input');
  if(rows)input.rows=rows;
  bind(input,object,key);
  wrapper.append(input);
  if(rows){
    parent.append(wrapper);
    return;
  }
  const row=node('div','','video-row');
  row.append(wrapper,mediaButtons(input));
  parent.append(row);
}
function visibility(){
  $('publish').checked=month.isPublic;
  $('visibility').textContent=month.isPublic?'회원 공개':'비공개';
}
function showMonth(target,index=0) {
  month=target;
  $('monthly').hidden=$('weekly').hidden=$('bottom').hidden=!month;
  $('newMonth').hidden=!!month;
  $('toggle').setAttribute('aria-expanded',String(!month));
  $('month').replaceChildren(...months.map(m=>new Option(monthLabel(m.date),m.date)));
  if(!month)return;
  $('month').value=month.date;
  visibility();
  bind($('theme'),month,'theme');
  bind($('goal'),month,'goal');
  showWeek(index);
}
function showWeek(index) {
  weekIndex=index;
  const days=sundays(month.date);
  const tabs=days.map((day,i)=>{
    const exists=i<month.weeks.length;
    const tab=button((i+1)+'주차',()=>{
      if(!exists){
        if(!confirm('이번 달 '+(i+1)+'주차까지 빈 훈련을 추가할까요?'))return;
        while(month.weeks.length<=i)month.weeks.push(emptyWeek());
        mark();
      }
      showWeek(i);
    });
    tab.append(node('small',(exists?'':'+ ')+Number(month.date.slice(5))+'/'+day));
    tab.setAttribute('aria-pressed',String(i===index));
    return tab;
  });
  $('weeks').replaceChildren(...tabs);
  $('summary').textContent=monthLabel(month.date)+' '+(index+1)+'주차 · 전체 '+months.length+'개월';
  bind($('title'),week(),'title');
  $('from').replaceChildren(new Option('복사할 주차 선택',''));
  months.forEach((m,j)=>m.weeks.forEach((w,i)=>{
    if(w!==week())$('from').add(new Option(monthLabel(m.date)+' '+(i+1)+'주차 · '+w.title,j+':'+i));
  }));
  const parts=session(week());
  $('minutes').textContent='총 '+parts.reduce((sum,p)=>sum+p[1],0)+'분';
  $('sessions').replaceChildren(...parts.map(([name,time],i)=>{
    const section=node('section');
    const heading=node('div','','row');
    const title=node('h2',name);
    title.append(node('span',time+'분','duration'));
    heading.append(title);
    section.append(heading);
    if(fields[i-1]) {
      const key=fields[i-1];
      const box=node('div');
      box.id=key;
      section.append(box);
      heading.append(button('+ 훈련 추가',()=>{
        week()[key].push(emptyDrill());
        mark();
        renderDrills(key);
        $(key).querySelector('.exercise:last-of-type textarea')?.focus();
      }));
    } else if(i===4)field(section,'오늘의 과제',week(),'mission',3);
    else section.className='fixed';
    return section;
  }));
  fields.forEach(renderDrills);
}
function renderDrills(key) {
  const box=$(key);
  const drills=week()[key], links=week()[key+'Video'];
  box.replaceChildren();
  drills.forEach((drill,i)=>{
    const item=node('article','','exercise');
    const head=node('div','','row');
    head.append(node('b','훈련 '+(i+1)));
    const actions=node('div','','actions');
    actions.append(button('기존 훈련 불러오기',()=>openLibrary(key,i),'browse'));
    for(const [label,direction] of [['↑',-1],['↓',1]]){
      const j=i+direction;
      const move=button(label,()=>{
        [drills[i],drills[j]]=[drills[j],drills[i]];
        if(i<links.length||j<links.length){
          while(links.length<=Math.max(i,j))links.push('');
          [links[i],links[j]]=[links[j],links[i]];
        }
        mark();
        renderDrills(key);
      });
      move.disabled=j<0||j>=drills.length;
      move.setAttribute('aria-label','훈련 '+(i+1)+(direction<0?' 위로':' 아래로'));
      actions.append(move);
    }
    actions.append(button('삭제',()=>{
      if(!confirm('훈련 '+(i+1)+'의 설명, 포인트와 같은 번호의 자료 링크를 삭제할까요?'))return;
      drills.splice(i,1);
      links.splice(i,1);
      if(!drills.length)drills.push(emptyDrill());
      while(links.length<3)links.push('');
      mark();
      renderDrills(key);
    },'danger'));
    head.append(actions);
    item.append(head);
    field(item,'설명',drill,'description',3);
    field(item,'포인트 (선택)',drill,'point',2);
    box.append(item);
  });
  const videos=node('div','','videos');
  videos.append(node('b','참고 영상 · 이미지'),node('p','훈련 번호와 자료 번호를 맞춰 주세요. 주차 화면에는 유효한 링크가 앞에서부터 최대 3개 표시됩니다.'));
  for(let i=0;i<Math.max(3,links.length,drills.length);i++){
    field(videos,'자료 '+(i+1),links,i);
  }
  box.append(videos);
}

$('open').onclick=()=>$('file').click();
$('file').onchange=async()=>{
  const file=$('file').files[0];
  $('file').value='';
  if(!file)return;
  $('open').disabled=true;
  try{
    const bytes=await file.arrayBuffer();
    load(bytes,file.name);
  }catch(error){
    $('notice').textContent=error instanceof SyntaxError?'JSON 문법을 확인하세요. 기존 작업은 유지됩니다.':error.message;
  }finally{$('open').disabled=false;}
};
$('toggle').onclick=()=>{
  $('newMonth').hidden=!$('newMonth').hidden;
  $('toggle').setAttribute('aria-expanded',String(!$('newMonth').hidden));
};
$('create').onclick=()=>{
  const date=$('date').value;
  if(!validMonth(date))return alert('연월을 선택하세요.');
  if(months.some(m=>m.date===date))return alert('이미 등록된 월입니다.');
  const next={date,isPublic:false,theme:'',goal:'',weeks:sundays(date).map(emptyWeek)};
  months.push(next);
  months.sort((a,b)=>a.date.localeCompare(b.date));
  $('date').value='';
  mark();
  showMonth(next);
};
$('month').onchange=()=>showMonth(months.find(m=>m.date===$('month').value));
$('publish').onchange=()=>{
  if($('publish').checked&&!confirm(monthLabel(month.date)+' 일정을 다음 빌드에서 회원에게 공개할까요?'))return visibility();
  month.isPublic=$('publish').checked;
  mark();
  visibility();
};
$('removeMonth').onclick=()=>{
  if(months.length===1)return alert('마지막 월은 삭제할 수 없습니다.');
  if(!confirm(monthLabel(month.date)+'의 모든 주차를 삭제할까요?'))return;
  const i=months.indexOf(month);
  months.splice(i,1);
  mark();
  showMonth(months[i]||months.at(-1));
};
$('copy').onclick=()=>{
  if(!$('from').value)return alert('복사할 주차를 선택하세요.');
  const [m,i]=$('from').value.split(':').map(Number);
  if(!confirm('현재 주차 내용을 선택한 훈련으로 교체할까요?'))return;
  month.weeks[weekIndex]=structuredClone(months[m].weeks[i]);
  mark();
  showWeek(weekIndex);
};
$('clear').onclick=()=>{
  if(!confirm('선택한 주차의 내용을 모두 지울까요? 날짜는 유지됩니다.'))return;
  month.weeks[weekIndex]=emptyWeek();
  mark();
  showWeek(weekIndex);
};

function download(blob,name){
  const link=node('a');
  link.href=URL.createObjectURL(blob);
  link.download=name;
  link.click();
  setTimeout(()=>URL.revokeObjectURL(link.href),30000);
}
const stamp=()=>new Date().toISOString().replace(/[:.]/g,'-');
$('original').onclick=()=>download(original,'program-original-'+stamp()+'.json');
$('save').onclick=()=>{
  validate(months);
  const blob=new Blob([JSON.stringify(months,null,2)+'\n'],{type:'application/json'});
  download(blob,'program.json');
  dirty=false;
  $('state').textContent='전체 파일 다운로드 요청 완료';
};
window.addEventListener('beforeunload',event=>{
  if(!dirty && !warmupDirty)return;
  event.preventDefault();
  event.returnValue='';
});

function load(bytes,name){
    const data=JSON.parse(new TextDecoder().decode(bytes));
    validate(data);
    if(dirty&&!confirm('다운로드하지 않은 변경 사항을 버리고 다른 파일을 열까요?'))return;
    months=data;
    original=new Blob([bytes],{type:'application/json'});
    dirty=false;
    $('source').textContent=name;
    $('original').disabled=false;
    $('notice').textContent=months.length+'개월 · '+months.reduce((sum,m)=>sum+m.weeks.length,0)+'회차를 불러왔습니다.';
    $('state').textContent='불러온 상태';
    showMonth(months[0]);
}

async function startLocal(){
  const main=document.querySelector('main');
  const headers={'X-Training-Editor':'1'};
  $('intro').textContent='저장 및 반영을 누르면 전체 일정을 저장하고 로컬 미리보기를 갱신합니다. 운영 사이트 배포는 별도입니다.';
  $('manual').hidden=true;
  $('source').closest('section').querySelector('p').textContent='JSON 불러오기로 다른 파일을 열 수 있습니다. 원본 백업 다운로드는 마지막으로 불러온 파일을 저장합니다.';
  main.inert=true;
  try{
    const response=await fetch('/api/program',{headers});
    if(!response.ok)throw Error(await response.text());
    load(await response.arrayBuffer(),'private/program.json');
    revision=response.headers.get('X-Revision');
    $('apply').hidden=$('preview').hidden=false;
  }catch(error){
    $('notice').textContent='자동 불러오기 실패 · '+error.message;
    return;
  }finally{main.inert=false;}
  $('apply').onclick=async()=>{
    if(!confirm('편집 중인 전체 일정으로 원본을 교체하고 로컬 화면에 반영할까요?'))return;
    main.inert=true;
    $('state').textContent='저장 중…';
    try{
      validate(months);
      const response=await fetch('/api/program',{
        method:'POST',headers:{...headers,'Content-Type':'application/json'},
        body:JSON.stringify({months,revision})
      });
      if(!response.ok)throw Error(await response.text());
      const result=await response.json();
      revision=result.revision;
      dirty=false;
      $('notice').textContent='전체 일정을 저장했습니다.';
      $('state').textContent='로컬 반영 완료 · 미리보기를 새로고침하세요.';
    }catch(error){
      $('state').textContent='저장 확인 필요';
      alert(error.message);
    }finally{main.inert=false;}
  };
}
if(local)startLocal();

function openLibrary(key,index){
  const entries=trainingLibrary(months,key);
  const labels={ballMastery:'볼 마스터리·코디네이션',basic:'기본',advanced:'심화'};
  const dialog=$('library'), search=$('searchDrills'), list=$('matches');
  $('libraryTitle').textContent=key==='ballMastery'?labels.ballMastery:'기본 + 심화 훈련';
  $('closeLibrary').onclick=()=>dialog.close();
  function select(entry){
    const drill=week()[key][index], links=week()[key+'Video'];
    if((drill.description || drill.point || links[index]) &&
       !confirm('훈련 '+(index+1)+'의 설명, 포인트와 자료를 선택한 내용으로 교체할까요?'))return;
    drill.description=entry.description;
    drill.point=entry.point;
    while(links.length<=index)links.push('');
    links[index]=entry.url;
    dialog.close();
    mark();
    renderDrills(key);
    $(key).querySelectorAll('.exercise')[index].querySelector('textarea').focus();
  }
  function draw(){
    const query=search.value.trim().toLowerCase();
    list.replaceChildren();
    for(const entry of entries){
      const source=monthLabel(entry.date)+' '+entry.week+'주차 · '+labels[entry.key]+' · '+entry.title;
      if(![source,entry.description,entry.point,entry.url].join(' ').toLowerCase().includes(query))continue;
      const card=node('article');
      card.append(node('small',source),node('strong',entry.description||'설명 없는 자료'));
      if(entry.point)card.append(node('p','포인트 · '+entry.point));
      const row=node('div','','row');
      const media=mediaForEditor(entry.url);
      const link=node('a',media.image?'이미지 보기 ↗':'영상 보기 ↗');
      link.href=media.href;
      link.title=entry.url;
      link.target='_blank';
      link.rel='noopener noreferrer';
      row.append(link,button('선택',()=>select(entry)));
      card.append(row);
      list.append(card);
    }
    $('resultCount').textContent=list.childElementCount
      ?list.childElementCount+'개 · '+labels[key]+' 훈련 '+(index+1)+'에 불러오기'
      :query?'검색 결과가 없습니다.':'등록된 자료가 없습니다.';
    list.scrollTop=0;
  }
  search.value='';
  search.oninput=draw;
  draw();
  dialog.showModal();
}

let warmupDirty=false;
async function editWarmups(){
  const form=$('warmupForm'), status=$('warmupState');
  const headers={'X-Training-Editor':'1'};
  $('warmupEditor').hidden=false;
  try{
    const response=await fetch('/api/warmups',{headers});
    if(!response.ok)throw Error('웜업 모음을 불러오지 못했습니다. 로컬 서버를 확인하세요.');
    let version=response.headers.get('X-Revision');
    const items=await response.json();
    const slots=Array.from({length:5},(_,i)=>{
      const row=node('div','','warmupRow');
      const title=node('input'), description=node('textarea'), url=node('input');
      description.rows=2;
      description.placeholder='웜업 설명 (선택)';
      description.setAttribute('aria-label','웜업 설명 '+(i+1));
      description.value=items[i]?.description??'';
      title.placeholder='웜업 제목 '+(i+1);
      url.type='url';
      url.placeholder='https://';
      title.setAttribute('aria-label',title.placeholder);
      url.setAttribute('aria-label','자료 주소 '+(i+1));
      title.value=items[i]?.title??'';
      url.value=items[i]?.url??'';
      row.append(title,description,url,mediaButtons(url));
      $('warmupFields').append(row);
      return {title,description,url};
    });
    form.oninput=()=>{
      warmupDirty=true;
      status.textContent='웜업 모음 저장이 필요합니다.';
    };
    form.onsubmit=async event=>{
      event.preventDefault();
      form.inert=true;
      try{
        const items=warmupItems(slots.map(({title,description,url})=>({title:title.value,description:description.value,url:url.value})));
        const result=await fetch('/api/warmups',{
          method:'POST',headers:{...headers,'Content-Type':'application/json'},
          body:JSON.stringify({items,revision:version})
        });
        if(!result.ok)throw Error(await result.text());
        version=(await result.json()).revision;
        warmupDirty=false;
        status.textContent='웜업 자료 '+items.length+'개를 저장했습니다. 미리보기를 새로고침하세요.';
      }catch(error){status.textContent=error.message;}
      finally{form.inert=false;}
    };
  }catch(error){
    form.querySelector('button').disabled=true;
    status.textContent=error.message;
  }
}
if(local)editWarmups();
