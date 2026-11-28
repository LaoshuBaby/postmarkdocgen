import {readFile} from 'node:fs/promises';
import {execFile} from 'node:child_process';
import {promisify} from 'node:util';
import {fileURLToPath} from 'node:url';
import {dirname} from 'node:path';
import {inflateSync} from 'node:zlib';

export const asset=name=>readFile(new URL(`./assets/${name}`,import.meta.url));
export const inflate=(bytes,limit)=>inflateSync(bytes,{maxOutputLength:limit});
const git=promisify(execFile), root=dirname(fileURLToPath(import.meta.url));
export async function currentCommit() {
  try {
    const {stdout}=await git('git',['rev-parse','--verify','HEAD'],{cwd:root,windowsHide:true,timeout:2500,
      env:{...process.env,GIT_CEILING_DIRECTORIES:dirname(root)}});
    const hash=stdout.trim(); return /^(?:[0-9a-f]{40}|[0-9a-f]{64})$/.test(hash)?hash:null;
  } catch {return null;}
}
export const scenicResource=url=>url;
