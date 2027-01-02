'use strict';
const $ = id => document.getElementById(id);
if (location.protocol !== 'file:') {
  document.body.textContent = '로컬 전용 도구입니다. tools/attendance/index.html 파일을 직접 열어주세요.';
  throw Error('Local files only');
}
let {members, settings} = defaults;
const books = new Map();
const lastDate = new WeakMap();
const dirty = new Set();
const downloaded = new Set();
let memberSource = '기본 회원', settingsSource = '기본 점수';
const current = () => books.get($('quarter').value);
const selected = () => current()?.sessions.find(s => s.date === $('session').value);
const quarterOf = date => date.slice(0,4)+'-Q'+Math.ceil(Number(date.slice(5,7))/3);
const points = n => n == null ? '—' : n+'점';
const season = id => id.replace('-Q','년 ')+'분기';

function validate(id,book,roster,config) {
  if (!Array.isArray(book?.sessions)) throw Error(id+'의 sessions를 확인하세요.');
  for (const s of book.sessions) {
    if (quarterOf(s.date)!==id || !Number.isFinite(Date.parse(s.date)) ||
        new Date(s.date).toISOString().slice(0,10)!==s.date) throw Error(id+'에 맞지 않는 날짜가 있습니다.');
    if (s.records!=null && (typeof s.records!=='object'||Array.isArray(s.records))) throw Error('records 형식을 확인하세요.');
    for (const code of Object.values(s.records||{})) {
      scoreRecord(config,code,s.startTime);
    }
  }
  calculate(config,roster,book.sessions);
}

function updateFooter() {
  const id=$('quarter').value;
  $('filename').textContent=id+'.json';
  $('save').disabled=!current();
  $('state').textContent=dirty.has(id)?'변경됨 · 다운로드 필요':downloaded.has(id)?'다운로드 요청 완료':current()?'불러온 기록':'분기 파일 미선택';
  for(const opt of $('quarter').options) opt.textContent=season(opt.value)+(dirty.has(opt.value)?' •':'');
}

function markChanged() {
  dirty.add($('quarter').value);
  $('notice').textContent='';
  updateFooter();
}

function showQuarters(preferred) {
  const ids=[...new Set([...settings.quarters,...books.keys()])].sort();
  $('quarter').replaceChildren(...ids.map(id=>new Option(season(id),id)));
  if(ids.includes(preferred)) $('quarter').value=preferred;
  $('sources').textContent=memberSource+' '+members.length+'명 · '+settingsSource;
  showDates();
}

function showDates(preferred) {
  const book=current();
  const sessions=book?.sessions||[];
  $('empty').hidden=!!book;
  $('options').hidden=!book;
  $('sample').checked=book?.sample===true;
  $('session').disabled=!sessions.length;
  $('session').replaceChildren(...sessions.map((s,i)=>new Option((i+1)+'주차 · '+s.date,s.date)));
  if(!sessions.length) $('session').add(new Option('등록된 날짜 없음',''));
  $('session').value=preferred||lastDate.get(book)||sessions.find(s=>s.status==='SCHEDULED')?.date||sessions.at(-1)?.date||'';
  $('newDate').hidden=!!sessions.length;
  $('toggleDate').setAttribute('aria-expanded',String(!$('newDate').hidden));
  $('date').value='';
  updateFooter();
  showSession();
}

