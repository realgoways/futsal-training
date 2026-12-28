const get = selector => document.querySelector(selector);
const link = (month, week) => '#' + month.date + '/' + (week + 1);

const adminMode = new URLSearchParams(location.search).has('admin');
let months = [];

const list = get('#list');

function escapeText(text) {
  return String(text ?? '').replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;');
}

function videoUrl(value) {
  if (typeof value !== 'string' || !value.trim()) return '';
  let url;
  try {
    url = new URL(value);
  } catch {
    return '';
  }
  if (!['https:', 'http:'].includes(url.protocol)) return '';
  return url.href.replaceAll('&', '&amp;');
}

function videoLinks(value, name) {
  const urls = (Array.isArray(value) ? value : [value]).map(videoUrl).filter(Boolean).slice(0, 3);
  if (!urls.length) return '';
  const links = urls.map((url, i) => {
    const number = urls.length > 1 ? i + 1 : '';
    const label = name + ' 참고 영상' + number + ' (새 탭)';
    return `<a class="video-link" href="${url}" target="_blank" rel="noopener noreferrer" aria-label="${label}" title="${label}">
    <svg viewBox="0 0 24 24" aria-hidden="true"><rect x="1" y="4" width="22" height="16" rx="5" fill="currentColor" stroke="none"/><path d="M10 8l6 4-6 4Z" fill="white" stroke="none"/></svg>
    ${number}</a>`;
  });
  return `<span class="videos">${links.join('')}</span>`;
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
