import {minutes,calculate, currentQuarter, encouragement} from './attendance.js';

const el = id => document.getElementById(id);
const escape = value => String(value).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;');
const dateLabel = date => date.slice(5).replace('-','/');
const pct = n => n == null ? '—' : n + '%';
const bar = (n,label) => `<progress value="${n}" max="100" aria-label="${label}">${pct(n)}</progress>`;
const gradeName = r => r.grade?.name ?? '일반';
const badge = r => `<span class="badge ${gradeName(r)}">${gradeName(r)}</span>`;
const points = value => value > 0 ? '+' + value : String(value);
const legend = {onTime:'정시',late:'지각',absent:'불참·개인 취소',noShow:'참석 투표 후 무단 불참',future:'예정',review:'확인 필요',pending:'미집계',off:'훈련 취소'};
const status = s => `<span class="status ${s.review?'review':s.type}">${s.review?'확인':s.points == null ? s.label : points(s.points)}</span>`;
const load = async path => {
  const response = await fetch('data/'+path+'.json',{cache:'no-cache'});
  if (!response.ok) throw Error(path);
  return response.json();
};

function overview(q) {
  return `<div class="progress-title"><span>총 ${q.valid}회 중 <b>${q.completed}회</b> 진행</span><strong>${q.progress}%</strong></div>
    ${bar(q.progress,'전체 훈련 진행률')}
    <div class="stats">
      <span>예정 훈련<b>${q.valid+q.cancelled}회</b></span>
      <span>훈련 취소<b>${q.cancelled}회</b></span>
      <span>남은 훈련<b>${q.remaining}회</b></span>
      <span>분기 만점<b>${q.maximum}점</b></span>
    </div>`;
}

function memberCard(r,q,sessions) {
  const title = r.perfect ? '퍼펙트 출석왕' : r.winner ?
    (q.rows[1]?.rank === 1 ? '공동 출석왕' : '출석왕') : '';
  const medal = ['','🥇','🥈','🥉'][r.rank];
  const next = r.next ? r.next.name+'까지 '+r.gap+'점' : '최고 등급 달성';
  return `<details class="member">
    <summary>
      <span class="rank" aria-label="${r.rank}위">${medal || r.rank+'위'}</span>
      <span class="name">${escape(r.nickname)} ${badge(r)}${title ? '<small>🏆 '+title+'</small>' : ''}</span>
      <span class="attendance">출석 ${r.attended}회 · 정시 ${r.onTime}회 · 출석률 ${pct(r.rate)}</span>
      <span class="total">${r.total}점</span><span class="next">${next}</span>
    </summary>
    <div class="personal">
      <div class="stats">
        <span>출석<b>${r.attended}회</b></span><span>정시<b>${r.onTime}회</b></span>
        <span>지각<b>${r.late}회</b></span><span>결석<b>${r.absent+r.noShow}회</b></span>
        <span>참석 투표 후 무단 불참<b>${r.noShow}회</b></span><span>출석률<b>${pct(r.rate)}</b></span>
      </div>
      <div class="progress-title"><span>${q.grades[0].name} 달성률 · ${r.total} / ${q.grades[0].threshold}점</span><strong>${r.percent}%</strong></div>
      ${bar(r.percent,'개인 점수 달성률')}
      <p class="message">${encouragement(r,q)}</p>
      <ol class="records">${r.history.map((s,i)=>`<li>
        <b>${i+1}주차</b> <small>${dateLabel(sessions[i].date)}</small>
        <span>${s.label}${s.points==null?'':`<small>투표 ${s.votePoints}점 + 출석 ${s.attendancePoints}점</small>`}</span><strong>${s.points == null ? '—' : points(s.points)+'점'}</strong>
      </li>`).join('')}</ol>
    </div>
  </details>`;
}

function ranking(q,sessions) {
  const review=q.rows.some(r=>r.history.some(s=>s.review));
  const ready = review || q.completed && q.rows.some(r=>r.pending < q.completed);
  return `<section class="panel">
    <div class="bar"><h2>출석 순위</h2><span class="tag">${q.finished?'최종 순위':'누적 점수 기준'}</span></div>
    ${review?'<p class="hint">확인이 필요한 회차는 점수 합산에서 보류됩니다. 순위와 등급은 잠정 결과입니다.</p>':''}
    ${ready ? `<p class="hint">닉네임을 누르면 주차별 점수와 출석 기록을 볼 수 있어요.</p>
      ${q.rows.map(r=>memberCard(r,q,sessions)).join('')}` :
      '<p class="hint">출석 기록이 집계되면 순위가 표시됩니다.</p>'}
  </section>`;
}

