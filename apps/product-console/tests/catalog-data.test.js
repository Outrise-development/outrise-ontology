import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildCatalogData, filterProducts } from '../src/catalog/parse.js';
import { patchFields } from '../shared/protocol.js';

const root = fileURLToPath(new URL('../', import.meta.url));
const entities = path.join(root, 'examples/inuk/entities');
const rawDocuments = Object.fromEntries(fs.readdirSync(entities).filter(name => name.endsWith('.md'))
  .map(name => [name, fs.readFileSync(path.join(entities, name), 'utf8')]));
const mediaDir = path.join(root, 'examples/inuk/media/inuk');
const media = Object.fromEntries(fs.readdirSync(mediaDir).map(name => [
  '/examples/inuk/media/inuk/' + name, '/fixture-media/' + name,
]));
const schemaRaw = fs.readFileSync(path.join(root, 'demo/schemas/product.md'), 'utf8');
const catalog = buildCatalogData(rawDocuments, media, schemaRaw);

test('catalog exposes the real INUK product graph without promoting sources to confirmation', () => {
  assert.equal(catalog.brands.length, 1);
  assert.equal(catalog.lines.length, 2);
  assert.equal(catalog.products.length, 3);
  assert.equal(catalog.products.flatMap(product => product.skus).length, 8);
  assert.equal(catalog.products.flatMap(product => product.listings).length, 9);
  assert.ok(catalog.products.every(product => product.sourceStatus === 'unverified'));
  const navi = catalog.byId.spu_inuk_navi;
  assert.equal(navi.brand.id, 'brand_inuk');
  assert.equal(navi.line.id, 'line_inuk_watershed');
  assert.equal(navi.primaryAsset.id, 'asset_inuk_navi_main');
  assert.equal(navi.sources[0].revision, 4712);
  assert.ok(navi.strategies.some(strategy => strategy.id === 'strategy_inuk_brand'));
  assert.ok(navi.strategies.some(strategy => strategy.id === 'strategy_inuk_navi'));
  assert.deepEqual(new Set(navi.listings.map(listing => listing.platform)), new Set(['amazon', 'shopify', 'tiktok']));
  assert.equal(navi.raw, rawDocuments['spu_inuk_navi.md']);
});

test('SKU facts stay inherited and explicit overrides survive without flattening the source', () => {
  const sku = catalog.byId.sku_inuk_ikb2260631;
  assert.equal(sku.fields.sku_code, 'IKB2260631');
  assert.equal(sku.fields.volume, undefined);
  assert.deepEqual(sku.effectiveFields.volume, { value: 38, unit: 'L' });
  assert.equal(sku.fieldSources.volume.documentId, 'spu_inuk_navi');
  assert.equal(sku.fieldSources.volume.inherited, true);
  assert.equal(sku.fieldSources.color.documentId, sku.id);
  assert.equal(sku.fieldSources.color.inherited, false);
  assert.equal(sku.primaryAsset.id, 'asset_inuk_navi_main');
  const changed = { ...rawDocuments, 'sku_inuk_ikb2260631.md': patchFields(rawDocuments['sku_inuk_ikb2260631.md'], { weight: { value: 1.3, unit: 'kg' } }) };
  const overridden = buildCatalogData(changed, media, schemaRaw).byId[sku.id];
  assert.equal(overridden.effectiveFields.weight.value, 1.3);
  assert.equal(overridden.fieldSources.weight.overridden, true);
  assert.deepEqual(overridden.overrides, ['weight']);
  assert.equal(catalog.byId.spu_inuk_navi.fields.weight.value, 1.2);
});

test('only explicit open issues become tasks; source text is retained without guessing conflicts', () => {
  assert.equal(catalog.byId.spu_inuk_navi.issues.length, 0);
  const cruiser = catalog.byId.spu_inuk_cruiser;
  const wuul = catalog.byId.spu_inuk_wuul3;
  assert.equal(cruiser.issues.length, 1);
  assert.equal(cruiser.issues[0].code, 'SOURCE_CONFLICT');
  assert.equal(cruiser.issues[0].documentId, cruiser.id);
  assert.match(cruiser.issues[0].message, /15 \/ 16/);
  assert.match(wuul.issues[0].message, /13 \/ 14/);
  assert.ok(cruiser.blocks.some(block => block.id === cruiser.issues[0].blockId));
  assert.equal(filterProducts(catalog.products, { status: 'issues' }).length, 2);
  assert.equal(filterProducts(catalog.products, { status: 'unverified' }).length, 3);
});

test('catalog finds product models, names and SKU codes and composes filters', () => {
  assert.deepEqual(filterProducts(catalog.products, { query: 'ｎａｖｉ' }).map(product => product.id), ['spu_inuk_navi']);
  assert.deepEqual(filterProducts(catalog.products, { query: 'ikb2240109' }).map(product => product.id), ['spu_inuk_cruiser']);
  assert.equal(filterProducts(catalog.products, { lineId: 'line_inuk_watershed' }).length, 2);
  assert.deepEqual(filterProducts(catalog.products, { lineId: 'line_inuk_watershed', status: 'issues' }).map(product => product.id), ['spu_inuk_cruiser']);
  assert.equal(filterProducts(catalog.products, { query: 'nonexistent product' }).length, 0);
});

test('media comes from existing files, keeps stage and scope, and broken fixtures fail loudly', () => {
  const uniqueAssets = new Map(catalog.products.flatMap(product => product.assets).map(asset => [asset.id, asset]));
  assert.equal(uniqueAssets.size, 17);
  for (const asset of uniqueAssets.values()) {
    assert.ok(fs.existsSync(path.join(root, 'examples/inuk', asset.key)));
    assert.ok(asset.url.startsWith('/fixture-media/'));
  }
  assert.equal(catalog.byId.asset_inuk_navi_specs.stage, 'final');
  assert.ok(!catalog.byId.spu_inuk_navi.assets.some(asset => asset.id === 'asset_inuk_cruiser_black'));
  assert.throws(() => buildCatalogData({ ...rawDocuments, duplicate: rawDocuments['spu_inuk_navi.md'] }, media, schemaRaw), /duplicate_fixture_id/);
  assert.throws(() => buildCatalogData(rawDocuments, {}, schemaRaw), /missing_fixture_media/);
});
