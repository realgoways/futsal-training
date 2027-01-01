import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { randomBytes, webcrypto } from 'node:crypto';
import { runInNewContext } from 'node:vm';
import { build } from './build.mjs';

const source = ['session','media','admin','groups','app'].map(name =>
  readFileSync(new URL('./public/js/'+name+'.js',import.meta.url),'utf8')).join('\n');
const key = randomBytes(32);
const month = (date,isPublic) => ({
  date, isPublic, theme:date, goal:'', weeks:[{ title:date, basic:[], advanced:[], mission:'' }]
});
const data = [month('2027-01',true),month('2027-02',false),month('2027-03',true),
  month('2027-04'),month('2027-05','true')];
const result = build(data,key);
assert.deepEqual(result.visible,[data[0],data[2]]);
assert(!JSON.stringify(result).includes('2027-02'));

function page(bundle,search,hash='#2027-02/1') {
  const nodes={};
  const element=()=>({focus(){},setAttribute(){},showModal(){},close(){},
    replaceChildren(){this.buttons=[]},append(b){(this.buttons ??= []).push(b)},querySelector(){return this}});
  const document={querySelector:s=>nodes[s]??=element(),createElement:element};
  const location={search,hash};
  runInNewContext(source,{document,location,fetch:async()=>({ok:true,json:async()=>[]}),window:{addEventListener(){},crypto:webcrypto},
    crypto:webcrypto,atob,TextDecoder,TextEncoder,URL,URLSearchParams,extraDrills:bundle.extraDrills,publicMonths:bundle.visible,sealed:bundle.sealed});
  return {nodes,location};
}
const member=page(result,'');
assert.equal(member.nodes['#title'].textContent,'2027-01');
member.nodes['#next'].onclick();
assert.equal(member.location.hash,'#2027-03/1');
member.nodes['#pick-month'].onclick();
assert.equal(member.nodes['#month-grid'].buttons[1].disabled,true);
const admin=page(result,'?admin').nodes;
assert.equal(admin['#gate'].hidden,false);
assert(!admin['#title']);
const submit=async value=>{
  admin['#key'].value=value;
  await admin['#gate'].onsubmit({preventDefault(){}});
};
await submit(randomBytes(32).toString('base64'));
assert(!admin['#title']);
await submit(key.toString('base64'));
assert.equal(admin['#title'].textContent,'2027-02');
assert.equal(admin['#visibility'].textContent,'비공개');
assert.equal(admin['#member-link'].href,'./index.html');
assert.equal(member.nodes['#admin-bar'].hidden,true);
assert.equal(member.nodes['.page-tabs'].hidden,true);
assert.equal(admin['.page-tabs'].hidden,false);
const publicAdmin=page(result,'?admin','#2027-03/1').nodes;
publicAdmin['#key'].value=key.toString('base64');
await publicAdmin['#gate'].onsubmit({preventDefault(){}});
assert.equal(publicAdmin['#member-link'].href,'./index.html#2027-03/1');
admin['#pick-month'].onclick();
assert.equal(admin['#month-status'].className,'private');
assert.equal(publicAdmin['#visibility'].textContent,'공개 중');
assert.deepEqual(admin['#month-grid'].buttons.slice(0,6).map(b=>b.buttons[0].textContent),
  ['공개','비공개','공개','비공개','비공개','미등록']);
assert(!member.nodes['#month-status']);
assert(member.nodes['#month-grid'].buttons.every(b=>!b.buttons));
assert.equal(admin['#month-grid'].buttons.filter(b=>!b.disabled).length,5);
assert(page(build([data[1]],key),'').nodes.main.hidden);
console.log('Schedule visibility and admin access tests passed');

const password = '테스트 ' + randomBytes(16).toString('hex');
const protectedPage = page(build(data,password),'?admin').nodes;
async function login(value) {
  protectedPage['#key'].value = value;
  await protectedPage['#gate'].onsubmit({preventDefault(){}});
}
await login(key.toString('base64'));
assert(!protectedPage['#title']);
assert(!protectedPage['.page-tabs']);
await login(password.normalize('NFD'));
assert.equal(protectedPage['#title'].textContent,'2027-02');
assert.equal(protectedPage['#key'].value,'');
assert.throws(()=>build(data,'   '));
console.log('Password login tests passed');

const fixtures=[month('2027-01',true),month('2027-02',false)];
Object.assign(fixtures[0].weeks[0],{
  basic:[{description:'기본 동작'},{description:'(2인 1조) 첫 연습'},{description:'3인1조 두 번째'}],
  basicVideo:['https://example.org/skip','', 'https://example.org/third'],
  advanced:[{description:'(교대, 5인 1조)'},{description:'12인 1조'}]
});
fixtures[1].weeks[0].ballMastery=[{description:'4인 1조 비공개 훈련'}];
fixtures[1].weeks[0].ballMasteryVideo=['https://example.org/four'];
fixtures[1].weeks[0].basic=[{description:'3인 1조  두 번째',point:'숨긴 포인트'},{description:'3인 1조 다른 설명'}];
fixtures[1].weeks[0].basicVideo=['https://example.org/third','https://example.org/third'];
const groupData=build(fixtures,key);
assert(!JSON.stringify(groupData.extraDrills).includes('숨긴 포인트'));
assert(!JSON.stringify(groupData.extraDrills).includes('2027-02'));
const html=page(groupData,'').nodes['#group-drills'].innerHTML;
assert.equal((html.match(/class="group-item"/g)||[]).length,4);
assert.equal((html.match(/<details/g)||[]).length,4);
assert.equal((html.match(/<article class="group-item"/g)||[]).length,4);
assert.match(html,/example.org\/third/);
assert.doesNotMatch(html,/example.org\/skip|2027-02|숨긴 포인트|<details[^>]* open/);
assert(!html.split('첫 연습')[1].split('</article>')[0].includes('video-link'));
assert.match(html,/인원별 훈련 모음/);
assert.match(html,/비공개 훈련/);
assert.match(html,/다른 설명/);
assert.match(html,/\(교대\)/);
assert.equal(html.match(/두 번째/g).length,1);
assert.equal(html.match(/example.org\/third/g).length,1);
assert.doesNotMatch(html,/\(2인 1조\)|3인1조/);
const locked=page(groupData,'?admin').nodes;
assert(!locked['#group-drills']);
locked['#key'].value=key.toString('base64');
await locked['#gate'].onsubmit({preventDefault(){}});
assert.match(locked['#group-drills'].innerHTML,/비공개 훈련/);
assert.match(locked['#group-drills'].innerHTML,/#2027-02\/1" class="private"/);
console.log('Group drill tests passed');

const mediaWeek=month('2027-01',true);
mediaWeek.weeks[0].basicVideo=['images/training/photo.png','https://example.org/watch','https://example.org/file.JPG?v=1'];
const mediaHTML=page({...result,visible:[mediaWeek]},'','#2027-01/1').nodes['#list'].innerHTML;
assert.equal(mediaHTML.match(/class="video-link image-link"/g)?.length,2);
assert.equal(mediaHTML.match(/class="video-link"/g)?.length,1);
