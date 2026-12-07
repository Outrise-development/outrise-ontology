import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { buildManagementData, createEntity, editEntity, parseDocument } from '../src/management/model.js';
import { STORAGE_KEY, readDrafts, commitDraft, readRoute, routeHash, downloadMd } from '../src/management/helpers.js';

const schemaRaw = fs.readFileSync(new URL('../demo/schemas/product.md', import.meta.url), 'utf8');
const schema = parseDocument(schemaRaw);
const initial = Object.freeze({
  brand_one: createEntity({ kind: 'brand', id: 'brand_one', name: 'First brand' }),
  brand_two: createEntity({ kind: 'brand', id: 'brand_two', name: 'Second brand' }),
  line_one: createEntity({ kind: 'product_line', id: 'line_one', name: 'First line', parent: 'brand_one' }),
  line_two: createEntity({ kind: 'product_line', id: 'line_two', name: 'Second line', parent: 'brand_two' }),
  spu_one: createEntity({ kind: 'spu', id: 'spu_one', name: 'First product', parent: 'line_one', fields: { model: 'First', volume: { value: 16, unit: 'L' } }, schema }),
  spu_two: createEntity({ kind: 'spu', id: 'spu_two', name: 'Second product', parent: 'line_two', fields: { model: 'Second' }, schema }),
  sku_one: createEntity({ kind: 'sku', id: 'sku_one', name: 'First SKU', parent: 'spu_one', fields: { sku_code: 'ONE', color: 'Black' }, schema }),
  sku_two: createEntity({ kind: 'sku', id: 'sku_two', name: 'Second SKU', parent: 'spu_two', fields: { sku_code: 'TWO', color: 'White' }, schema }),
});
const data = buildManagementData(initial, {}, schema);
function memoryStorage(value) {
  const values = new Map(value === undefined ? [] : [[STORAGE_KEY, value]]);
  return { getItem: key => values.get(key) ?? null, setItem: (key, raw) => values.set(key, String(raw)) };
}

test('MD drafts reload without mutating source fixtures or inventing confirmation', () => {
  const storage = memoryStorage();
  const source = initial.spu_one;
  const changed = editEntity(source, { name: 'Edited product', schema });
  const next = commitDraft(storage, initial, 'spu_one', changed, source);
  assert.equal(initial.spu_one, source);
  assert.equal(next.spu_one, changed);
  assert.deepEqual(readDrafts(storage), next);
  assert.equal(parseDocument(next.spu_one).meta.review, undefined);
  assert.equal(buildManagementData({ ...initial, ...next }, {}, schema).byId.spu_one.name, 'Edited product');
});

test('stale tab writes cannot clobber a newer saved draft', () => {
  const storage = memoryStorage();
  const baseline = initial.spu_one;
  const tabA = editEntity(baseline, { name: 'Tab A', schema });
  const tabB = editEntity(baseline, { name: 'Tab B', schema });
  commitDraft(storage, initial, 'spu_one', tabA, baseline);
  assert.throws(() => commitDraft(storage, initial, 'spu_one', tabB, baseline), /^Error: conflict$/);
  assert.equal(readDrafts(storage).spu_one, tabA);
  // A deliberate retry against the currently read version can succeed.
  const retry = editEntity(tabA, { name: 'Reviewed retry', schema });
  commitDraft(storage, initial, 'spu_one', retry, tabA);
  assert.equal(readDrafts(storage).spu_one, retry);
});

test('saving a different document merges existing drafts from another tab', () => {
  const storage = memoryStorage();
  const product = editEntity(initial.spu_one, { name: 'Product draft', schema });
  const sku = editEntity(initial.sku_one, { fields: { color: 'Blue' }, schema });
  commitDraft(storage, initial, 'spu_one', product, initial.spu_one);
  commitDraft(storage, initial, 'sku_one', sku, initial.sku_one);
  assert.deepEqual(readDrafts(storage), { spu_one: product, sku_one: sku });
});

test('invalid stored JSON, MD and identity mismatches are rejected before writing', () => {
  for (const invalid of ['{', 'null', '[]', '42', JSON.stringify({ bad: 42 }), JSON.stringify({ bad: 'not markdown' }), JSON.stringify({ wrong_id: initial.spu_one })]) {
    const storage = memoryStorage(invalid);
    assert.throws(() => readDrafts(storage));
    assert.throws(() => commitDraft(storage, initial, 'spu_one', initial.spu_one, initial.spu_one));
    assert.equal(storage.getItem(STORAGE_KEY), invalid);
  }
  const storage = memoryStorage();
  assert.throws(() => commitDraft(storage, initial, 'spu_one', initial.spu_two, initial.spu_one), /invalid_identity/);
  assert.equal(storage.getItem(STORAGE_KEY), null);
});

test('new documents require an empty expected version and remain serialized MD', () => {
  const storage = memoryStorage();
  const raw = createEntity({ kind: 'brand', id: 'brand_new', name: 'New' });
  commitDraft(storage, initial, 'brand_new', raw, null);
  assert.equal(readDrafts(storage).brand_new, raw);
  assert.throws(() => commitDraft(storage, initial, 'brand_new', raw, null), /conflict/);
});

