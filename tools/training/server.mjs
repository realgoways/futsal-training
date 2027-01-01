import {createServer} from 'node:http';
import {createHash, randomUUID} from 'node:crypto';
import {readFileSync, writeFileSync, renameSync, mkdirSync, rmSync} from 'node:fs';
import {extname} from 'node:path';
import {renderProgram} from '../../build.mjs';
import schema from './schema.js';

const host='127.0.0.1:8787';
const path=name=>new URL('../../'+name,import.meta.url);
const source='private/program.json';
const warmups='public/data/warmups.json';
const revision=bytes=>createHash('sha256').update(bytes).digest('hex');
const mime={'.html':'text/html; charset=utf-8','.js':'text/javascript','.css':'text/css','.json':'application/json','.svg':'image/svg+xml','.png':'image/png','.jpg':'image/jpeg','.jpeg':'image/jpeg','.webp':'image/webp','.gif':'image/gif','.avif':'image/avif'};
const editor=['index.html','editor.js','schema.js','editor.css'].map(name=>'tools/training/'+name);
editor.push('tools/attendance/editor.css');

function save(months,expected){
  schema.validate(months);
  const {program,encrypted}=renderProgram(months);
  const json=JSON.stringify(months,null,2)+'\n';
  const files=[[source,json],['public/data/program.js',program],['public/data/sealed.js',encrypted]];
  const id=randomUUID();
  const staged=files.map(([name,data])=>({
    name,data,old:readFileSync(path(name)),temp:path(name+'.'+id+'.tmp')
  }));
  if(revision(staged[0].old)!==expected)return null;
  const changed=[];
  try{
    for(const f of staged)writeFileSync(f.temp,f.data,{flag:'wx',mode:f.name===source?0o600:0o644});
    for(const f of staged){
      renameSync(f.temp,path(f.name));
      changed.push(f);
    }
  }catch(error){
    for(const f of changed)writeFileSync(path(f.name),f.old);
    throw error;
  }finally{
    for(const f of staged)rmSync(f.temp,{force:true});
  }
  return {revision:revision(json)};
}

createServer(async(req,res)=>{
  function reply(status,data='',type='text/plain; charset=utf-8'){
    res.writeHead(status,{'Content-Type':type,'Cache-Control':'no-store','X-Frame-Options':'DENY','X-Content-Type-Options':'nosniff'});
    res.end(data);
  }
  if(req.headers.host!==host)return reply(403);
  const route=req.url.split('?')[0];
  if(route==='/api/image'){
    if(req.method!=='POST'||req.headers.origin!=='http://'+host||req.headers['x-training-editor']!=='1')return reply(403);
    try{
      const chunks=[];
      let size=0;
      for await(const chunk of req){
        size+=chunk.length;
        if(size>10*1024*1024)return reply(413,'이미지는 10MB까지 가능합니다.');
        chunks.push(chunk);
      }
      const bytes=Buffer.concat(chunks);
      const signature=bytes.subarray(0,12).toString('hex');
      const ext=signature.startsWith('89504e470d0a1a0a')?'png':
        signature.startsWith('ffd8ff')?'jpg':
        /^52494646.{8}57454250/.test(signature)?'webp':'';
      if(!ext||req.headers['content-type']!==mime['.'+ext])return reply(400,'PNG, JPG, WebP 파일을 선택하세요.');
      const name='images/training/'+randomUUID()+'.'+ext;
      mkdirSync(path('public/images/training'),{recursive:true});
      writeFileSync(path('public/'+name),bytes,{flag:'wx'});
      return reply(201,name);
    }catch{return reply(500,'이미지를 저장하지 못했습니다.');}
  }
  const isWarmups=route==='/api/warmups';
  if(route==='/api/program'||isWarmups){
    if(req.headers['x-training-editor']!=='1')return reply(403);
    try{
      if(req.method==='GET'){
        const bytes=readFileSync(path(isWarmups?warmups:source));
        res.setHeader('X-Revision',revision(bytes));
        return reply(200,bytes,mime['.json']);
      }
      if(req.method!=='POST'||req.headers.origin!=='http://'+host||req.headers['content-type']!=='application/json')return reply(403);
      const chunks=[];
      let size=0;
      for await(const chunk of req){
        size+=chunk.length;
        if(size>5000000)return reply(413,'파일 크기가 5MB를 초과합니다.');
        chunks.push(chunk);
      }
      const {months,items,revision:expected}=JSON.parse(Buffer.concat(chunks).toString());
      if(isWarmups){
        if(revision(readFileSync(path(warmups)))!==expected)return reply(409,'웜업 모음이 변경되었습니다. 새로고침 후 다시 확인하세요.');
        const json=JSON.stringify(schema.warmupItems(items),null,2)+'\n';
        const temp=path(warmups+'.'+randomUUID()+'.tmp');
        try{
          writeFileSync(temp,json,{flag:'wx'});
          renameSync(temp,path(warmups));
        }finally{rmSync(temp,{force:true});}
        return reply(200,JSON.stringify({revision:revision(json)}),mime['.json']);
      }
      const result=save(months,expected);
      if(!result)return reply(409,'다른 곳에서 원본을 수정했습니다. 작업 내용을 다운로드한 뒤 새로고침하세요.');
      return reply(200,JSON.stringify(result),mime['.json']);
    }catch(error){
      console.error(error.message);
      return reply(400,'처리하지 못했습니다. 서버 터미널에서 오류를 확인하세요.');
    }
  }
  if(req.method!=='GET')return reply(405);
  if(route==='/'){
    res.writeHead(302,{Location:'/tools/training/index.html'});
    return res.end();
  }
  const name=route==='/public/'?'public/index.html':route.slice(1);
  if(!editor.includes(name)&&!/^public\/(?:[\w-]+\/)*[\w-]+\.\w+$/.test(name))return reply(404);
  try{reply(200,readFileSync(path(name)),mime[extname(name)]||'application/octet-stream');}
  catch{reply(404);}
}).listen(8787,'127.0.0.1',()=>console.log('훈련 입력 도구 http://'+host+'/'));
