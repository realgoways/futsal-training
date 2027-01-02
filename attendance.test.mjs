import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {scoreRecord,calculate,currentQuarter,encouragement} from './public/js/attendance.js';

const json = path => JSON.parse(readFileSync(new URL('./public/data/'+path+'.json',import.meta.url),'utf8'));
const settings=json('attendance/settings');
const members=json('members');
const {sessions}=json('attendance/2027-Q1');
const one=members.slice(0,1);
const series=(codes,count=12)=>Array.from({length:count},(_,i)=>({
  date:'2027-01-'+String(i+1).padStart(2,'0'),
  status:i<codes.length?'COMPLETED':'SCHEDULED',
  records:{m01:codes[i]??null}
}));

test('분기 선택은 한국 시간 기준이며 시작 전과 종료 후도 처리한다',()=>{
  const q=settings.quarters;
  assert.equal(currentQuarter(q,new Date('2026-12-29')),'2027-Q1');
  assert.equal(currentQuarter(q,new Date('2027-03-31T15:00:00Z')),'2027-Q2');
  assert.equal(currentQuarter(q,new Date('2028-01-01')),'2027-Q4');
});
test('가상 기록은 8회 진행, 공동 2위, 미진행 4회',()=>{
  const roster=Array.from({length:10},(_,i)=>({id:'test'+i}));
  const rounds=series(Array(8).fill('ON_TIME')).map((session,i)=>({
    ...session, records:Object.fromEntries(roster.map(({id},j)=>[id,
      j===0 || (j<=2 && i<7) ? 'ON_TIME' : j<=2 ? {vote:'YES',attendance:'LATE_30'} : 'NO_SHOW'
    ]))
  }));
  const q=calculate(settings,roster,rounds);
  assert.deepEqual([q.completed,q.valid,q.progress,q.remaining,q.maximum],[8,12,67,4,144]);
  assert.deepEqual(q.rows.slice(0,4).map(r=>r.rank),[1,2,2,4]);
  assert.equal(q.rows.length,10);
  assert.equal(q.rows[0].total,96);
  assert.equal(q.rows[0].gap,4);
  assert.equal(q.rows[0].history[8].type,'future');
  assert(!q.rows.some(r=>r.winner));
  assert.equal(q.rows.at(-1).percent,0);
});
const record=(vote,attendance)=>({vote,attendance});
test('투표와 출석 13가지 조합 및 불참 투표 후 지각',()=>{
  for(const [vote,state,expected] of [
    ['YES','ON_TIME',12],['YES','LATE_30',10],['YES','LATE_60',8],['YES','LATE_61',6],
    ['YES','CANCELLED',2],['YES','NO_SHOW',0],['NO','ABSENT',2],['NO','ON_TIME',12],
    ['NONE','ON_TIME',10],['NONE','LATE_30',8],['NONE','LATE_60',6],['NONE','LATE_61',4],
    ['NONE','ABSENT',0],['NO','LATE_61',6]
  ]){
    const result=scoreRecord(settings,record(vote,state));
    assert.equal(result.points,expected,vote+' '+state);
    assert.equal(result.votePoints+result.attendancePoints,expected);
  }
});
test('시각 경계 및 시작 시각 변경',()=>{
  for(const [time,n] of [['07:59',10],['08:00',10],['08:01',8],['08:30',8],['08:31',6],['09:00',6],['09:01',4]]){
    assert.equal(scoreRecord(settings,{vote:'NONE',attendance:'TIME',time}).points,n);
  }
  const data=series([{vote:'YES',attendance:'TIME',time:'09:31'}]);
  data[0].startTime='09:00';
  assert.equal(calculate(settings,one,data).rows[0].total,8);
  assert.throws(()=>scoreRecord(settings,{vote:'YES',attendance:'TIME',time:'08:60'}));
});
test('투표만 한 결석과 미집계, 무단 불참, 기존 지각 기록',()=>{
  const records=[record('NO','ABSENT'),'NO_SHOW','CANCELLED',null,'LATE','WALK_IN','WALK_IN_LATE','ABSENT'];
  const r=calculate(settings,one,series(records)).rows[0];
  assert.deepEqual([r.total,r.attended,r.rate,r.noShow,r.absent,r.pending],[4,3,38,1,3,5]);
  assert.equal(r.history[3].review,false);
  assert(r.history.slice(4,8).every(s=>s.review && s.points===null));
  assert.equal(r.history[1].points,0);
});
test('기준 직전과 달성 시점, 등급 달성률',()=>{
  for(const [value,name,gap] of [[79,undefined,1],[80,'SILVER',10],[89,'SILVER',1],[90,'GOLD',10],[99,'GOLD',1],[100,'DIAMOND',0]]){
    const odd=value%2;
    const records=Array(Math.floor(value/10)).fill(record('NONE','ON_TIME'));
    if(odd)records.push(record('NONE','LATE_30'));
    const config=structuredClone(settings);
    // Current scores are even. Exercise odd boundaries via a configurable one-point vote.
    if(odd){config.votePoints=1;records.push(record('NO','ABSENT'));}
    const r=calculate(config,one,series(records)).rows[0];
    assert.deepEqual([r.total,r.grade?.name,r.gap,r.percent],[value,name,gap,value]);
  }
  assert.deepEqual(settings.grades.map(g=>g.prize),[30000,20000,10000]);
});
test('훈련 취소만 목표와 만점을 낮추며 개인 취소는 결석 처리',()=>{
  const rounds=series(['ON_TIME','CANCELLED','ON_TIME']);
  rounds[2].status='CANCELLED';
  const q=calculate(settings,one,rounds);
  assert.deepEqual(q.grades.map(g=>g.threshold),[92,83,73]);
  assert.deepEqual([q.completed,q.remaining,q.maximum,q.rows[0].rate,q.rows[0].total],[2,9,132,50,14]);
  assert.equal(q.rows[0].history[2].type,'off');
});
test('회차 수 변경, 빈 분기 및 전 회차 취소',()=>{
  const q=calculate(settings,one,series([],8));
  assert.deepEqual(q.grades.map(g=>g.threshold),[67,60,53]);
  for(const data of [[],series([],8).map(s=>({...s,status:'CANCELLED'}))]){
    const empty=calculate(settings,one,data);
    assert.equal(empty.progress,0);
    assert.equal(empty.rows[0].rate,null);
    assert(!empty.rows[0].perfect && !empty.rows[0].grade);
  }
});
test('다음 훈련 달성 가능성과 잔여 점수가 부족한 경우를 구분',()=>{
  const q=calculate(settings,one,series(Array(7).fill('ON_TIME')));
  assert.match(encouragement(q.rows[0],q),/다음 훈련/);
  const lost=calculate(settings,one,series(Array(8).fill(record('NONE','ABSENT'))));
  assert.match(encouragement(lost.rows[0],lost),/어려워요/);
});
test('미집계가 있으면 타이틀 보류, 최종 만점 동점은 모두 퍼펙트 출석왕',()=>{
  const rounds=series(Array(12).fill('ON_TIME'));
  const pair=members.slice(0,2);
  assert(!calculate(settings,pair,rounds).finished);
  for(const s of rounds)s.records.m02='ON_TIME';
  const q=calculate(settings,pair,rounds);
  assert(q.rows.every(r=>r.rank===1 && r.perfect && r.winner));
});

test('1분기 출석부의 완료 횟수와 회원별 점수가 입력 기록과 일치한다',()=>{
  const completed=sessions.filter(s=>s.status==='COMPLETED');
  const q=calculate(settings,members,sessions);
  assert.equal(q.completed,completed.length);
  for(const r of q.rows){
    const expected=completed.reduce((sum,s)=>sum+(scoreRecord(settings,s.records?.[r.id],s.startTime).points??0),0);
    assert.equal(r.total,expected);
  }
});