function showSession() {
  const s=selected();
  $('sheet').hidden=!s;
  $('status').disabled=!s;
  $('status').value=s?.status||'';
  if(!s) return;
  lastDate.set(current(),s.date);
  const cancelled=s.status==='CANCELLED';
  $('all').disabled=cancelled;
  $('startTime').value=s.startTime??settings.startTime;
  $('startTime').disabled=cancelled;
  $('info').textContent=cancelled?'팀 훈련 취소로 집계에서 제외됩니다. 기존 기록은 보관됩니다.':
    s.status==='SCHEDULED'?'출석을 선택하면 이 훈련이 진행 완료로 바뀝니다. 전원 정시 출석은 참석 투표 기준입니다.':
    '전원 정시 출석은 참석 투표 기준입니다. 미집계는 점수와 결석에 포함되지 않습니다.';
  const roster=new Set(members.map(m=>m.id));
  const extra=Object.keys(s.records||{}).filter(id=>!roster.has(id)).length;
  if(extra) $('info').textContent+=' 명단에 없는 '+extra+'명의 기록도 유지됩니다. 회원 파일을 확인하세요.';
  $('rows').replaceChildren(...members.map(({id,nickname})=>{
    const row=document.createElement('div');
    row.className='line';
    const name=document.createElement('b');
    name.textContent=nickname;
    const controls=document.createElement('div');
    controls.className='record-fields';
    const record=normalizeRecord(s.records?.[id]);
    function choice(label,options,value){
      const select=document.createElement('select');
      select.setAttribute('aria-label',nickname+' '+label);
      for(const [code,text] of Object.entries(options))select.add(new Option(text,code));
      select.value=value??'';
      select.disabled=cancelled;
      controls.append(select);
      return select;
    }
    const vote=choice('투표',{'':'투표 확인 전',YES:'참석 투표',NO:'불참 투표',NONE:'미투표'},record.vote);
    const state=choice('출석',{'':'미집계',TIME:'시각 입력',ON_TIME:'정시 출석',LATE_30:'1~30분 지각',
      LATE_60:'31~60분 지각',LATE_61:'61분 이상 지각',ABSENT:'불참',CANCELLED:'사전 취소',NO_SHOW:'무단 불참',
      ...(record.attendance==='LATE_UNKNOWN'?{LATE_UNKNOWN:'지각 시간 확인 필요'}:{})},record.attendance);
    const time=document.createElement('input');
    time.type='time';
    time.setAttribute('aria-label',nickname+' 출석 시각');
    time.value=record.time??'';
    time.disabled=cancelled;
    time.hidden=state.value!=='TIME';
    controls.append(time);
    function change(){
      time.hidden=state.value!=='TIME';
      s.records??={};
      const next={...record,vote:vote.value||null,attendance:state.value||null};
      if(state.value==='TIME')next.time=time.value;
      else delete next.time;
      s.records[id]=vote.value||state.value?next:null;
      markChanged();
      if(s.status==='SCHEDULED' && state.value){
        s.status='COMPLETED';
        $('status').value=s.status;
        $('info').textContent='진행 완료로 변경했습니다. 투표와 실제 출석을 모두 확인하세요.';
      }
      preview();
    }
    vote.onchange=state.onchange=time.oninput=change;
    row.append(name,controls,document.createElement('b'),document.createElement('b'));
    return row;
  }));
  preview();
}

function preview() {
  const sessions=current().sessions;
  const index=sessions.indexOf(selected());
  const q=calculate(settings,members,sessions);
  const scores=new Map(q.rows.map(r=>[r.id,r]));
  let attended=0,pending=0;
  members.forEach(({id},i)=>{
    const r=scores.get(id);
    const score=r.history[index];
    if(['onTime','late'].includes(score.type)) attended++;
    if(score.pending) pending++;
    const cells=$('rows').children[i].children;
    cells[2].textContent=score.review?'확인 필요':points(score.points);
    cells[2].title=score.label;
    if(score.review||score.points!=null){
      const detail=document.createElement('small');
      detail.textContent=score.review?score.label:'투표 '+score.votePoints+' + 출석 '+score.attendancePoints;
      cells[2].append(detail);
    }
    cells[3].textContent=points(r.total);
    const grade=document.createElement('small');
    grade.textContent=r.grade?.name||'일반';
    cells[3].append(grade);
  });
  const unresolved=[];
  sessions.forEach((session,i)=>{
    const n=q.rows.filter(r=>r.history[i].review).length;
    if(n)unresolved.push(session.date+' ('+n+'명)');
  });
  $('review').textContent=unresolved.length?'확인 필요 · '+unresolved.join(', ')+' · 해당 회차의 개인 점수는 보류됩니다.':'';
  $('counts').textContent='출석 '+attended+'명 · 미집계 및 확인 필요 '+pending+'명 · 분기 만점 '+q.maximum+'점';
}

