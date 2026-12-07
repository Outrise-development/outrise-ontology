import { stringify } from 'yaml';
import { parseDocument, patchMetadata, patchFields, updateBlock, fieldIssues, ProtocolError } from '../../shared/protocol.js';
import { buildCatalogData } from '../catalog/parse.js';

export { parseDocument };
export { filterProducts } from '../catalog/parse.js';

const kinds = new Set(['brand', 'product_line', 'spu', 'sku']);
const basicFields = { description: { type: 'string', scope: 'shared', nullable: false, overridable: true } };
function definitions(kind, schema) {
  return kind === 'brand' || kind === 'product_line' ? basicFields : schema?.meta?.fields || schema?.fields || {};
}

export function canEditField(kind, key, schema) {
  const definition = definitions(kind, schema)[key];
  if (!definition || !kinds.has(kind)) return false;
  if (kind === 'sku') return definition.scope === 'sku' || (definition.scope === 'shared' && definition.overridable === true);
  return definition.scope !== 'sku';
}

/** Reject orphan drafts even when they have no children to reveal the broken chain. */
function validateHierarchy(rawDocuments) {
  const documents = Object.values(rawDocuments).map(raw => parseDocument(raw).meta);
  const byId = new Map();
  for (const document of documents) {
    if (byId.has(document.id)) throw new ProtocolError('duplicate_fixture_id', [{ id: document.id }]);
    byId.set(document.id, document);
  }
  const parentKinds = { product_line: 'brand', spu: 'product_line', sku: 'spu' };
  for (const document of documents) {
    if (document.kind === 'brand') {
      if (document.parent !== undefined && document.parent !== null) throw new ProtocolError('invalid_parent', [{ id: document.id, parent: document.parent, expectedKind: null }]);
      continue;
    }
    const expectedKind = parentKinds[document.kind];
    if (expectedKind && (typeof document.parent !== 'string' || byId.get(document.parent)?.kind !== expectedKind)) {
      throw new ProtocolError('invalid_parent', [{ id: document.id, parent: document.parent, expectedKind }]);
    }
  }
}
/** A projection of the two isolated fixture packs, never the live workspace. */
export function buildManagementData(rawDocuments, mediaUrls, schemaRaw) {
  validateHierarchy(rawDocuments);
  const schema = typeof schemaRaw === 'string' ? parseDocument(schemaRaw) : schemaRaw;
  const data = buildCatalogData(rawDocuments, mediaUrls, schema);
  const assets = data.documents.filter(item => item.kind === 'asset');
  for (const item of [...data.brands, ...data.lines]) {
    item.assets = assets.filter(asset => asset.scopes?.includes(item.id));
    item.primaryAsset = item.assets.find(asset => asset.fields.role === 'brand-content') || item.assets[0] || null;
    item.issues = (item.meta.issues || []).filter(issue => issue.status === 'open');
  }
  for (const product of data.products) {
    product.primaryAsset ||= product.assets.find(asset => asset.scopes?.includes(product.id)) || null;
    for (const sku of product.skus) sku.primaryAsset ||= sku.assets[0] || product.primaryAsset;
  }
  return { ...data, schema, assets };
}

/** Controlled prototype edits use the same source-preserving protocol as Console. */
export function editEntity(raw, { name, fields = {}, unset = [], blocks = [], schema } = {}) {
  const original = parseDocument(raw);
  const kind = original.meta.kind;
  if (!kinds.has(kind)) throw new ProtocolError('unsupported_entity_kind');
  if (name !== undefined && (typeof name !== 'string' || !name.trim())) throw new ProtocolError('invalid_name');
  const changedKeys = new Set([...Object.keys(fields), ...unset]);
  for (const key of changedKeys) {
    if (!canEditField(kind, key, schema)) throw new ProtocolError('field_not_editable', [{ field: key }]);
  }
  const validation = fieldIssues(fields, { meta: { fields: definitions(kind, schema) } }, { kind });
  if (validation.length) throw new ProtocolError('invalid_fields', validation);
  let result = raw;
  if (name !== undefined) result = patchMetadata(result, { name: name.trim() });
  if (changedKeys.size) result = patchFields(result, fields, unset);
  for (const change of blocks) {
    const block = original.blocks.find(item => item.id === change.id);
    if (!block || block.type !== 'richtext' || block.attrs.policy !== 'local-edit') throw new ProtocolError('block_not_editable', [{ id: change.id }]);
    result = updateBlock(result, change.id, change.content);
  }
  return result;
}

/** Creates an unconfirmed, browser-only MD draft; no confirmation or live IO. */
export function createEntity({ kind, name, parent, fields = {}, id, schema } = {}) {
  if (!kinds.has(kind)) throw new ProtocolError('unsupported_entity_kind');
  if (typeof name !== 'string' || !name.trim()) throw new ProtocolError('invalid_name');
  if (kind !== 'brand' && (typeof parent !== 'string' || !parent)) throw new ProtocolError('parent_required');
  const stableId = id || `${kind}_${globalThis.crypto.randomUUID().replaceAll('-', '')}`;
  if (!/^[A-Za-z][A-Za-z0-9_-]*$/.test(stableId)) throw new ProtocolError('invalid_identity');
  const raw = `---\n${stringify({ format: 'outrise/1', id: stableId, kind, name: name.trim(), schema: kind === 'brand' || kind === 'product_line' ? 'schema_basic' : 'schema_product', template: `template_${kind}`, policy: 'policy_default', preview: true, ...(kind === 'brand' ? {} : { parent }), fields: {} })}---\n`;
  return Object.keys(fields).length ? editEntity(raw, { fields, schema }) : raw;
}
