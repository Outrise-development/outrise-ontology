import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildManagementData, editEntity, createEntity, canEditField, parseDocument } from '../src/management/model.js';

const root = fileURLToPath(new URL('../', import.meta.url));
const schemaRaw = fs.readFileSync(path.join(root, 'demo/schemas/product.md'), 'utf8');
const schema = parseDocument(schemaRaw);
const rawDocuments = {};
const mediaUrls = {};
for (const pack of ['examples/inuk', 'demo']) {
  for (const filename of fs.readdirSync(path.join(root, pack, 'entities')).filter(name => name.endsWith('.md'))) {
    const raw = fs.readFileSync(path.join(root, pack, 'entities', filename), 'utf8');
    const doc = parseDocument(raw);
    assert.equal(rawDocuments[doc.meta.id], undefined);
    rawDocuments[doc.meta.id] = raw;
    if (doc.meta.kind === 'asset') {
      const location = path.join(root, pack, doc.meta.media.key);
      assert.ok(fs.existsSync(location), location);
      mediaUrls[doc.meta.media.key] = `/fixture/${pack}/${doc.meta.media.key}`;
    }
  }
}

const project = documents => buildManagementData(documents, mediaUrls, schemaRaw);

test('management fixtures stay in their own brand and all image references resolve', () => {
  const data = project(rawDocuments);
  assert.equal(data.brands.length, 2);
  assert.equal(data.products.filter(product => product.brand.id === 'brand_inuk').length, 3);
  assert.equal(data.products.filter(product => product.brand.id === 'brand_orbit_demo').length, 1);
  assert.equal(data.products.flatMap(product => product.skus).length, 11);
  assert.equal(data.assets.length, 20);
  assert.ok(data.assets.every(asset => asset.url));
  assert.ok(data.products.every(product => product.primaryAsset));
  assert.ok(data.products.flatMap(product => product.skus).every(sku => sku.primaryAsset));
  assert.ok(data.brands.every(brand => brand.sourceStatus === 'unverified'));
  const cruiser = data.byId.spu_inuk_cruiser;
  assert.ok(cruiser.issues.some(issue => issue.code === 'SOURCE_CONFLICT'));
  assert.ok(cruiser.assets.every(asset => !asset.id.endsWith('_demo')));
});

test('SPU edits flow to inheriting SKU while explicit overrides remain independent', () => {
  const documents = { ...rawDocuments };
  documents.spu_commuter_demo = editEntity(documents.spu_commuter_demo, { fields: { weight: { value: 0.9, unit: 'kg' } }, schema });
  let data = project(documents);
  assert.equal(data.byId.sku_commuter_black.effectiveFields.weight.value, 0.9);
  assert.equal(data.byId.sku_commuter_black.fieldSources.weight.inherited, true);
  documents.sku_commuter_black = editEntity(documents.sku_commuter_black, { fields: { weight: { value: 0.75, unit: 'kg' } }, schema });
  data = project(documents);
  assert.equal(data.byId.sku_commuter_black.effectiveFields.weight.value, 0.75);
  assert.equal(data.byId.sku_commuter_black.fieldSources.weight.overridden, true);
  assert.equal(data.byId.sku_commuter_sand.effectiveFields.weight.value, 0.71);
  assert.equal(data.byId.sku_commuter_sand.fieldSources.weight.overridden, true);
  documents.sku_commuter_black = editEntity(documents.sku_commuter_black, { unset: ['weight'], schema });
  data = project(documents);
  assert.equal(data.byId.sku_commuter_black.effectiveFields.weight.value, 0.9);
  assert.equal(Object.hasOwn(data.byId.sku_commuter_black.fields, 'weight'), false);
});

test('an explicit same-valued SKU field is still an override, never implicitly removed', () => {
  const documents = { ...rawDocuments };
  const weight = parseDocument(documents.spu_commuter_demo).meta.fields.weight;
  documents.sku_commuter_black = editEntity(documents.sku_commuter_black, { fields: { weight }, schema });
  assert.ok(project(documents).byId.sku_commuter_black.overrides.includes('weight'));
});

test('SKU edits cannot overwrite non-overridable shared facts or accept invalid values', () => {
  assert.equal(canEditField('sku', 'material', schema), false);
  assert.equal(canEditField('sku', 'weight', schema), true);
  assert.throws(() => editEntity(rawDocuments.sku_commuter_black, { fields: { material: 'Invented' }, schema }), /field_not_editable/);
  assert.throws(() => editEntity(rawDocuments.sku_commuter_black, { fields: { weight: null }, schema }), /invalid_fields/);
  assert.throws(() => editEntity(rawDocuments.sku_commuter_black, { fields: { weight: 'ten' }, schema }), /invalid_fields/);
  assert.throws(() => editEntity(rawDocuments.spu_commuter_demo, { fields: { sku_code: 'wrong-level' }, schema }), /field_not_editable/);
});