$('open').onclick=()=>$('files').click();
$('files').onchange=async event=>{
  const files=Array.from(event.target.files);
  event.target.value='';
  if(!files.length)return;
  $('open').disabled=true;
  try{
    const loaded=new Map();
    for(const file of files){
      const match=file.name.match(/^(members|settings|\d{4}-Q[1-4])(?: \(\d+\)| \d+)?\.json$/i);
      if(!match)throw Error('members.json, settings.json 또는 2027-Q1.json 형식의 파일을 선택하세요.');
      const key=match[1].includes('-')?match[1].toUpperCase():match[1].toLowerCase();
      if(loaded.has(key))throw Error('같은 종류의 파일은 한 번에 하나만 선택하세요.');
      loaded.set(key,JSON.parse((await file.text()).replace(/^\uFEFF/,'')));
    }
    const roster=loaded.has('members')?loaded.get('members'):members;
    const config=loaded.has('settings')?loaded.get('settings'):settings;
    if(!Array.isArray(roster)||!roster.length||roster.some(m=>!m.nickname||!m.id||Object.hasOwn(Object.prototype,m.id)))throw Error('회원 ID와 닉네임을 확인하세요.');
    if(!config?.attendancePoints||!config.grades?.length||!config.quarters?.length||!(config.baseSessions>0))
      throw Error('최신 settings.json을 사용하세요.');
    const incoming=[...loaded].filter(([name])=>name.includes('-'));
    const merged=new Map([...books,...incoming]);
    calculate(config,roster,[]);
    for(const [id,book] of merged)validate(id,book,roster,config);
    if (incoming.some(([,book])=>book.sessions.some(s=>
      Object.keys(s.records||{}).length && !roster.some(m=>Object.hasOwn(s.records,m.id))
    ))) throw Error('출석 기록과 일치하는 회원 ID가 없습니다. 해당 members.json도 함께 불러오세요.');
    if(incoming.some(([id])=>dirty.has(id))&&!confirm('선택한 분기에 다운로드하지 않은 변경이 있습니다. 불러온 파일로 대체할까요?'))return;
    members=roster;
    settings=config;
    if(loaded.has('members'))memberSource='members.json';
    if(loaded.has('settings'))settingsSource='settings.json';
    for(const [id,book] of incoming){
      books.set(id,book);
      dirty.delete(id);
      downloaded.delete(id);
    }
    showQuarters(incoming[0]?.[0]||$('quarter').value);
    $('notice').textContent=files.length+'개 파일을 불러왔습니다.';
  }catch(error){
    $('notice').textContent=error instanceof SyntaxError?'JSON 파일 형식을 확인하세요.':error.message;
  }finally{$('open').disabled=false;}
};
$('quarter').onchange=()=>showDates();
$('session').onchange=showSession;
$('startTime').onchange=()=>{
  const s=selected();
  if(!$('startTime').value){$('startTime').value=s.startTime??settings.startTime;return;}
  s.startTime=$('startTime').value;
  markChanged();
  preview();
};
$('status').onchange=()=>{
  selected().status=$('status').value;
  markChanged();
  showSession();
};
$('sample').onchange=()=>{
  current().sample=$('sample').checked;
  markChanged();
};
$('all').onclick=()=>{
  const s=selected();
  if(members.some(m=>s.records?.[m.id]!=null&&s.records[m.id]!=='ON_TIME') &&
    !confirm(s.date+'의 기존 출석 상태를 전원 정시 출석으로 바꿀까요?'))return;
  s.status='COMPLETED';
  s.records??={};
  for(const m of members)s.records[m.id]={vote:'YES',attendance:'ON_TIME'};
  markChanged();
  showSession();
};
$('create').onclick=()=>{
  books.set($('quarter').value,{sample:false,sessions:[]});
  markChanged();
  showDates();
};
$('toggleDate').onclick=()=>{
  $('newDate').hidden=!$('newDate').hidden;
  $('toggleDate').setAttribute('aria-expanded',String(!$('newDate').hidden));
};
$('add').onclick=()=>{
  const date=$('date').value;
  const sessions=current().sessions;
  if(!date||quarterOf(date)!==$('quarter').value)return alert('선택한 분기에 해당하는 날짜를 입력하세요.');
  if(sessions.some(s=>s.date===date))return alert('이미 등록된 날짜입니다.');
  sessions.push({date,status:'SCHEDULED',records:Object.fromEntries(members.map(m=>[m.id,null]))});
  sessions.sort((a,b)=>a.date.localeCompare(b.date));
  markChanged();
  showDates(date);
};
$('save').onclick=()=>{
  const id=$('quarter').value;
  validate(id,current(),members,settings);
  const url=URL.createObjectURL(new Blob([JSON.stringify(current(),null,2)+'\n'],{type:'application/json'}));
  const link=document.createElement('a');
  link.href=url;
  link.download=id+'.json';
  link.click();
  setTimeout(()=>URL.revokeObjectURL(url),30000);
  dirty.delete(id);
  downloaded.add(id);
  updateFooter();
};
window.addEventListener('beforeunload',event=>{
  if(!dirty.size)return;
  event.preventDefault();
  event.returnValue='';
});
showQuarters();
