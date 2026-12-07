import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile, readdir, access } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { buildStudioData, parseDocument } from '../src/studio/parse.js';
import { moveModule, readPlan, serializePlan, withModuleEvidence } from '../src/studio/model.js';

const fixtureRoot = new URL('../examples/inuk/', import.meta.url);

async function loadFixture() {
  const entityRoot = new URL('entities/', fixtureRoot);
  const names = (await readdir(entityRoot)).filter((name) => name.endsWith('.md'));
  const entries = await Promise.all(names.map(async (name) => [name, await readFile(new URL(name, entityRoot), 'utf8')]));
  const documents = Object.fromEntries(entries);
  const mediaNames = (await readdir(new URL('media/inuk/', fixtureRoot)))
    .filter((name) => name.startsWith('navi_') || ['wordmark.png', 'brand_story.png'].includes(name));
  const urls = Object.fromEntries(mediaNames.map((name) => ['/examples/inuk/media/inuk/' + name, '/assets/' + name]));
  return { documents, urls };
}

test('studio uses the protocol parser for Chinese, emoji, CRLF and stable block attributes', () => {
  const raw = '---\r\nformat: outrise/1\r\nid: studio_test\r\nkind: strategy\r\nfields:\r\n  label: 旅行 🎒\r\n---\r\n\r\n:::richtext{#note region="notes" title="制作说明" custom="preserved"}\r\n第一行\r\n\r\n第二行 🎒\r\n:::\r\n';
  const doc = parseDocument(raw);
  assert.equal(doc.meta.fields.label, '旅行 🎒');
  assert.equal(doc.blocks[0].id, 'note');
  assert.equal(doc.blocks[0].attrs.custom, 'preserved');
  assert.equal(doc.blocks[0].content, '第一行\r\n\r\n第二行 🎒');
  assert.equal(doc.raw, raw);
});

test('NAVI projection preserves facts, selling-point evidence and unconfirmed fixture provenance', async () => {
  const { documents, urls } = await loadFixture();
  const data = buildStudioData(documents, urls);
  assert.equal(data.product.id, 'spu_inuk_navi');
  assert.deepEqual(data.product.fields.volume, { value: 38, unit: 'L' });
  assert.equal(data.brand.id, 'brand_inuk');
  assert.equal(data.strategy.sellingPoints.length, 5);
  const storage = data.strategy.sellingPoints.find((point) => point.id === 'point-storage');
  assert.equal(storage.blockId, 'benefit-storage');
  assert.deepEqual(storage.evidence, ['ref-structure', 'ref-hidden', 'ref-buckle']);
  assert.ok(data.strategy.blocks.some((block) => block.id === storage.blockId && block.content.length));
  assert.equal(data.strategy.refs.find((ref) => ref.id === 'ref-hidden').documentId, 'asset_inuk_navi_hidden');
  assert.equal(data.product.sources[0].revision, 4712);
  assert.equal(data.product.review, undefined);
  assert.equal(data.strategy.review, undefined);
});

test('only product/SKU/ancestor-scoped local images are included and every media key exists', async () => {
  const { documents, urls } = await loadFixture();
  const data = buildStudioData(documents, urls);
  assert.deepEqual(data.assets.map((asset) => asset.id).sort(), [
    'asset_inuk_brand_story', 'asset_inuk_navi_buckle', 'asset_inuk_navi_hidden',
    'asset_inuk_navi_lifestyle', 'asset_inuk_navi_main', 'asset_inuk_navi_specs', 'asset_inuk_wordmark',
  ]);
  for (const asset of data.assets) {
    await access(fileURLToPath(new URL(asset.key, fixtureRoot)));
    assert.ok(asset.url.startsWith('/assets/'));
    assert.ok(asset.sources.length);
    assert.ok(asset.fields.rights.includes('当前本地Console测试'));
  }
  assert.equal(data.assets.find((asset) => asset.id === 'asset_inuk_navi_specs').stage, 'final');
  assert.ok(data.assets.find((asset) => asset.id === 'asset_inuk_navi_main').scopes.includes(data.skus[0].id));
});

