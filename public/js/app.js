const get = selector => document.querySelector(selector);
const link = (month, week) => '#' + month.date + '/' + (week + 1);

const list = get('#list');

const toggleAll = get('#toggle-all');

function syncToggle() {
  const expanded = !list.querySelector('details:not([open])');
  const label = expanded ? '전체 닫기' : '전체 펼치기';
  toggleAll.title = label;
  toggleAll.setAttribute('aria-label', label);
  toggleAll.setAttribute('aria-expanded', String(expanded));
}

toggleAll.onclick = () => {
  const open = !!list.querySelector('details:not([open])');
  for (const item of list.querySelectorAll('details')) item.open = open;
  syncToggle();
};
list.addEventListener('toggle', syncToggle, true);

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

function render() {
  const [date, number] = location.hash.slice(1).split('/');
  const index = Math.max(0, months.findIndex(m => m.date === date));
  const month = months[index];
  const current = month.weeks[Number(number)-1] ? Number(number)-1 : 0;
  const week = month.weeks[current];
  const title = week.title ?? week[0]; // v1.0.0 백업의 배열 형식도 지원
  const [year, mm] = month.date.split('-');
  const firstDay = new Date(Date.UTC(Number(year), Number(mm)-1, 1)).getUTCDay();
  const sunday = i => 1 + (7-firstDay)%7 + 7*i;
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
  document.title = 'DEOKSO ' + get('#date').textContent+' '+sunday(current)+'일(일) '+(current+1)+'주차 · '+title;
  const rows = session(week);
  const total = rows.reduce((sum,row)=>sum+row[1],0);
  get('#time').innerHTML = `<svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="9"/><path d="M12 6v6l4 2"/></svg>총 ${total}분`;
  const firstDrill = rows.findIndex(row => row[2]?.length);
  list.innerHTML = rows.map(([name,min,description,video],i) => {
    const heading = `<b>${String(i+1).padStart(2,'0')}</b><span class="drill-name">${name}${videoLinks(video,name)}</span><span class="minutes">${min}분</span>`;
    if (!description?.length) return `<div class="fixed-row">${heading}</div>`;
    return `<details ${i===firstDrill?'open':''}><summary>${heading}<svg viewBox="0 0 24 24"><path d="m6 9 6 6 6-6"/></svg></summary><div class="steps">
      ${description.map(([label,text]) => `<p>${label ? `<strong>${label}</strong>` : ''}${text}</p>`).join('')}
    </div></details>`;
  }).join('');
  syncToggle();
  get('#share').onclick = () => share(new URL(link(month,current),location.href).href);
}

let timer;
async function share(url) {
  try {
    if (navigator.share) return await navigator.share({title:document.title,url});
    await navigator.clipboard.writeText(url);
    const status = get('[role=status]');
    status.textContent = '훈련 링크를 복사했습니다.';
    status.hidden = false;
    clearTimeout(timer);
    timer = setTimeout(()=> status.hidden=true,2200);
  } catch(error) {
    if(error.name !== 'AbortError') prompt('훈련 링크를 복사하세요.',url);
  }
}
window.addEventListener('hashchange',render);
render();
