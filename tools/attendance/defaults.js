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
        "target": 130,
        "prize": 30000,
        "icon": "💎"
      },
      {
        "name": "GOLD",
        "target": 110,
        "prize": 20000,
        "icon": "🥇"
      },
      {
        "name": "SILVER",
        "target": 90,
        "prize": 10000,
        "icon": "🥈"
      }
    ],
    "scores": {
      "ON_TIME": {
        "label": "참석 투표 + 정시 출석",
        "points": 12,
        "type": "onTime"
      },
      "LATE": {
        "label": "참석 투표 + 지각",
        "points": 10,
        "type": "late"
      },
      "WALK_IN": {
        "label": "참석 투표 없이 정시 출석",
        "points": 9,
        "type": "onTime"
      },
      "WALK_IN_LATE": {
        "label": "참석 투표 없이 지각",
        "points": 7,
        "type": "late"
      },
      "ABSENT": {
        "label": "불참",
        "points": 0,
        "type": "absent"
      },
      "CANCELLED": {
        "label": "참석 투표 후 개인 취소",
        "points": 0,
        "type": "absent"
      },
      "NO_SHOW": {
        "label": "참석 투표 후 무단 불참",
        "points": -5,
        "type": "noShow"
      }
    }
  }
};
function calculate(settings, members, sessions) {
  const {scores, baseSessions} = settings;
  const maxPerSession = Math.max(...Object.values(scores).map(s => s.points));
  const dates = new Set();
  for (const session of sessions) {
    if (!['SCHEDULED','COMPLETED','CANCELLED'].includes(session.status) ||
        !/^\d{4}-\d\d-\d\d$/.test(session.date) || dates.has(session.date)) {
      throw Error('훈련 날짜와 상태를 확인하세요.');
    }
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
      const code = s.records?.[member.id];
      if (code == null) {
        counts.pending++;
        return {type:'pending',label:'미집계'};
      }
      if (!Object.hasOwn(scores,code)) throw Error('알 수 없는 출석 코드');
      const score = scores[code];
      counts[score.type]++;
      total += score.points;
      return score;
    });
    const attended = counts.onTime + counts.late;
    const grade = completed ? grades.find(g => total >= g.threshold) : undefined;
    const next = [...grades].reverse().find(g => total < g.threshold);
    return {...member, ...counts, history, total, grade, next, attended,
      rate:completed ? Math.round(attended * 100 / completed) : null,
      gap:next ? next.threshold - total : 0,
      percent:maximum ? Math.max(0, Math.round(total * 100 / maximum)) : 0};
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