test('missing media and duplicate IDs fail instead of silently substituting data', async () => {
  const { documents, urls } = await loadFixture();
  const missing = { ...urls };
  delete missing['/examples/inuk/media/inuk/navi_main.jpg'];
  assert.throws(() => buildStudioData(documents, missing), /missing_fixture_media:asset_inuk_navi_main/);
  assert.throws(() => buildStudioData({ ...documents, duplicate: documents['spu_inuk_navi.md'] }, urls), /duplicate_fixture_id:spu_inuk_navi/);
});

test('reordering respects fixed barriers and does not mutate the source array', () => {
  const modules = [
    { id: 'hero', attrs: { fixed: 'true' } },
    { id: 'benefit', attrs: {} },
    { id: 'detail', attrs: {} },
    { id: 'boundary', attrs: { fixed: 'true' } },
    { id: 'extra', attrs: {} },
  ];
  const ids = (items) => items.map((item) => item.id);
  assert.deepEqual(ids(moveModule(modules, 'benefit', 1)), ['hero', 'detail', 'benefit', 'boundary', 'extra']);
  for (const [id, delta] of [['hero', 1], ['benefit', -1], ['detail', 2], ['extra', -3], ['missing', 1], ['benefit', 0.5]]) {
    assert.deepEqual(ids(moveModule(modules, id, delta)), ids(modules));
  }
  assert.deepEqual(ids(modules), ['hero', 'benefit', 'detail', 'boundary', 'extra']);
});

test('plan export roundtrips identity, references, unknown attributes and Chinese body text', () => {
  const raw = '---\r\nformat: outrise/1\r\nid: studio_plan\r\nkind: strategy\r\nrefs:\r\n  - id: evidence\r\n    documentId: spu_inuk_navi\r\n    field: volume\r\ncustom_meta: preserved\r\n---\r\n\r\n:::richtext{#hero title="产品 🎒" preview_type="hero" asset="asset_inuk_navi_main" point="point-travel" fixed="true" custom="keep"}\r\n第一行\r\n\r\n第二行 🎒\r\n:::\r\n';
  const { meta, modules } = readPlan(raw);
  modules[0].title = '调整标题';
  const restored = readPlan(serializePlan(meta, modules));
  assert.deepEqual(restored.meta, meta);
  assert.equal(restored.modules[0].id, 'hero');
  assert.equal(restored.modules[0].title, '调整标题');
  assert.equal(restored.modules[0].attrs.asset, 'asset_inuk_navi_main');
  assert.equal(restored.modules[0].attrs.point, 'point-travel');
  assert.equal(restored.modules[0].attrs.fixed, 'true');
  assert.equal(restored.modules[0].attrs.custom, 'keep');
  assert.equal(restored.modules[0].content, '第一行\n\n第二行 🎒');
});

test('export retains unfamiliar top-level modules and rejects escaped directive bodies', () => {
  const raw = '---\nformat: outrise/1\nid: studio_unknown\nkind: strategy\n---\n\n:::future{#retained custom="keep"}\n未知模块原文\n:::\n';
  const doc = readPlan(raw);
  assert.equal(readPlan(serializePlan(doc.meta, doc.modules)).modules[0].type, 'future');
  const hostile = { id: 'unsafe', type: 'richtext', attrs: {}, content: 'text\n:::\n:::richtext{#injected}\ninjected' };
  assert.throws(() => serializePlan(doc.meta, [hostile]));
});


