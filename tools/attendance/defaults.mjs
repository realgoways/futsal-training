// file://에서는 fetch와 ES 모듈 로딩이 제한되므로 기본 설정을 일반 스크립트로 묶습니다.
import {readFileSync,writeFileSync} from 'node:fs';
import {minutes,normalizeRecord,scoreRecord,calculate} from '../../public/js/attendance.js';
const json = name => JSON.parse(readFileSync(new URL('../../public/data/'+name+'.json',import.meta.url),'utf8'));
const text = '// node tools/attendance/defaults.mjs 로 생성\n' +
  'const defaults = '+JSON.stringify({members:json('members'),settings:json('attendance/settings')},null,2)+';\n'+
  [minutes,normalizeRecord,scoreRecord,calculate].map(fn=>fn.toString()).join('\n')+'\n';
writeFileSync(new URL('defaults.js',import.meta.url),text);
