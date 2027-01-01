// Paths stored in schedules are relative to the published site root.
function trainingMedia(value, base='https://local.invalid/') {
  if(typeof value!=='string')return null;
  const text=value.trim();
  const relative=/^images\/(?:[\w-]+\/)*[\w.-]+\.(?:png|jpe?g|webp|gif|avif)$/i.test(text);
  if(!relative && !/^https?:\/\//i.test(text))return null;
  try{
    const url=new URL(text,base);
    const image=/\.(?:png|jpe?g|webp|gif|avif|svg)$/i.test(url.pathname)
      || /^\/user-attachments\/assets\//.test(url.pathname) && url.hostname==='github.com';
    return {href:url.href,image};
  }catch{return null;}
}
if(typeof module!=='undefined')module.exports=trainingMedia;
