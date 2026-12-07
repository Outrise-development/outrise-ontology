import React, { useEffect, useState } from 'react';
import { Alert, Button, Drawer, Input, InputNumber, Select } from 'antd';
import { ArrowUpOutlined, DownloadOutlined, InfoCircleOutlined, UndoOutlined } from '@ant-design/icons';
import Markdown from 'react-markdown';
import { canEditField, createEntity, editEntity, parseDocument } from './model.js';
import { downloadMd, formatValue } from './helpers.js';

const equal = (a, b) => JSON.stringify(a) === JSON.stringify(b);

export default function Editor({ context, data, t, labels, onDirty, onClose, onSave, onSource }) {
  const entity = data.byId[context.id];
  const creating = Boolean(context.createKind);
  const kind = context.createKind || entity.kind;
  const block = context.blockId ? entity.blocks.find(item => item.id === context.blockId) : null;
  const [base] = useState(() => ({ raw: entity?.raw || null, name: entity?.name || '', fields: structuredClone(entity?.fields || {}), content: block?.content || '' }));
  const [name, setName] = useState(base.name);
  const [fields, setFields] = useState(base.fields);
  const [content, setContent] = useState(base.content);
  const [parent, setParent] = useState(context.parent || entity?.parent || '');
  const [preview, setPreview] = useState(false);
  const [error, setError] = useState('');
  const dirty = name !== base.name || !equal(fields, base.fields) || content !== base.content || (creating && parent !== context.parent);
  useEffect(() => { onDirty(dirty); return () => onDirty(false); }, [dirty, onDirty]);
  const schemaFields = kind === 'brand' || kind === 'product_line' ? { description: { type: 'string', scope: 'shared' } } : data.schema.meta.fields;
  const keys = creating ? kind === 'sku' ? ['sku_code', 'color'] : kind === 'brand' || kind === 'product_line' ? ['description'] : ['model'] : Object.keys(schemaFields).filter(key => kind === 'sku' || schemaFields[key].scope !== 'sku');
  const product = kind === 'sku' ? data.byId[parent] : null;
  const set = (key, value) => setFields(current => ({ ...current, [key]: value }));
  const unset = key => setFields(current => { const next = { ...current }; delete next[key]; return next; });
  function result() {
    if (!name.trim()) throw new Error('required');
    if (kind === 'sku' && (!fields.sku_code?.trim() || !fields.color?.trim())) throw new Error('required');
    if (creating) return createEntity({ kind, name, parent, fields, schema: data.schema });
    const changes = Object.fromEntries(Object.entries(fields).filter(([key, value]) => !equal(base.fields[key], value)));
    const removed = Object.keys(base.fields).filter(key => !(key in fields));
    return editEntity(base.raw, block ? { blocks: [{ id: block.id, content }], schema: data.schema } : { name, fields: changes, unset: removed, schema: data.schema });
  }
  function save() {
    try { const raw = result(); onSave(parseDocument(raw).meta.id, raw, base.raw, creating); setError(''); }
    catch (failure) { setError(t[failure.message] || (failure.code === 'invalid_fields' ? t.invalidFields : t.editFailed)); }
  }
  const title = block ? block.title || t.blockEditor : creating ? ({ brand: t.newBrand, product_line: t.newLine, spu: t.newProduct, sku: t.newSku })[kind] : kind === 'sku' ? t.editSku : t.editBasic;
  const parentOptions = (kind === 'product_line' ? data.brands : kind === 'spu' ? data.lines.filter(item => item.parent === context.brand) : data.products.filter(item => item.brand.id === context.brand)).map(item => ({ value: item.id, label: item.name }));
  function control(key, value, def, disabled) {
    if (def.type === 'boolean') return <Select aria-label={labels[key] || key} value={value === undefined ? '__unset__' : String(value)} disabled={disabled} options={[{ value: '__unset__', label: t.missing }, { value: 'true', label: t.yes }, { value: 'false', label: t.no }]} onChange={next => next === '__unset__' ? unset(key) : set(key, next === 'true')}/>;
    if (def.type === 'quantity') return <div className="mg-quantity"><InputNumber placeholder={t.missing} controls={false} aria-label={(labels[key] || key) + ' · ' + t.quantityValue} value={value?.value} disabled={disabled} onChange={next => set(key, { ...value, value: next })}/><Input aria-label={(labels[key] || key) + ' · ' + t.quantityUnit} value={value?.unit || ''} disabled={disabled} placeholder={t.quantityUnit} onChange={event => set(key, { ...value, unit: event.target.value })}/></div>;
    if (def.type === 'array') return <Input.TextArea aria-label={labels[key] || key} value={Array.isArray(value) ? value.join('\n') : ''} disabled={disabled} autoSize={{ minRows: 3, maxRows: 7 }} placeholder={t.arrayHint} onChange={event => set(key, event.target.value.split('\n').filter(Boolean))}/>;
    return key === 'description' ? <Input.TextArea aria-label={labels[key]} value={value || ''} autoSize={{ minRows: 3, maxRows: 6 }} onChange={event => set(key, event.target.value)}/> : <Input aria-label={labels[key] || key} value={value ?? ''} placeholder={t.missing} disabled={disabled} onChange={event => set(key, event.target.value)}/>;
  }
  return <Drawer open width={520} rootClassName="mg-drawer" title={title} onClose={onClose} maskClosable keyboard closable={false} extra={<Button type="text" aria-label={t.close} onClick={onClose}>×</Button>} footer={<div className="mg-drawer-footer"><span className={dirty ? 'mg-dirty' : 'mg-muted'}>{dirty ? t.pending : t.draft}</span><Button onClick={onClose}>{t.cancel}</Button><Button type="primary" onClick={save} disabled={!creating && !dirty}>{kind === 'sku' ? t.saveSku : t.saveDraft}</Button></div>}>
    <div className="mg-drawer-content">
      <div className="mg-drawer-intro"><span className="mg-preview-badge">{t.draft}</span><p>{kind === 'sku' ? t.skuEditorHint : creating ? t.createHint : t.editorHint}</p>{product && <div className="mg-field-source">{t.currentProduct} · {product.name}</div>}</div>
      {error && <Alert type="error" message={error} showIcon action={<Button onClick={() => { try { const raw = result(); downloadMd({ id: context.id || 'draft', raw }); } catch { downloadMd({ id: context.id || 'draft', raw: content || JSON.stringify({ name, fields }, null, 2) }); } }} icon={<DownloadOutlined/>}>{t.exportInput}</Button>}/>}
      {block ? <>
        <div className="mg-filter-tabs"><button className={'mg-tab ' + (!preview ? 'active' : '')} onClick={() => setPreview(false)}>{t.editMode}</button><button className={'mg-tab ' + (preview ? 'active' : '')} onClick={() => setPreview(true)}>{t.readMode}</button></div>
        <p className="mg-muted">{t.mdHint}</p>
        {preview ? <div className="mg-prose"><Markdown>{content}</Markdown></div> : <Input.TextArea aria-label={t.rawMd} value={content} autoSize={{ minRows: 14, maxRows: 26 }} onChange={event => setContent(event.target.value)}/>}
      </> : <div className="mg-form">
        <div className="mg-form-field"><label htmlFor="entity-name">{t.name} *</label><Input id="entity-name" autoFocus value={name} placeholder={t.namePlaceholder} onChange={event => setName(event.target.value)}/></div>
        {creating && kind !== 'brand' && <div className="mg-form-field"><label>{kind === 'spu' ? t.parentLine : kind === 'sku' ? t.parentProduct : t.brand}</label><Select aria-label={kind === 'spu' ? t.parentLine : kind === 'sku' ? t.parentProduct : t.brand} value={parent || undefined} options={parentOptions} onChange={setParent}/></div>}
        {keys.map(key => {
          const def = schemaFields[key]; const shared = kind === 'sku' && def.scope === 'shared';
          const inherited = shared && !Object.hasOwn(fields, key);
          const editable = canEditField(kind, key, data.schema);
          const value = inherited ? product?.fields[key] : fields[key];
          return <div className="mg-form-field" key={key}>
            <div className="mg-field-heading"><label>{labels[key] || key}{def.required ? ' *' : ''}</label>{kind === 'sku' && <span className={'mg-source-pill ' + (inherited ? 'inherited' : shared ? 'override' : 'own')}>{inherited ? t.inherited : shared ? t.override : t.own}</span>}</div>
            {control(key, value, def, !editable || inherited)}
            {kind !== 'sku' && def.type === 'quantity' && Object.hasOwn(fields, key) && <Button type="link" size="small" onClick={() => unset(key)}>{t.clearValue}</Button>}
            {shared && <div className="mg-field-actions">{editable ? inherited ? <Button type="link" size="small" onClick={() => set(key, structuredClone(value ?? (def.type === 'quantity' ? { value: '', unit: '' } : def.type === 'array' ? [] : def.type === 'boolean' ? false : '')))}>{t.createOverride}</Button> : <Button type="link" size="small" icon={<UndoOutlined/>} onClick={() => unset(key)}>{t.restoreInheritance}</Button> : <small>{t.readonlyShared}</small>}<Button type="text" size="small" icon={<ArrowUpOutlined/>} onClick={() => onSource(product)}>{t.seeSource}</Button></div>}
            {shared && !inherited && <small className="mg-muted">{t.sharedColumn} · {formatValue(product?.fields[key], t)}</small>}
          </div>;
        })}
      </div>}
      {!creating && <Button type="text" icon={<InfoCircleOutlined/>} onClick={() => onSource(entity)}>{t.source}</Button>}
    </div>
  </Drawer>;
}
