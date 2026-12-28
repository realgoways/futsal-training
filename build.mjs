import { readFileSync, writeFileSync, existsSync } from 'node:fs';
import { randomBytes, createCipheriv } from 'node:crypto';
import { fileURLToPath } from 'node:url';

export function build(months, key) {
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
    sealed: {iv: iv.toString('base64'), data: encrypted.toString('base64')}
  };
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const path = name => new URL(name, import.meta.url);
  const months = JSON.parse(readFileSync(path('private/program.json'), 'utf8'));
  const keyFile = path('private/admin-key.txt');
  if (!existsSync(keyFile)) {
    if (!process.argv.includes('--init')) throw Error('관리자 키가 없습니다. 백업한 키를 복원하세요.');
    writeFileSync(keyFile, randomBytes(32).toString('base64')+'\n', {mode:0o600, flag:'wx'});
  }
  const key = Buffer.from(readFileSync(keyFile, 'utf8').trim(), 'base64');
  const {visible, sealed} = build(months, key);
  writeFileSync(path('public/data/program.js'),
    '// 자동 생성 파일입니다. private/program.json 수정 후 node build.mjs 실행\n' +
    'const publicMonths = ' + JSON.stringify(visible,null,2) + ';\n');
  writeFileSync(path('public/data/sealed.js'), 'const sealed = ' + JSON.stringify(sealed) + ';\n');
  console.log('공개 %d개월, 전체 %d개월', visible.length, months.length);
}
