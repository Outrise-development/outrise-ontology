import { parseDocument, resolveFields } from '../../shared/protocol.js';

export { parseDocument };

const fixturePrefix = '/examples/inuk/';

function project(document) {
  return {
    ...document.meta,
    meta: document.meta,
    fields: document.meta.fields || {},
    sources: document.meta.sources || (document.meta.source ? [document.meta.source] : []),
    blocks: document.blocks.map(block => ({ ...block, title: block.attrs.title || '' })),
    body: document.raw.slice(document.bodyOffset),
    raw: document.raw,
    // Source/import metadata is not a verified Console confirmation snapshot.
    sourceStatus: 'unverified',
  };
}

function galleryIds(document) {
  return document.blocks.filter(block => block.type === 'gallery')
    .flatMap(block => block.content.split(/\s+/)).filter(Boolean);
}

function primaryAsset(document, assets) {
  const gallery = galleryIds(document);
  return gallery.map(id => assets.find(asset => asset.id === id)).find(Boolean)
    || assets.find(asset => asset.fields.role === 'product-reference')
    || null;
}

/** Read-only projection of the source-attributed fixture; never reads live data. */
export function buildCatalogData(rawDocuments, mediaUrls, schemaRaw) {
  const parsed = Object.values(rawDocuments).map(raw => parseDocument(raw));
  const documents = parsed.map(project);
  const parsedById = Object.create(null);
  const byId = Object.create(null);
  for (let index = 0; index < documents.length; index += 1) {
    const document = documents[index];
    if (byId[document.id]) throw new Error('duplicate_fixture_id:' + document.id);
    byId[document.id] = document;
    parsedById[document.id] = parsed[index];
  }
  const schema = typeof schemaRaw === 'string' ? parseDocument(schemaRaw) : schemaRaw;
  if (!schema || schema.meta?.kind !== 'schema') throw new Error('missing_product_schema');
  const urlsByKey = Object.fromEntries(Object.entries(mediaUrls).map(([path, url]) => {
    const normalized = path.replace(/\\/g, '/');
    return [normalized.startsWith(fixturePrefix) ? normalized.slice(fixturePrefix.length) : normalized, url];
  }));
  const assets = documents.filter(document => document.kind === 'asset').map(document => {
    const key = document.media?.key;
    if (!key || !urlsByKey[key]) throw new Error('missing_fixture_media:' + document.id);
    const asset = { ...document, key, url: urlsByKey[key], stage: document.asset_stage || 'source' };
    byId[asset.id] = asset;
    return asset;
  });
  const brands = documents.filter(document => document.kind === 'brand');
  const lines = documents.filter(document => document.kind === 'product_line');
  const products = documents.filter(document => document.kind === 'spu').map(document => {
    const line = byId[document.parent];
    const brand = byId[line?.parent];
    if (line?.kind !== 'product_line' || brand?.kind !== 'brand') {
      throw new Error('invalid_product_hierarchy:' + document.id);
    }
    const skuDocuments = documents.filter(item => item.kind === 'sku' && item.parent === document.id);
    const applicableIds = new Set([brand.id, line.id, document.id, ...skuDocuments.map(sku => sku.id)]);
    const productAssets = assets.filter(asset => asset.scopes?.some(id => applicableIds.has(id)));
    const skus = skuDocuments.map(sku => {
      const effective = resolveFields(parsedById[sku.id], parsedById[document.id], schema);
      const skuAssets = productAssets.filter(asset => asset.scopes?.includes(sku.id));
      const result = {
        ...sku,
        effectiveFields: effective.values,
        fieldSources: effective.sources,
        overrides: effective.overrides,
        assets: skuAssets,
        primaryAsset: primaryAsset(sku, skuAssets),
      };
      byId[sku.id] = result;
      return result;
    });
    const strategies = documents.filter(item => item.kind === 'strategy' && item.scopes?.some(id => applicableIds.has(id)));
    const listings = documents.filter(item => item.kind === 'listing' && item.spu === document.id);
    const issues = [document, ...skuDocuments].flatMap(item => (item.issues || [])
      .filter(issue => issue.status === 'open').map(issue => ({ ...issue, documentId: item.id })));
    const product = {
      ...document,
      brand,
      line,
      skus,
      assets: productAssets,
      strategies,
      listings,
      issues,
      primaryAsset: primaryAsset(document, productAssets),
    };
    byId[product.id] = product;
    return product;
  });
  return { brands, lines, products, byId, documents: documents.map(document => byId[document.id]) };
}

/** Search only known fields; statuses are explicit workflow/provenance states. */
export function filterProducts(products, { query = '', lineId = '', status = 'all' } = {}) {
  const normalize = value => String(value || '').normalize('NFKC').toLocaleLowerCase();
  const needle = normalize(query).trim();
  return products.filter(product => {
    if (lineId && product.line.id !== lineId) return false;
    if (status === 'unverified' && product.sourceStatus !== 'unverified') return false;
    if (status === 'issues' && !product.issues.length) return false;
    const searchText = [product.name, product.fields.model, ...product.skus.flatMap(sku => [sku.name, sku.fields.sku_code])].map(normalize).join(' ');
    return !needle || searchText.includes(needle);
  });
}
