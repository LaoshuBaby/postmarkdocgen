import http from 'node:http';
import https from 'node:https';
import {lookup} from 'node:dns/promises';
import {isIP,BlockList} from 'node:net';
import {diagramLimit} from './public/model.mjs';
import {issue} from './public/i18n.mjs';

const special=new BlockList(), global6=new BlockList();
for(const [ip,prefix] of [['0.0.0.0',8],['10.0.0.0',8],['100.64.0.0',10],['127.0.0.0',8],['169.254.0.0',16],['172.16.0.0',12],['192.0.0.0',24],['192.0.2.0',24],['192.88.99.0',24],['192.168.0.0',16],['198.18.0.0',15],['198.51.100.0',24],['203.0.113.0',24],['224.0.0.0',3]]) special.addSubnet(ip,prefix,'ipv4');
global6.addSubnet('2000::',3,'ipv6');
for(const [ip,prefix] of [['2001::',23],['2001:db8::',32],['2002::',16],['3fff::',20]]) special.addSubnet(ip,prefix,'ipv6');
const publicIP=ip=>isIP(ip)===4 ? !special.check(ip,'ipv4') : isIP(ip)===6 && global6.check(ip,'ipv6') && !special.check(ip,'ipv6');
function publicLookup(host,options,done) {
  lookup(host,{all:true,verbatim:true}).then(records=>{
    if(!records.length || !records.every(r=>publicIP(r.address))) return done(issue('imageLink'));
    if(options.all) done(null,records); else done(null,records[0].address,records[0].family);
  },done);
}

export async function remoteStamp(value) {
  const signal=AbortSignal.timeout(15000);
  try {
    let u=new URL(value);
    for(let hop=0;hop<4;hop++) {
      const host=u.hostname.replace(/^\[|\]$/g,'');
      if(!['http:','https:'].includes(u.protocol)||u.port||u.username||u.password||!host|| (isIP(host)&&!publicIP(host))) throw issue('imageLink');
      const transport=u.protocol==='https:'?https:http;
      const r=await new Promise((ok,fail)=>transport.get(u,{agent:false,lookup:publicLookup,signal,headers:{Accept:'image/png,image/jpeg'}},ok).on('error',fail));
      try {
        if([301,302,303,307,308].includes(r.statusCode)&&r.headers.location) { u=new URL(r.headers.location,u); continue; }
        if(r.statusCode!==200) throw issue('imageLink');
        if(Number(r.headers['content-length'])>diagramLimit) throw issue('imageSize');
        const chunks=[]; let length=0;
        for await(const b of r) { length+=b.length; if(length>diagramLimit) throw issue('imageSize'); chunks.push(b); }
        const b=Buffer.concat(chunks);
        if(b.length>=33 && b.readBigUInt64BE()===0x89504e470d0a1a0an && b.toString('ascii',12,16)==='IHDR') {
          const pixels=b.readUInt32BE(16)*b.readUInt32BE(20); if(!pixels || pixels>16000000) throw issue('pixels');
          return `data:image/png;base64,${b.toString('base64')}`;
        }
        if(b[0]===255 && b[1]===216 && b[2]===255) return `data:image/jpeg;base64,${b.toString('base64')}`;
        throw issue('imageLink');
      } finally {r.destroy();}
    }
    throw issue('imageLink');
  } catch(e) {throw e.notice?e:issue('imageLink');}
}
