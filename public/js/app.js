const get = selector => document.querySelector(selector);
const link = (month, week) => '#' + month.date + '/' + (week + 1);

const adminMode = new URLSearchParams(location.search).has('admin');
let months = [];

const list = get('#list');

function escapeText(text) {
  return String(text ?? '').replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;');
}

function videoUrl(value) {
  return trainingMedia(value,document.baseURI)?.href.replaceAll('&','&amp;') || '';
}

function videoLinks(value, name) {
  const urls = (Array.isArray(value) ? value : [value]).map(videoUrl).filter(Boolean).slice(0, 3);
  if (!urls.length) return '';
  const links = urls.map((url, i) => {
    const number = urls.length > 1 ? i + 1 : '';
    const image=trainingMedia(url)?.image;
    const label = name + (image?' 참고 이미지':' 참고 영상') + number + ' (새 탭)';
    return `<a class="video-link${image?' image-link':''}" href="${url}" target="_blank" rel="noopener noreferrer" aria-label="${label}" title="${label}">
    <svg viewBox="0 0 24 24" aria-hidden="true">${image ? '<rect x="2" y="3" width="20" height="18" rx="3" fill="none" stroke="currentColor" stroke-width="2"/><circle cx="8" cy="9" r="2" fill="currentColor" stroke="none"/><path d="m3 18 6-5 3 2 4-5 6 7v2H3Z" fill="currentColor" stroke="none"/>' : '<rect x="1" y="4"  width="22" height="16" rx="5" fill="currentColor" stroke="none"/><path d="M10 8l6 4-6 4Z" fill="white" stroke="none"/>'}</svg>
    ${number}</a>`;
  });
  return `<span class="videos">${links.join('')}</span>`;
}

async function renderWarmups(){
  const list=get('#warmup-list');
  get('#warmups').hidden=false;
  try {
    const response=await fetch('data/warmups.json',{cache:'no-cache'});
    if(!response.ok)throw Error('웜업 자료를 불러오지 못했습니다.');
    const items=await response.json();
    const rows=items.filter(item=>item?.title?.trim() && videoUrl(item.url)).slice(0,5);
    if(!rows.length){
      list.textContent='아직 등록된 웜업 자료가 없습니다.';
      return;
    }
    list.innerHTML=rows.map(({title,description,url},i)=>
      `<div class="group-content"><div class="warmup-text"><strong>${escapeText(title)}</strong>
        ${description?.trim() ? `<p>${escapeText(description)}</p>` : ''}</div>${videoLinks(url,'웜업 '+(i+1))}</div>`
    ).join('');
  } catch(error) {
    list.textContent='웜업 자료를 불러오지 못했습니다. 잠시 후 다시 시도해 주세요.';
    console.error(error);
  }
}

function renderGroupDrills() {
  const groups = new Map();
  const drills = collectDrills(months, adminMode);
  if (!adminMode) drills.push(...extraDrills);
  for (const {size, text, video, date, week} of drills) {
    if (!groups.has(size)) groups.set(size, new Map());
    const items = groups.get(size);
    const key = videoUrl(video) || Symbol();
    if (!items.has(key)) items.set(key, {video, descriptions:new Map(), sources:new Map()});
    const item = items.get(key);
    const normalized = text.replace(/\s+/g, ' ');
    if (text && !item.descriptions.has(normalized)) item.descriptions.set(normalized,text);
    if (date) {
      const href = '#' + date + '/' + (week+1);
      const privateMonth = months.find(m => m.date === date)?.isPublic !== true;
      item.sources.set(href, `<a href="${href}" class="${privateMonth ? 'private' : ''}">${Number(date.slice(5))}월 ${week+1}주차</a>`);
    }
  }
  function article({video, descriptions, sources}, size, index) {
    const body = [...descriptions.values()].map(text => `<p>${escapeText(text)}</p>`).join('');
    return `<article class="group-item">
      <div class="group-content">
        <div>${sources.size ? `<div class="group-sources">${[...sources.values()].join('')}</div>` : ''}${body}</div>
        ${videoLinks(video, size+'인 1조 훈련 '+(index+1))}
      </div>
    </article>`;
  }
  const container = get('#group-drills');
  container.hidden = !groups.size;
  container.innerHTML = '<div class="heading"><h2>인원별 훈련 모음</h2></div>' +
    [...groups].sort(([a],[b]) => a-b).map(([size,items]) =>
      `<details class="group-size"><summary>${size}인 1조 <small>${items.size}개</small></summary>
        ${[...items.values()].map((item,i) => article(item,size,i)).join('')}
      </details>`
    ).join('');
}