test('directive attributes roundtrip human quotes, multiline captions, paths and literal entities', () => {
  const meta = { format: 'outrise/1', id: 'studio_attributes', kind: 'strategy' };
  const title = 'NAVI "随行" & <自然> 🎒';
  const caption = '第一行 "quoted"\n第二行\r\n第三行\t🎒';
  const custom = 'C:\\素材\\旅行\\file.jpg &quot; literal\\n &amp; <tag> {value}';
  const modules = [{
    id: 'human-title', type: 'richtext', title, content: '正文无变化 🎒',
    attrs: { caption, custom, purpose: 'brief', fixed: 'true' },
  }];
  const exported = serializePlan(meta, modules);
  assert.ok(exported.includes('&quot;'));
  assert.ok(exported.includes('&#10;'));
  assert.ok(exported.includes('&#92;'));
  const restored = readPlan(exported).modules[0];
  assert.equal(restored.title, title);
  assert.equal(restored.attrs.caption, caption);
  assert.equal(restored.attrs.custom, custom);
  assert.equal(restored.content, modules[0].content);
  assert.equal(restored.attrs.fixed, 'true');
});

test('module evidence exports selected assets, stable point blocks and actual indirect targets', async () => {
  const { documents, urls } = await loadFixture();
  const { strategy } = buildStudioData(documents, urls);
  const manual = { id: 'manual-capacity', documentId: 'spu_inuk_navi', field: 'volume' };
  const meta = { format: 'outrise/1', id: 'studio_refs', kind: 'strategy', refs: [
    manual, { id: 'studio-obsolete-asset', documentId: 'obsolete' },
  ] };
  const modules = [{ id: 'storage', title: '收纳', content: '', attrs: { asset: 'asset_inuk_navi_hidden', point: 'point-storage' } }];
  const enriched = withModuleEvidence(meta, modules, strategy);
  assert.deepEqual(enriched.refs[0], manual);
  assert.deepEqual(enriched.refs.find((ref) => ref.id === 'studio-storage-asset'), {
    id: 'studio-storage-asset', documentId: 'asset_inuk_navi_hidden', usedBy: 'storage',
  });
  assert.deepEqual(enriched.refs.find((ref) => ref.id === 'studio-storage-point'), {
    id: 'studio-storage-point', documentId: 'strategy_inuk_navi', blockId: 'benefit-storage', usedBy: 'storage',
  });
  assert.equal(enriched.refs.find((ref) => ref.id === 'studio-storage-evidence-ref-structure').field, 'features');
  assert.equal(enriched.refs.find((ref) => ref.id === 'studio-storage-evidence-ref-hidden').documentId, 'asset_inuk_navi_hidden');
  assert.equal(enriched.refs.some((ref) => ref.id === 'studio-obsolete-asset'), false);
  assert.equal(meta.refs.length, 2);
  assert.deepEqual(readPlan(serializePlan(enriched, modules)).meta.refs, enriched.refs);
});

test('removing or changing modules cannot retain stale generated evidence and unknown points fail', async () => {
  const { documents, urls } = await loadFixture();
  const { strategy } = buildStudioData(documents, urls);
  const meta = { refs: [{ id: 'manual', documentId: 'spu_inuk_navi' }] };
  const original = withModuleEvidence(meta, [{ id: 'detail', attrs: { asset: 'asset_inuk_navi_hidden', point: 'point-storage' } }], strategy);
  const changed = withModuleEvidence(original, [{ id: 'detail', attrs: { asset: 'asset_inuk_navi_main', point: 'point-travel' } }], strategy);
  assert.equal(changed.refs.find((ref) => ref.id === 'studio-detail-asset').documentId, 'asset_inuk_navi_main');
  assert.equal(changed.refs.some((ref) => ref.id.endsWith('ref-hidden')), false);
  assert.equal(changed.refs.find((ref) => ref.id === 'studio-detail-point').blockId, 'benefit-travel');
  assert.deepEqual(withModuleEvidence(changed, [], strategy).refs, meta.refs);
  assert.throws(() => withModuleEvidence(meta, [{ id: 'unknown', attrs: { point: 'nonexistent' } }], strategy), /unknown_studio_point/);
  assert.throws(() => withModuleEvidence(meta, [{ id: 'broken', attrs: { point: 'point-storage' } }], { ...strategy, refs: [] }), /missing_studio_evidence/);
});
