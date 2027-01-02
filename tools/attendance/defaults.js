// node tools/attendance/defaults.mjs 로 생성
const defaults = {
  "members": [
    {
      "id": "m01",
      "nickname": "초록별"
    },
    {
      "id": "m02",
      "nickname": "달콩"
    },
    {
      "id": "m03",
      "nickname": "슛돌이"
    },
    {
      "id": "m04",
      "nickname": "바람개비"
    },
    {
      "id": "m05",
      "nickname": "민트볼"
    },
    {
      "id": "m06",
      "nickname": "구름킥"
    },
    {
      "id": "m07",
      "nickname": "햇살"
    },
    {
      "id": "m08",
      "nickname": "번개"
    },
    {
      "id": "m09",
      "nickname": "산들"
    },
    {
      "id": "m10",
      "nickname": "라임"
    }
  ],
  "settings": {
    "announcementOnly": true,
    "quarters": [
      "2027-Q1",
      "2027-Q2",
      "2027-Q3",
      "2027-Q4"
    ],
    "baseSessions": 12,
    "grades": [
      {
        "name": "DIAMOND",
        "target": 100,
        "prize": 30000,
        "icon": "💎"
      },
      {
        "name": "GOLD",
        "target": 90,
        "prize": 20000,
        "icon": "🥇"
      },
      {
        "name": "SILVER",
        "target": 80,
        "prize": 10000,
        "icon": "🥈"
      }
    ],
    "startTime": "08:00",
    "votePoints": 2,
    "attendancePoints": {
      "ON_TIME": 10,
      "LATE_30": 8,
      "LATE_60": 6,
      "LATE_61": 4
    }
  }
};
function minutes(time){
  if(typeof time!=='string'||!/^([01]\d|2[0-3]):[0-5]\d$/.test(time))throw Error('시각을 HH:MM 형식으로 확인하세요.');
  return Number(time.slice(0,2))*60+Number(time.slice(3));
}
function normalizeRecord(record){
  if(record==null)return {vote:null,attendance:null};
  if(typeof record==='string'){
    const legacy={
      ON_TIME:['YES','ON_TIME'], LATE:['YES','LATE_UNKNOWN'],
      WALK_IN:[null,'ON_TIME'], WALK_IN_LATE:[null,'LATE_UNKNOWN'],
      ABSENT:[null,'ABSENT'], CANCELLED:['YES','CANCELLED'], NO_SHOW:['YES','NO_SHOW']
    };
    if(!Object.hasOwn(legacy,record))throw Error('알 수 없는 기존 출석 코드');
    const [vote,attendance]=legacy[record];
    return {vote,attendance,legacy:record};
  }
  if(typeof record!=='object'||Array.isArray(record))throw Error('출석 기록 형식을 확인하세요.');
  return record;
}
function scoreRecord(settings,record,startTime=settings.startTime){
  const {vote=null,attendance=null,time}=normalizeRecord(record);
  const votes={YES:'참석 투표',NO:'불참 투표',NONE:'미투표'};
  const labels={ON_TIME:'정시 출석',LATE_30:'1~30분 지각',LATE_60:'31~60분 지각',LATE_61:'61분 이상 지각',
    LATE_UNKNOWN:'지각 구간 확인 필요',ABSENT:'불참',CANCELLED:'사전 취소',NO_SHOW:'무단 불참'};
  if(vote!==null&&!Object.hasOwn(votes,vote))throw Error('투표 상태를 확인하세요.');
  let band=attendance;
  if(band==='TIME' && time){
    const delay=minutes(time)-minutes(startTime);
    band=delay<=0?'ON_TIME':delay<=30?'LATE_30':delay<=60?'LATE_60':'LATE_61';
  }
  if(band!==null && band!=='TIME'&&!Object.hasOwn(labels,band))throw Error('출석 상태를 확인하세요.');
  const invalid=(['NO_SHOW','CANCELLED'].includes(band)&&vote!=='YES')||(band==='ABSENT'&&vote==='YES');
  const type=band==='ON_TIME'?'onTime':band?.startsWith('LATE_')?'late':
    band==='NO_SHOW'?'noShow':['ABSENT','CANCELLED'].includes(band)?'absent':'pending';
  const pending=vote===null||type==='pending'||band==='LATE_UNKNOWN'||invalid;
  const review=pending && (vote!==null||attendance!==null);
  const votePoints=vote===null||invalid||type==='pending'?null:vote==='NONE'||band==='NO_SHOW'?0:settings.votePoints;
  const attendancePoints=type==='pending'||band==='LATE_UNKNOWN'?null:settings.attendancePoints[band]??0;
  const label=invalid?'투표와 불참 사유 확인 필요':!review&&pending?'미집계':
    (votes[vote]??'투표 확인 필요')+' · '+(attendance==='TIME'&&time?time+' ':'')+(labels[band]??'출석 확인 필요');
  return {type,label,review,pending,votePoints,attendancePoints,points:pending?null:votePoints+attendancePoints};
}
function calculate(settings, members, sessions) {
  const {baseSessions,attendancePoints,votePoints}=settings;
  minutes(settings.startTime);
  if(![votePoints,...['ON_TIME','LATE_30','LATE_60','LATE_61'].map(k=>attendancePoints?.[k])].every(v=>Number.isInteger(v)&&v>=0))
    throw Error('투표 및 출석 점수 설정을 확인하세요.');
  const maxPerSession=votePoints+attendancePoints.ON_TIME;
  const dates = new Set();
  for (const session of sessions) {
    if (!['SCHEDULED','COMPLETED','CANCELLED'].includes(session.status) ||
        !/^\d{4}-\d\d-\d\d$/.test(session.date) || dates.has(session.date)) {
      throw Error('훈련 날짜와 상태를 확인하세요.');
    }
    minutes(session.startTime??settings.startTime);
    dates.add(session.date);
  }
  const completed = sessions.filter(s => s.status === 'COMPLETED').length;
  const cancelled = sessions.filter(s => s.status === 'CANCELLED').length;
  const valid = sessions.length - cancelled;
  const remaining = valid - completed;
  const maximum = valid * maxPerSession;
  const grades = settings.grades.map(g => ({
    ...g, threshold: Math.round(g.target * valid / baseSessions)
  })).sort((a,b) => b.target - a.target);
  const ids = new Set(members.map(m => m.id));
  if (ids.size !== members.length) throw Error('중복 회원 ID');
  const rows = members.map(member => {
    const counts = {onTime:0, late:0, absent:0, noShow:0, pending:0};
    let total = 0;
    const history = sessions.map(s => {
      if (s.status === 'CANCELLED') return {type:'off',label:'훈련 취소'};
      if (s.status === 'SCHEDULED') return {type:'future',label:'예정'};
      const score=scoreRecord(settings,s.records?.[member.id],s.startTime);
      if(score.pending)counts.pending++;
      if(score.type!=='pending')counts[score.type]++;
      total+=score.points??0;
      return score;
    });
    const attended = counts.onTime + counts.late;
    const grade = completed ? grades.find(g => total >= g.threshold) : undefined;
    const next = [...grades].reverse().find(g => total < g.threshold);
    return {...member, ...counts, history, total, grade, next, attended,
      rate:completed ? Math.round(attended * 100 / completed) : null,
      gap:next ? next.threshold - total : 0,
      percent:valid ? Math.min(100, Math.floor(total * 100 / grades[0].threshold)) : 0};
  }).sort((a,b) => b.total - a.total);

  const finished = completed > 0 && !remaining && rows.every(r => !r.pending);
  rows.forEach((r,i) => {
    r.rank = i && rows[i-1].total === r.total ? rows[i-1].rank : i+1;
    r.winner = finished && r.rank === 1;
    r.perfect = finished && r.total === maximum;
  });
  return {rows,grades,completed,cancelled,valid,remaining,maximum,maxPerSession,finished,
    progress:valid ? Math.round(completed * 100 / valid) : 0};
}