const calendar = get('#calendar');
function showCalendar(year, currentDate) {
  get('#calendar-title').textContent = year + '년 월 선택';
  const grid = get('#month-grid');
  grid.replaceChildren();
  for (let number = 1; number <= 12; number++) {
    const date = year + '-' + String(number).padStart(2, '0');
    const target = months.find(month => month.date === date);
    const button = document.createElement('button');
    button.textContent = number + '월';
    button.disabled = !target?.weeks.length;
    if (adminMode) {
      const status = document.createElement('small');
      status.className = button.disabled ? 'missing' : target.isPublic === true ? 'published' : 'private';
      status.textContent = button.disabled ? '미등록' : target.isPublic === true ? '공개' : '비공개';
      button.append(status);
    }
    if (date === currentDate) button.setAttribute('aria-current', 'date');
    button.onclick = () => {
      calendar.close();
      location.hash = link(target, 0);
    };
    grid.append(button);
  }
  calendar.showModal();
  grid.querySelector('[aria-current]')?.focus();
}

function render() {
  if (calendar.open) calendar.close();
  if (!months.length) return;
  const [date, number] = location.hash.slice(1).split('/');
  const index = Math.max(0, months.findIndex(m => m.date === date));
  const month = months[index];
  const current = month.weeks[Number(number)-1] ? Number(number)-1 : 0;
  if (adminMode) {
    const isPublic = month.isPublic === true;
    const badge = get('#month-status');
    badge.hidden = false;
    get('#visibility').textContent = isPublic ? '공개 중' : '비공개';
    badge.className = isPublic ? '' : 'private';
    get('#member-link').href = './index.html' + (isPublic ? link(month, current) : '');
  }
  const week = month.weeks[current];
  const title = week.title ?? week[0]; // v1.0.0 백업의 배열 형식도 지원
  const [year, mm] = month.date.split('-');
  const firstDay = new Date(Date.UTC(Number(year), Number(mm)-1, 1)).getUTCDay();
  const sunday = i => 1 + (7-firstDay)%7 + 7*i;
  get('#pick-month').onclick = () => showCalendar(year, month.date);
  get('#date').textContent = year+'년 '+Number(mm)+'월';
  get('#theme').textContent = month.theme;
  get('#goal').textContent = month.goal;
  for (const [selector, offset] of [['#prev',-1],['#next',1]]) {
    const adjacent = months[index+offset];
    get(selector).disabled = !adjacent;
    get(selector).onclick = () => location.hash = link(adjacent,0);
  }
  get('nav').innerHTML = month.weeks.map((_,i) =>
    `<a href="${link(month,i)}" ${i===current?'aria-current="page"':''}>${i+1}주차<small>${Number(mm)}/${sunday(i)}(일)</small></a>`).join('');
  get('#title').textContent = title;
  document.title = adminMode ? 'DEOKSO 관리자 일정' : 'DEOKSO ' + get('#date').textContent+' '+sunday(current)+'일(일) '+(current+1)+'주차 · '+title;
  const rows = session(week);
  const total = rows.reduce((sum,row)=>sum+row[1],0);
  get('#time').innerHTML = `<svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="9"/><path d="M12 6v6l4 2"/></svg>총 ${total}분`;
  list.innerHTML = rows.map(([name,min,description,video],i) => {
    const heading = `<b>${String(i+1).padStart(2,'0')}</b><span class="drill-name">${name}${videoLinks(video,name)}</span><span class="minutes">${min}분</span>`;
    const steps = description?.map(([label,text]) =>
      `<p>${label ? `<strong>${label}</strong>` : ''}${escapeText(text)}</p>`
    ).join('');
    return `<section class="drill">
      <h3 class="drill-heading">${heading}</h3>
      ${steps ? `<div class="steps">${steps}</div>` : ''}
    </section>`;
  }).join('');
}

function showSchedule(data) {
  months = data.slice().sort((a,b) => a.date.localeCompare(b.date));
  get('main').hidden = !months.length;
  get('#empty').hidden = !!months.length;
  get('#admin-bar').hidden = !adminMode;
  get('.page-tabs').hidden = !adminMode;
  renderGroupDrills();
  renderWarmups();
  if (!months.length) return;
  get('.brand').href = link(months[0],0);
  get('.brand').title = '첫 훈련 일정으로 이동';
  render();
}

window.addEventListener('hashchange',render);
const published = publicMonths.filter(month => month.isPublic === true);
if (adminMode) {
  requestKey(drafts => showSchedule([...published, ...drafts]));
} else {
  showSchedule(published);
}
