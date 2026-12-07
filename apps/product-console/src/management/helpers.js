import { parseDocument } from './model.js';

export const STORAGE_KEY = 'outrise:management-preview:md:v1';
export function readDrafts(storage) {
  const parsed = JSON.parse(storage.getItem(STORAGE_KEY) || '{}');
  if (!parsed || Array.isArray(parsed) || typeof parsed !== 'object') throw new Error('invalid_drafts');
  for (const [id, raw] of Object.entries(parsed)) {
    if (typeof raw !== 'string' || parseDocument(raw).meta.id !== id) throw new Error('invalid_drafts');
  }
  return parsed;
}
export function commitDraft(storage, initial, id, raw, expected, validate = () => {}) {
  const drafts = readDrafts(storage);
  if ((drafts[id] || initial[id] || null) !== expected) throw new Error('conflict');
  if (parseDocument(raw).meta.id !== id) throw new Error('invalid_identity');
  const next = { ...drafts, [id]: raw };
  validate(next);
  storage.setItem(STORAGE_KEY, JSON.stringify(next));
  return next;
}
export function readRoute(hash, data, defaultBrand) {
  const query = new URLSearchParams(hash.replace(/^#/, ''));
  const entity = data.byId[query.get('entity')];
  let brandId = query.get('brand') || defaultBrand;
  let product = data.byId[query.get('product')];
  if (entity?.kind === 'spu') product = entity;
  if (entity?.kind === 'sku') product = data.byId[entity.parent];
  if (entity?.kind === 'brand') brandId = entity.id;
  if (entity?.kind === 'product_line') brandId = entity.parent;
  if (product?.kind === 'spu') brandId = product.brand.id;
  if (!data.brands.some(item => item.id === brandId)) brandId = data.brands[0]?.id || '';
  const page = product?.kind === 'spu' ? 'product' : query.get('page') === 'profile' || entity?.kind === 'brand' ? 'profile' : 'catalog';
  const skuId = entity?.kind === 'sku' ? entity.id : query.get('sku');
  const sku = data.byId[skuId];
  const line = entity?.kind === 'product_line' ? entity : data.byId[query.get('line')];
  return {
    brand: brandId, page, product: page === 'product' ? product.id : '',
    tab: ['facts', 'skus', 'media'].includes(query.get('tab')) ? query.get('tab') : 'facts',
    section: ['basic', 'story', 'identity', 'sources'].includes(query.get('section')) ? query.get('section') : 'basic',
    line: line?.kind === 'product_line' && line.parent === brandId ? line.id : '',
    sku: sku?.kind === 'sku' && sku.parent === product?.id ? sku.id : '',
  };
}
export function routeHash(route) {
  const query = new URLSearchParams();
  for (const key of ['brand', 'page', 'product', 'tab', 'section', 'line', 'sku']) if (route[key]) query.set(key, route[key]);
  return '#' + query.toString();
}
export function formatValue(value, t) {
  if (value === undefined || value === null || value === '') return t.missing;
  if (typeof value === 'boolean') return value ? t.yes : t.no;
  if (Array.isArray(value)) return value.join(' · ');
  if (typeof value === 'object') return 'value' in value ? String(value.value) + ' ' + (value.unit || '') : Object.values(value).join(' × ');
  return String(value);
}
export function downloadMd(document) {
  const url = URL.createObjectURL(new Blob([document.raw], { type: 'text/markdown;charset=utf-8' }));
  const anchor = globalThis.document.createElement('a'); anchor.href = url; anchor.download = document.id + '.md';
  anchor.click(); setTimeout(() => URL.revokeObjectURL(url), 1000);
}
