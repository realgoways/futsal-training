import collectDrills from './public/js/groups.js';
import { readFileSync, writeFileSync, existsSync } from 'node:fs';
import { randomBytes, createCipheriv, pbkdf2Sync } from 'node:crypto';
import { fileURLToPath } from 'node:url';

export function build(months, credential) {
  let key = credential;
  let derivation = {};
  if (typeof credential === 'string') {
    const password = credential.trim().normalize('NFC');
    if (!password || /[\r\n]/.test(password)) throw Error('비밀번호를 한 줄로 입력하세요.');
    const salt = randomBytes(16);
    const iterations = 600000;
    key = pbkdf2Sync(password, salt, iterations, 32, 'sha256');
    derivation = {salt:salt.toString('base64'), iterations};
  }
  const dates = new Set();
  for (const month of months) {
    if (!/^\d{4}-(0[1-9]|1[0-2])$/.test(month.date) || dates.has(month.date) ||
        !Array.isArray(month.weeks) || !month.weeks.length) {
      throw Error('월 형식, 중복 여부와 주차를 확인하세요. ' + month.date);
    }
    dates.add(month.date);
  }
  const visible = months.filter(m => m.isPublic === true);
  const drafts = months.filter(m => m.isPublic !== true);
  const iv = randomBytes(12);
  const cipher = createCipheriv('aes-256-gcm', key, iv);
  const encrypted = Buffer.concat([
    cipher.update(JSON.stringify(drafts), 'utf8'), cipher.final(), cipher.getAuthTag()
  ]);
  return {
    visible,
    extraDrills: collectDrills(drafts),
    sealed: {...derivation, iv: iv.toString('base64'), data: encrypted.toString('base64')}
  };
}

export function renderProgram(months) {
  const path = name => new URL(name, import.meta.url);
  const passwordFile = path('private/admin-password.txt');
  const password = existsSync(passwordFile) ? readFileSync(passwordFile, 'utf8').trim() : '';
  const output = path('public/data/sealed.js');
  if (!password && existsSync(output) && readFileSync(output,'utf8').includes('"salt":')) {
    throw Error('관리자 비밀번호를 private/admin-password.txt에 입력하세요.');
  }
  const credential = password || Buffer.from(readFileSync(path('private/admin-key.txt'), 'utf8').trim(), 'base64');
  const {visible, extraDrills, sealed} = build(months, credential);
  const program =
    '// 자동 생성 파일입니다. private/program.json 수정 후 node build.mjs 실행\n' +
    'const publicMonths = ' + JSON.stringify(visible,null,2) + ';\n' +
    'const extraDrills = ' + JSON.stringify(extraDrills,null,2) + ';\n';
  return {program, encrypted:'const sealed = ' + JSON.stringify(sealed) + ';\n',visible};
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const path = name => new URL(name, import.meta.url);
  const months = JSON.parse(readFileSync(path('private/program.json'), 'utf8'));
  const {program, encrypted, visible} = renderProgram(months);
  writeFileSync(path('public/data/program.js'),program);
  writeFileSync(path('public/data/sealed.js'),encrypted);
  console.log('공개 %d개월, 전체 %d개월', visible.length, months.length);
}
