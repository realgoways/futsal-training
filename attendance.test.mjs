import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {calculate,currentQuarter,encouragement} from './public/js/attendance.js';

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
      j===0 || (j<=2 && i<7) ? 'ON_TIME' : j<=2 ? 'LATE' : 'NO_SHOW'
    ]))
  }));
  const q=calculate(settings,roster,rounds);
  assert.deepEqual([q.completed,q.valid,q.progress,q.remaining,q.maximum],[8,12,67,4,144]);
  assert.deepEqual(q.rows.slice(0,4).map(r=>r.rank),[1,2,2,4]);
  assert.equal(q.rows.length,10);
  assert.equal(q.rows[0].total,96);
  assert.equal(q.rows[0].gap,14);
  assert.equal(q.rows[0].history[8].type,'future');
  assert(!q.rows.some(r=>r.winner));
  assert.equal(q.rows.at(-1).percent,0);
});
test('7가지 상태와 미집계 구분, 결석은 무단 불참을 포함한다',()=>{
  const q=calculate(settings,one,series([...Object.keys(settings.scores),null]));
  const r=q.rows[0];
  assert.deepEqual([r.total,r.attended,r.onTime,r.late,r.absent,r.noShow,r.rate,r.pending],[33,4,2,2,2,1,50,1]);
  assert.equal(r.history[7].type,'pending');
});
test('기준 직전과 달성 시점, JSON의 점수 변경',()=>{
  for(const [value,name,gap] of [[89,undefined,1],[90,'SILVER',20],[109,'SILVER',1],[110,'GOLD',20],[129,'GOLD',1],[130,'DIAMOND',0]]){
    const config=structuredClone(settings);
    config.scores.TEST={points:value,type:'onTime'};
    const r=calculate(config,one,series(['TEST'])).rows[0];
    assert.equal(r.grade?.name,name);
    assert.equal(r.gap,gap);
  }
});
test('훈련 취소만 목표와 만점을 낮추며 개인 취소는 결석 처리',()=>{
  const rounds=series(['ON_TIME','CANCELLED','ON_TIME']);
  rounds[2].status='CANCELLED';
  const q=calculate(settings,one,rounds);
  assert.deepEqual(q.grades.map(g=>g.threshold),[119,101,83]);
  assert.deepEqual([q.completed,q.remaining,q.maximum,q.rows[0].rate,q.rows[0].total],[2,9,132,50,12]);
  assert.equal(q.rows[0].history[2].type,'off');
});
test('회차 수 변경, 빈 분기 및 전 회차 취소',()=>{
  const q=calculate(settings,one,series([],8));
  assert.deepEqual(q.grades.map(g=>g.threshold),[87,73,60]);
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
  const lost=calculate(settings,one,series(Array(8).fill('ABSENT')));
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
    const expected=completed.reduce((sum,s)=>sum+(settings.scores[s.records?.[r.id]]?.points??0),0);
    assert.equal(r.total,expected);
  }
});
