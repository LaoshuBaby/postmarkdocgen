import {boundedBytes} from '../bytes.mjs';
export const currentCommit=()=>BUILD_COMMIT;
export async function asset(name) {
  const res=await fetch('/'+name);
  if(!res.ok) throw Error(`Missing asset: ${name}`);
  return new Uint8Array(await res.arrayBuffer());
}
export const inflate=(bytes,limit)=>boundedBytes(new Blob([bytes]).stream().pipeThrough(new DecompressionStream('deflate')),limit);
// The optional Caddy fetch route only accepts known Japan Post detail IDs and image paths.
export function scenicResource(value) {
  const url=new URL(value);
  return url.pathname.endsWith('/detail.php') ? `/imports/jp/detail/${url.searchParams.get('id')}` : '/imports/jp'+url.pathname;
}
