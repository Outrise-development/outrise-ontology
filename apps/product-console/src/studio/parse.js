import { parseDocument } from '../../shared/protocol.js';

export { parseDocument };

const fixturePrefix = '/examples/inuk/';

function project(doc) {
  return {
    ...doc.meta,
    fields: doc.meta.fields || {},
    sources: doc.meta.sources || (doc.meta.source ? [doc.meta.source] : []),
    blocks: doc.blocks.map((block) => ({ ...block, title: block.attrs.title || '' })),
    body: doc.raw.slice(doc.bodyOffset),
    raw: doc.raw,
  };
}

/** Pure projection shared by the Vite loader and Node acceptance tests. */
export function buildStudioData(rawDocuments, mediaUrls, {
  productId = 'spu_inuk_navi',
  strategyId = 'strategy_inuk_navi',
} = {}) {
  const documents = Object.values(rawDocuments).map((raw) => project(parseDocument(raw)));
  const byId = Object.create(null);
  for (const doc of documents) {
    if (byId[doc.id]) throw new Error('duplicate_fixture_id:' + doc.id);
    byId[doc.id] = doc;
  }
  const product = byId[productId];
  const strategy = byId[strategyId];
  if (!product || product.kind !== 'spu') throw new Error('missing_fixture_product:' + productId);
  if (!strategy || strategy.kind !== 'strategy') throw new Error('missing_fixture_strategy:' + strategyId);

  const applicableIds = new Set([product.id]);
  let parent = product;
  while (parent.parent) {
    if (applicableIds.has(parent.parent)) throw new Error('fixture_hierarchy_cycle');
    parent = byId[parent.parent];
    if (!parent) throw new Error('missing_fixture_parent');
    applicableIds.add(parent.id);
  }
  const brand = parent.kind === 'brand' ? parent : null;
  if (!brand) throw new Error('missing_fixture_brand');
  const skus = documents.filter((doc) => doc.kind === 'sku' && doc.parent === product.id);
  for (const sku of skus) applicableIds.add(sku.id);

  const urlsByKey = Object.fromEntries(Object.entries(mediaUrls).map(([path, url]) => {
    const normalized = path.replace(/\\/g, '/');
    return [normalized.startsWith(fixturePrefix) ? normalized.slice(fixturePrefix.length) : normalized, url];
  }));
  const assets = documents
    .filter((doc) => doc.kind === 'asset' && doc.scopes?.some((id) => applicableIds.has(id)))
    .map((doc) => {
      const key = doc.media?.key;
      const url = urlsByKey[key];
      if (!key || !url || !doc.media?.mime?.startsWith('image/')) throw new Error('missing_fixture_media:' + doc.id);
      return { ...doc, key, url, stage: doc.asset_stage || 'source', scopes: doc.scopes || [] };
    });

  return {
    product,
    strategy: { ...strategy, sellingPoints: strategy.selling_points || [], refs: strategy.refs || [] },
    assets,
    brand,
    skus,
    documents,
    byId,
  };
}
