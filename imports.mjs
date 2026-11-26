import {normalize} from './public/model.mjs';
import {issue} from './public/i18n.mjs';
import {importScenic} from './scenic.mjs';

// Resolve once per import. Editable form state contains the actual image, so
// changing a field or saving the prefilled form doesn't fetch the page again.
export async function resolveForm(input) {
  if(!input || typeof input!=='object' || Array.isArray(input)) throw issue('object');
  const {scenicUrl,...rest}=input;
  const f=normalize(rest);
  if(!scenicUrl) return f;
  const imported=await importScenic(scenicUrl);
  return normalize({...f,postOffice:f.postOffice||imported.postOffice,stampImage:f.stampImage||imported.stampImage,
    stampNames:[...f.stampNames,'風景印']});
}
