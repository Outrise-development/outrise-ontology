import { stringify } from 'yaml';
import { parseDocument, ProtocolError } from '../../shared/protocol.js';

const isFixed = (module) => module.attrs?.fixed === 'true' || module.fixed === 'true';

/** Pure local reordering. A fixed module is a barrier, not just a disabled handle. */
export function moveModule(modules, id, delta) {
  const result = [...modules];
  const from = result.findIndex((module) => module.id === id);
  const to = from + delta;
  if (from < 0 || !Number.isInteger(delta) || delta === 0 || to < 0 || to >= result.length || isFixed(result[from])) return result;
  const start = Math.min(from, to);
  const end = Math.max(from, to);
  if (result.slice(start, end + 1).some(isFixed)) return result;
  result.splice(from, 1);
  result.splice(to, 0, modules[from]);
  return result;
}

export function readPlan(raw) {
  const document = parseDocument(raw);
  return {
    meta: document.meta,
    modules: document.blocks.map((block) => ({
      id: block.id,
      type: block.type,
      title: block.attrs.title || '',
      content: block.content,
      attrs: { ...block.attrs },
      raw: block.raw,
    })),
  };
}

/** Regenerate pilot references from the current selection, retaining manual refs. */
export function withModuleEvidence(meta, modules, strategy) {
  const refs = (meta.refs || []).filter((ref) => !String(ref.id).startsWith('studio-'));
  for (const module of modules) {
    const prefix = 'studio-' + module.id;
    if (module.attrs?.asset) {
      refs.push({ id: prefix + '-asset', documentId: module.attrs.asset, usedBy: module.id });
    }
    if (!module.attrs?.point) continue;
    const point = strategy.sellingPoints.find((item) => item.id === module.attrs.point);
    if (!point) throw new Error('unknown_studio_point:' + module.attrs.point);
    if (!point.blockId || !strategy.id) throw new Error('invalid_studio_point_target:' + point.id);
    refs.push({ id: prefix + '-point', documentId: strategy.id, blockId: point.blockId, usedBy: module.id });
    for (const evidenceId of point.evidence || []) {
      const evidence = strategy.refs.find((ref) => ref.id === evidenceId);
      if (!evidence?.documentId) throw new Error('missing_studio_evidence:' + evidenceId);
      const { id, ...target } = evidence;
      refs.push({ ...target, id: prefix + '-evidence-' + id, usedBy: module.id });
    }
  }
  return { ...meta, refs };
}

// remark-directive decodes character references inside quoted attributes.
// JSON backslash escapes are not the directive grammar and corrupt these values.
const attributeEntities = {
  '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;',
  '\\': '&#92;', '\r': '&#13;', '\n': '&#10;', '\t': '&#9;',
};
function encodeAttribute(value) {
  return String(value).replace(/[&<>"'\\\r\n\t]/g, (character) => attributeEntities[character]);
}

function appendModule(raw, module) {
  const type = module.type || 'richtext';
  if (!/^[A-Za-z0-9_-]+$/.test(module.id || '') || !/^[A-Za-z][\w-]*$/.test(type)) {
    throw new ProtocolError('invalid_block');
  }
  const attrs = Object.fromEntries(Object.entries({
    ...module.attrs,
    title: module.title ?? module.attrs?.title,
    id: module.id,
  }).filter(([, value]) => value !== undefined && value !== null).map(([key, value]) => {
    if (!/^[\w-]+$/.test(key)) throw new ProtocolError('invalid_attribute', [{ key }]);
    return [key, String(value)];
  }));
  const attributeText = Object.entries(attrs).map(([key, value]) => key + '="' + encodeAttribute(value) + '"').join(' ');
  const content = String(module.content ?? '').replace(/\r?\n/g, '\n');
  const previous = parseDocument(raw);
  const candidate = raw + '\n:::' + type + '{' + attributeText + '}\n' + content + '\n:::\n';
  const parsed = parseDocument(candidate);
  const edited = parsed.blocks.at(-1);
  // A body cannot close its wrapper, add siblings or modify prior blocks.
  if (parsed.blocks.length !== previous.blocks.length + 1 || edited?.id !== module.id ||
      edited.type !== type || edited.content !== content ||
      Object.keys(attrs).length !== Object.keys(edited.attrs).length ||
      Object.entries(attrs).some(([key, value]) => edited.attrs[key] !== value) ||
      previous.blocks.some((block, index) => parsed.blocks[index].raw !== block.raw)) {
    throw new ProtocolError('invalid_block_content', [{ id: module.id }]);
  }
  return candidate;
}

/** Export a new Markdown artifact; never writes or confirms an existing document. */
export function serializePlan(meta, modules) {
  let raw = '---\n' + stringify(meta, { lineWidth: 0 }) + '---\n';
  parseDocument(raw);
  for (const module of modules) {
    if (module.type === 'unknown') {
      raw += '\n' + (module.raw ?? module.content) + '\n';
      continue;
    }
    raw = appendModule(raw, module);
  }
  parseDocument(raw);
  return raw;
}