test('saved SKU overrides and restored inheritance survive projection reload', () => {
  const storage = memoryStorage();
  const override = editEntity(initial.sku_one, { fields: { volume: { value: 19, unit: 'L' } }, schema });
  commitDraft(storage, initial, 'sku_one', override, initial.sku_one);
  let projected = buildManagementData({ ...initial, ...readDrafts(storage) }, {}, schema);
  assert.equal(projected.byId.sku_one.effectiveFields.volume.value, 19);
  assert.equal(projected.byId.sku_one.fieldSources.volume.overridden, true);
  const restored = editEntity(override, { unset: ['volume'], schema });
  commitDraft(storage, initial, 'sku_one', restored, override);
  projected = buildManagementData({ ...initial, ...readDrafts(storage) }, {}, schema);
  assert.equal(projected.byId.sku_one.effectiveFields.volume.value, 16);
  assert.equal(projected.byId.sku_one.fieldSources.volume.inherited, true);
});

test('brand, product, SKU and line route scopes cannot mix unrelated records', () => {
  const product = readRoute('#brand=brand_one&product=spu_two&sku=sku_one&line=line_one', data, 'brand_one');
  assert.equal(product.brand, 'brand_two');
  assert.equal(product.product, 'spu_two');
  assert.equal(product.page, 'product');
  assert.equal(product.sku, '');
  assert.equal(product.line, '');
  const invalid = readRoute('#brand=missing&product=missing&sku=sku_one&tab=invalid&section=invalid', data, 'brand_one');
  assert.equal(invalid.brand, 'brand_one');
  assert.equal(invalid.page, 'catalog');
  assert.equal(invalid.sku, '');
  assert.equal(invalid.tab, 'facts');
  assert.equal(invalid.section, 'basic');
});

test('legacy entity links restore brand, line, SPU and SKU context', () => {
  const brand = readRoute('#entity=brand_two', data, 'brand_one');
  assert.equal(brand.brand, 'brand_two');
  assert.equal(brand.page, 'profile');
  const line = readRoute('#entity=line_two', data, 'brand_one');
  assert.equal(line.brand, 'brand_two');
  assert.equal(line.line, 'line_two');
  assert.equal(line.page, 'catalog');
  const product = readRoute('#entity=spu_two', data, 'brand_one');
  assert.equal(product.brand, 'brand_two');
  assert.equal(product.product, 'spu_two');
  const sku = readRoute('#entity=sku_two', data, 'brand_one');
  assert.equal(sku.product, 'spu_two');
  assert.equal(sku.sku, 'sku_two');
});

test('canonical routes preserve view state through hash serialization and refresh', () => {
  const original = { brand: 'brand_two', page: 'product', product: 'spu_two', tab: 'skus', section: 'sources', line: 'line_two', sku: 'sku_two' };
  assert.deepEqual(readRoute(routeHash(original), data, 'brand_one'), original);
  assert.equal(routeHash({ brand: 'brand_one', page: 'catalog', product: '', sku: '' }), '#brand=brand_one&page=catalog');
});

test('MD download uses the browser document instead of the entity parameter', () => {
  const oldDocument = globalThis.document;
  const oldCreate = URL.createObjectURL;
  const oldRevoke = URL.revokeObjectURL;
  const oldTimeout = globalThis.setTimeout;
  let clicked = false;
  const anchor = { click: () => { clicked = true; } };
  let blob;
  try {
    globalThis.document = { createElement: type => { assert.equal(type, 'a'); return anchor; } };
    URL.createObjectURL = value => { blob = value; return 'blob:test'; };
    URL.revokeObjectURL = value => assert.equal(value, 'blob:test');
    globalThis.setTimeout = callback => callback();
    downloadMd({ id: 'spu_one', raw: initial.spu_one });
    assert.equal(anchor.href, 'blob:test');
    assert.equal(anchor.download, 'spu_one.md');
    assert.equal(blob.type, 'text/markdown;charset=utf-8');
    assert.equal(clicked, true);
  } finally {
    globalThis.document = oldDocument;
    URL.createObjectURL = oldCreate;
    URL.revokeObjectURL = oldRevoke;
    globalThis.setTimeout = oldTimeout;
  }
});

test('commit validation receives the exact latest merged drafts before storage changes', () => {
  const storage = memoryStorage();
  const otherTab = editEntity(initial.spu_two, { name: 'Latest other-tab draft', schema });
  commitDraft(storage, initial, 'spu_two', otherTab, initial.spu_two);
  const raw = editEntity(initial.spu_one, { name: 'Current tab draft', schema });
  let validated;
  const saved = commitDraft(storage, initial, 'spu_one', raw, initial.spu_one, candidate => {
    validated = candidate;
    assert.deepEqual(candidate, { spu_two: otherTab, spu_one: raw });
    assert.equal(readDrafts(storage).spu_one, undefined);
    buildManagementData({ ...initial, ...candidate }, {}, schema);
  });
  assert.strictEqual(saved, validated);
  assert.deepEqual(readDrafts(storage), validated);
});

test('failed latest-draft validation leaves storage unchanged after parent reset', () => {
  const storage = memoryStorage();
  const parent = createEntity({ kind: 'product_line', id: 'line_temporary', name: 'Temporary', parent: 'brand_one' });
  commitDraft(storage, initial, 'line_temporary', parent, null);
  const newProduct = createEntity({ kind: 'spu', id: 'spu_temporary', name: 'Unsaved product', parent: 'line_temporary' });
  // The old tab could project this while its parent still existed.
  assert.ok(buildManagementData({ ...initial, ...readDrafts(storage), spu_temporary: newProduct }, {}, schema).byId.spu_temporary);
  storage.setItem(STORAGE_KEY, '{}');
  const before = storage.getItem(STORAGE_KEY);
  assert.throws(() => commitDraft(storage, initial, 'spu_temporary', newProduct, null, candidate => {
    buildManagementData({ ...initial, ...candidate }, {}, schema);
  }), error => error.code === 'invalid_parent');
  assert.equal(storage.getItem(STORAGE_KEY), before);
});