function matrix(q,sessions) {
  return `<details class="panel matrix">
    <summary><h2>회차별 출석 현황</h2><span class="more">자세히 보기</span><span class="less">접기</span></summary>
    <p class="hint">각 칸은 획득 점수입니다. 옆으로 밀어 다른 주차를 확인하세요.</p>
    <div class="grid-scroll" tabindex="0" role="region" aria-label="회원별 출석 점수">
      <table><thead><tr><th scope="col">회원</th>${sessions.map((s,i)=>
        `<th scope="col">${i+1}주차<small>${dateLabel(s.date)}</small></th>`).join('')}</tr></thead>
      <tbody>${q.rows.map(r=>`<tr><th scope="row">${escape(r.nickname)}</th>
        ${r.history.map(s=>`<td title="${s.label}" aria-label="${s.label} ${s.points ?? ''}">${status(s)}</td>`).join('')}</tr>`).join('')}</tbody></table>
    </div>
    <div class="legend">${Object.entries(legend).map(([type,label])=>`<span class="${type}">${label}</span>`).join('')}</div>
  </details>`;
}

function benefits(q) {
  const lowest = q.grades.at(-1);
  return `<section class="panel"><h2>등급별 달성 기준 및 혜택</h2>
    <p class="hint">목표에 도달한 전원에게 가장 높은 등급의 상품 하나를 지급합니다.</p>
    <div class="grades">${q.grades.map(g=>`<article class="${g.name}">
      <h3>${g.icon} ${g.name}</h3><strong>${g.threshold}점 이상</strong>
      <b>${g.prize.toLocaleString('ko-KR')}원 상당</b>
      ${q.rows ? `<span>달성 ${q.rows.filter(r=>r.grade===g).length}명</span>` : ''}
    </article>`).join('')}</div>
    <p class="foot">일반 · ${lowest.threshold}점 미만${q.rows ? ` · ${q.rows.filter(r=>!r.grade).length}명` : ''}</p>
    ${q.cancelled ? '<p class="hint">훈련 취소를 반영한 목표 점수입니다.</p>' : ''}
  </section>`;
}

let settings, members;
async function displayQuarter() {
  const id = el('quarter').value;
  el('sample').hidden = true;
  el('results').replaceChildren();
  el('overview').textContent = '출석 기록을 불러오고 있습니다.';
  try {
    const {sample,sessions} = await load('attendance/'+id);
    if (id !== el('quarter').value) return;
    el('sample').hidden = !sample;
    if (!sessions.length) {
      el('overview').textContent='아직 이 분기에 등록된 훈련이 없습니다.';
      return;
    }
    const q = calculate(settings,members,sessions);
    el('overview').innerHTML = overview(q);
    if (!q.valid) {
      el('overview').textContent='모든 훈련이 취소되어 점수와 등급을 산정하지 않습니다.';
      return;
    }
    el('results').innerHTML = ranking(q,sessions)+matrix(q,sessions)+benefits(q);
  } catch (error) {
    if (id === el('quarter').value) el('overview').textContent='분기별 출석 기록을 불러오지 못했습니다.';
    console.error(error);
  }
}

async function start() {
  settings = await load('attendance/settings');
  const start=minutes(settings.startTime);
  const clock=offset=>new Date((start+offset)*60000).toISOString().slice(11,16);
  const table=rows=>rows.map(([label,n])=>
    `<tr><td>${label}</td><td><b>${points(n)}점</b></td></tr>`).join('');
  el('votes').innerHTML=table([
    ['운동 공지에 참불 투표 시',settings.votePoints],
    ['미투표 또는 참석 투표 후 무단 불참 시',0]
  ]);
  const scores=settings.attendancePoints;
  el('scores').innerHTML=table([
    [clock(0)+'까지',scores.ON_TIME],
    [clock(1)+'~'+clock(30),scores.LATE_30],
    [clock(31)+'~'+clock(60),scores.LATE_60],
    [clock(61)+' 이후',scores.LATE_61],['불참',0]
  ]);
  el('scoring').hidden = false;
  el('formula').textContent = '조정 목표는 기본 목표 점수 × 유효 훈련 횟수 ÷ '+settings.baseSessions+'를 반올림한 값입니다.';
  if (settings.announcementOnly) {
    const grades = settings.grades.map(g => ({...g, threshold:g.target}));
    el('results').innerHTML = benefits({grades});
    return;
  }
  el('quarterPanel').hidden = false;
  members = await load('members');
  const select = el('quarter');
  const ids = [...settings.quarters].sort();
  ids.forEach(id => select.add(new Option(id.replace('-Q','년 ')+'분기',id)));
  select.value = currentQuarter(ids);
  select.disabled = false;
  select.onchange = displayQuarter;
  await displayQuarter();
}
start().catch(error=>{
  el('quarterPanel').hidden = false;
  el('overview').textContent='데이터를 불러오지 못했습니다. 웹 서버를 통해 접속해 주세요.';
  console.error(error);
});
