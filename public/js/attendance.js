export function currentQuarter(quarters, now = new Date()) {
  const parts = new Intl.DateTimeFormat('en-US', {
    timeZone: 'Asia/Seoul', year:'numeric', month:'numeric'
  }).formatToParts(now);
  const part = type => parts.find(p => p.type === type).value;
  const id = part('year') + '-Q' + Math.ceil(Number(part('month')) / 3);
  return quarters.find(q => q >= id) ?? quarters.at(-1);
}

export function calculate(settings, members, sessions) {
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

export function encouragement(row, quarter) {
  const {next, gap, total, pending, grade} = row;
  const {remaining, maxPerSession, maximum} = quarter;
  if (row.perfect) return '퍼펙트 출석왕! 모든 훈련에서 만점을 받았어요.';
  if (pending) return '미집계 기록이 있어요. 입력 후 점수와 등급이 달라질 수 있습니다.';
  if (!remaining) return '이번 분기 훈련이 끝났어요. 함께해 주셔서 고맙습니다!';
  if (next) {
    if (gap > remaining * maxPerSession) return '남은 훈련만으로는 다음 등급에 도달하기 어려워요. 마지막까지 함께해요!';
    if (gap <= maxPerSession) return '다음 훈련에 사전 신청하고 정시 출석하면 ' + next.name + ' 달성!';
    return next.name + ' 달성까지 ' + gap + '점 남았어요!';
  }
  return grade.name + ' 등급을 달성했어요!' +
    (total + remaining * maxPerSession === maximum ? ' 퍼펙트 출석왕에 도전해 보세요!' : '');
}