test('body identity, unknown content, attributes and Windows newlines survive field edits', () => {
  const raw = rawDocuments.spu_commuter_demo.replace(/\r?\n/g, '\r\n') + '\r\n:::custom{#future-block data-note="中文✨"}\r\nUnknown future content\r\n:::\r\n';
  const before = parseDocument(raw);
  const changed = editEntity(raw, { name: '中文✨', fields: { volume: { value: 18, unit: 'L' } }, schema });
  const after = parseDocument(changed);
  assert.equal(after.meta.name, '中文✨');
  assert.deepEqual(after.blocks.map(block => block.raw), before.blocks.map(block => block.raw));
  assert.equal(/(?<!\r)\n/.test(changed), false);
});

test('local richtext edits preserve other blocks and reject readonly or injected structure', () => {
  const before = parseDocument(rawDocuments.spu_commuter_demo);
  const changed = editEntity(rawDocuments.spu_commuter_demo, { blocks: [{ id: 'demo-note', content: 'A revised draft ✨' }] });
  const after = parseDocument(changed);
  assert.equal(after.blocks[0].id, before.blocks[0].id);
  assert.equal(after.blocks[1].raw, before.blocks[1].raw);
  assert.throws(() => editEntity(rawDocuments.spu_commuter_demo, { blocks: [{ id: 'source-note', content: 'Changed' }] }), /block_not_editable/);
  assert.throws(() => editEntity(rawDocuments.spu_commuter_demo, { blocks: [{ id: 'demo-note', content: 'End\n:::\n:::richtext{#smuggled}\nother' }] }), /invalid_block_content|unclosed_directive/);
});

test('new MD browser drafts create stable hierarchy without claiming confirmation', () => {
  const brand = createEntity({ kind: 'brand', name: 'Preview brand' });
  const brandId = parseDocument(brand).meta.id;
  const line = createEntity({ kind: 'product_line', name: 'Line', parent: brandId });
  const lineId = parseDocument(line).meta.id;
  const product = createEntity({ kind: 'spu', name: 'Product', parent: lineId, fields: { model: 'P1' }, schema });
  const productId = parseDocument(product).meta.id;
  const sku = createEntity({ kind: 'sku', name: 'Black', parent: productId, fields: { sku_code: 'P1-BLK', color: 'Black' }, schema });
  const skuId = parseDocument(sku).meta.id;
  const documents = { [brandId]: brand, [lineId]: line, [productId]: product, [skuId]: sku };
  const data = project(documents);
  assert.equal(data.products[0].brand.id, brandId);
  assert.equal(data.byId[skuId].effectiveFields.model, 'P1');
  assert.equal(data.byId[skuId].sourceStatus, 'unverified');
  assert.equal(data.byId[skuId].review, undefined);
  assert.equal(data.byId[skuId].preview, true);
  assert.throws(() => createEntity({ kind: 'sku', name: 'Orphan' }), /parent_required/);
});



test('every hierarchy level rejects orphan, wrong-kind and self-referential parent links', () => {
  const make = (id, kind, parent) => `---\nformat: outrise/1\nid: ${id}\nkind: ${kind}\nname: Test\n${parent === undefined ? '' : `parent: ${parent}\n`}---\n`;
  const brand = make('brand_valid', 'brand');
  const line = make('line_valid', 'product_line', 'brand_valid');
  const spu = make('spu_valid', 'spu', 'line_valid');
  const sku = make('sku_valid', 'sku', 'spu_valid');
  const base = { brand, line, spu, sku };
  assert.equal(project(base).products[0].skus.length, 1);
  for (const [key, kind, wrongParent] of [
    ['brand', 'brand', 'brand_valid'],
    ['line', 'product_line', undefined],
    ['line', 'product_line', 'missing_brand'],
    ['line', 'product_line', 'spu_valid'],
    ['line', 'product_line', 'line_valid'],
    ['spu', 'spu', undefined],
    ['spu', 'spu', 'missing_line'],
    ['spu', 'spu', 'brand_valid'],
    ['sku', 'sku', undefined],
    ['sku', 'sku', 'missing_spu'],
    ['sku', 'sku', 'line_valid'],
    ['sku', 'sku', 'sku_valid'],
  ]) {
    const currentId = parseDocument(base[key]).meta.id;
    assert.throws(() => project({ ...base, [key]: make(currentId, kind, wrongParent) }), error => error.code === 'invalid_parent', `${kind} → ${wrongParent}`);
  }
  // These used to be silently ignored because no SPU traversed their relation.
  assert.throws(() => project({ line: make('orphan_line', 'product_line', 'missing') }), /invalid_parent/);
  assert.throws(() => project({ sku: make('orphan_sku', 'sku', 'missing') }), /invalid_parent/);
});
