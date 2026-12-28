import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { randomBytes, webcrypto } from 'node:crypto';
import { runInNewContext } from 'node:vm';
import { build } from './build.mjs';

const source = ['session','admin','app'].map(name =>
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
  runInNewContext(source,{document,location,window:{addEventListener(){},crypto:webcrypto},
    crypto:webcrypto,atob,TextDecoder,TextEncoder,URL,URLSearchParams,publicMonths:bundle.visible,sealed:bundle.sealed});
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
await login(password.normalize('NFD'));
assert.equal(protectedPage['#title'].textContent,'2027-02');
assert.equal(protectedPage['#key'].value,'');
assert.throws(()=>build(data,'   '));
console.log('Password login tests passed');
