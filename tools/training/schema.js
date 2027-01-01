'use strict';
const resolveMedia=typeof module==='undefined'?trainingMedia:require('../../public/js/media.js');
const fields = ['ballMastery','basic','advanced'];
function sundays(date) {
  const [year,m] = date.split('-').map(Number);
  const last = new Date(year,m,0).getDate();
  const days=[];
  for(let d=1;d<=last;d++) if(new Date(year,m-1,d).getDay()===0) days.push(d);
  return days;
}
const validMonth = date => /^[2-9]\d{3}-(0[1-9]|1[0-2])$/.test(date);
function validate(data) {
  if (!Array.isArray(data) || !data.length) throw Error('private/program.json 형식의 파일을 선택하세요.');
  const dates = new Set();
  for (const m of data) {
    if (!validMonth(m.date) || dates.has(m.date) || typeof m.isPublic!=='boolean' ||
        !Array.isArray(m.weeks) || !m.weeks.length || m.weeks.length>sundays(m.date).length ||
        typeof m.theme!=='string' || typeof m.goal!=='string') throw Error('월별 일정 형식 또는 중복된 연월을 확인하세요.');
    dates.add(m.date);
    for(const w of m.weeks){
      if(typeof w.title!=='string'||typeof w.mission!=='string')throw Error('주차별 제목 또는 미션을 확인하세요.');
      for (const k of fields) {
        const links=w[k+'Video'];
        if(!Array.isArray(w[k]) || !w[k].every(d=>typeof d.description==='string' && (d.point==null || typeof d.point==='string')) ||
           !Array.isArray(links) || !links.every(v=>typeof v==='string'))throw Error('훈련 설명과 영상 배열을 확인하세요.');
      }
    }
  }
}
if(typeof module !== 'undefined') module.exports={validate};

// Keep the first matching drill in program order, including unpublished weeks.
function trainingLibrary(months, target){
  const keys=target==='ballMastery'?['ballMastery']:['basic','advanced'];
  const entries=new Map();
  for(const month of months){
    month.weeks.forEach((week,index)=>{
      for(const key of keys){
        week[key+'Video'].forEach((value,i)=>{
          const url=value.trim();
          if(!resolveMedia(url))return;
          const drill=week[key][i];
          const first=entries.get(url);
          if(first && (first.hasDrill || !drill))return;
          entries.set(url,{
            url,description:drill?.description??'',point:drill?.point??'',hasDrill:!!drill,
            date:month.date,week:index+1,title:week.title,key
          });
        });
      }
    });
  }
  return [...entries.values()];
}
if(typeof module !== 'undefined')module.exports.trainingLibrary=trainingLibrary;

function warmupItems(items){
  if(!Array.isArray(items)||items.length>5)throw Error('웜업 영상은 최대 5개입니다.');
  return items.map(({title,description="",url},i)=>{
    if(typeof title!=='string'||typeof url!=='string')throw Error('제목과 자료 링크를 확인하세요.');
    title=title.trim();
    url=url.trim();
    if(typeof description!=='string')throw Error('웜업 설명을 확인하세요.');
    description=description.trim();
    if(!title&&!description&&!url)return null;
    if(!title||!resolveMedia(url))throw Error((i+1)+'번 제목과 자료 링크를 확인하세요.');
    return description ? {title,description,url} : {title,url};
  }).filter(Boolean);
}
if(typeof module!=='undefined')module.exports.warmupItems=warmupItems;
