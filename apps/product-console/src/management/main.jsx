import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { createRoot } from 'react-dom/client';
import { App as AntApp, Alert, Button, ConfigProvider, Drawer, Input, Modal, Select, Tooltip } from 'antd';
import { AppstoreOutlined, ArrowLeftOutlined, ArrowRightOutlined, CheckOutlined, DownOutlined, DownloadOutlined, EditOutlined, FileOutlined, FolderOutlined, InfoCircleOutlined, LinkOutlined, MoreOutlined, PictureOutlined, PlusOutlined, SearchOutlined, TableOutlined, UploadOutlined, WarningOutlined } from '@ant-design/icons';
import Markdown from 'react-markdown';
import { initialDocuments, mediaUrls, schemaRaw } from './data.js';
import { buildManagementData, filterProducts, parseDocument } from './model.js';
import { commitDraft, downloadMd, formatValue, readDrafts, readRoute, routeHash, STORAGE_KEY } from './helpers.js';
import Editor from './Editor.jsx';
import uiRaw from '../../management/ui.md?raw';
import './management.css';

const ui = parseDocument(uiRaw).meta;
const t = ui.text;
const initialData = buildManagementData(initialDocuments, mediaUrls, schemaRaw);
const fmt = value => formatValue(value, t);
const label = key => ui.fieldLabels[key] || key;
const modelName = product => product.fields.model?.replace(/_WR$/, '') || product.name;
function startup() {
  try {
    const drafts = readDrafts(localStorage);
    buildManagementData({ ...initialDocuments, ...drafts }, mediaUrls, schemaRaw);
    return { drafts, error: false };
  } catch { return { drafts: {}, error: true }; }
}
function Photo({ asset, className = '', ...props }) {
  return asset?.url ? <img src={asset.url} alt={asset.fields?.alt || asset.name} className={className} {...props}/> : <div className={'mg-no-image ' + className}><PictureOutlined/><span>{t.noImage}</span></div>;
}
function Status({ document, draft }) {
  return <span className={'mg-status ' + (document.issues?.length ? 'warning' : draft ? 'local' : 'neutral')}><i/>{document.issues?.length ? t.issueStatus : draft ? t.draft : t.unverified}</span>;
}
function Tabs({ items, value, onChange, className = 'mg-filter-tabs' }) {
  return <div className={className} role="tablist">{items.map(item => <button role="tab" aria-selected={value === item.id} key={item.id} className={'mg-tab ' + (value === item.id ? 'active' : '')} onClick={() => onChange(item.id)}>{item.label}{item.count !== undefined && <span className="mg-count">{item.count}</span>}</button>)}</div>;
}
function Issues({ document }) {
  return document.issues?.length ? <div className="mg-alert"><WarningOutlined/><div><strong>{t.issues}</strong><ul className="mg-alert-list">{document.issues.map(issue => <li key={issue.id || issue.message}>{issue.message}</li>)}</ul><small>{t.issuesHint}</small></div></div> : null;
}
function Facts({ fields }) {
  return <dl className="mg-facts">{Object.keys(initialData.schema.meta.fields).filter(key => key !== 'features' && initialData.schema.meta.fields[key].scope !== 'sku').map(key => [key, fields[key]]).map(([key, value]) => <div key={key}><dt>{label(key)}</dt><dd>{fmt(value)}</dd></div>)}{fields.features?.length > 0 && <div className="mg-facts-wide"><dt>{label('features')}</dt><dd><ul>{fields.features.map(value => <li key={value}>{value}</li>)}</ul></dd></div>}</dl>;
}
function Sources({ document }) {
  return <div className="mg-source-list">{document.sources?.length ? document.sources.map((source, index) => <div className="mg-source-item" key={index}><LinkOutlined/><section>{source.url ? <a href={source.url} target="_blank" rel="noreferrer">{t.sourceLink}<ArrowRightOutlined/></a> : <strong>{source.snapshot || source.original_filename || source.provider || t.sourceFile}</strong>}{source.revision && <p>{t.sourceVersion} · {source.revision}</p>}{(source.as_of || source.accessed || source.imported) && <small>{t.sourceDate} · {source.as_of || source.accessed || source.imported}</small>}</section></div>) : <p className="mg-muted">{t.sourceEmpty}</p>}</div>;
}

function Management() {
  const { message, modal } = AntApp.useApp();
  const [boot] = useState(startup);
  const [drafts, setDrafts] = useState(boot.drafts);
  const [loadError, setLoadError] = useState(boot.error);
  const data = useMemo(() => buildManagementData({ ...initialDocuments, ...drafts }, mediaUrls, schemaRaw), [drafts]);
  const [route, setRoute] = useState(() => readRoute(location.hash, data, ui.defaultBrand));
  const routeRef = useRef(route);
  const dirty = useRef(false);
  const historyIndex = useRef(history.state?.outriseIndex ?? 0);
  const restoringNavigation = useRef(null);
  const [editor, setEditor] = useState(() => route.sku ? { id: route.sku, brand: route.brand } : null);
  const [sourceId, setSourceId] = useState('');
  const [image, setImage] = useState(null);
  const [query, setQuery] = useState('');
  const [status, setStatus] = useState('all');
  const [view, setView] = useState('table');
  const [uploads, setUploads] = useState({});
  const urls = useRef([]);
  const [externalChange, setExternalChange] = useState(false);
  const brand = data.byId[route.brand] || data.brands[0];
  const product = data.byId[route.product];
  const brandLines = data.lines.filter(item => item.parent === brand.id);
  const brandProducts = data.products.filter(item => item.brand.id === brand.id);
  const currentLine = data.byId[route.line];
  const currentDoc = route.page === 'product' && product ? product : brand;
  const source = data.byId[sourceId];
  const markDirty = useCallback(value => { dirty.current = value; }, []);

  useEffect(() => { document.title = t.title; history.replaceState({ ...history.state, outriseIndex: historyIndex.current }, '', location.href); }, []);
  function withGuard(action) {
    if (!dirty.current) { action(); return; }
    modal.confirm({ zIndex: 1400, title: t.leaveTitle, content: t.leaveHint, okText: t.discard, cancelText: t.keepEditing, okButtonProps: { danger: true }, onOk: () => { dirty.current = false; action(); } });
  }
  function applyRoute(next, replace = false) {
    if (next.page !== routeRef.current.page || next.product !== routeRef.current.product || next.brand !== routeRef.current.brand) window.scrollTo(0, 0);
    routeRef.current = next;
    historyIndex.current = replace ? history.state?.outriseIndex ?? historyIndex.current : historyIndex.current + 1;
    history[replace ? 'replaceState' : 'pushState']({ ...history.state, outriseIndex: historyIndex.current }, '', routeHash(next));
    setRoute(next);
    setEditor(next.sku ? { id: next.sku, brand: next.brand, nonce: Date.now() } : null);
    if (next.brand !== route.brand) { setQuery(''); setStatus('all'); }
    setSourceId('');
  }
  function go(next) { withGuard(() => applyRoute({ ...route, ...next })); }

  useEffect(() => {
    const unload = event => { if (dirty.current) { event.preventDefault(); event.returnValue = ''; } };
    const navigate = () => {
      if (restoringNavigation.current) {
        const delta = restoringNavigation.current.delta;
        restoringNavigation.current = null;
        withGuard(() => history.go(delta));
        return;
      }
      const next = readRoute(location.hash, data, ui.defaultBrand);
      const nextIndex = history.state?.outriseIndex ?? historyIndex.current + 1;
      if (history.state?.outriseIndex === undefined) history.replaceState({ ...history.state, outriseIndex: nextIndex }, '', location.href);
      const delta = nextIndex - historyIndex.current;
      if (dirty.current && delta) {
        restoringNavigation.current = { delta };
        history.go(-delta);
      } else if (dirty.current) withGuard(() => applyRoute(next, true));
      else applyRoute(next, true);
    };
    const storage = event => {
      if (event.key !== STORAGE_KEY) return;
      if (dirty.current) { setExternalChange(true); return; }
      try { const next = readDrafts(localStorage); const refreshed = buildManagementData({ ...initialDocuments, ...next }, mediaUrls, schemaRaw); setDrafts(next); applyRoute(readRoute(routeHash(routeRef.current), refreshed, ui.defaultBrand), true); }
      catch { setLoadError(true); }
    };
    addEventListener('beforeunload', unload); addEventListener('hashchange', navigate); addEventListener('storage', storage);
    return () => { removeEventListener('beforeunload', unload); removeEventListener('hashchange', navigate); removeEventListener('storage', storage); };
  }, [data, route]);
  useEffect(() => () => urls.current.forEach(url => URL.revokeObjectURL(url)), []);
  function closeEditor() {
    withGuard(() => {
      setEditor(null);
      if (route.sku) applyRoute({ ...route, sku: '' });
      if (externalChange) {
        try { const next = readDrafts(localStorage); const refreshed = buildManagementData({ ...initialDocuments, ...next }, mediaUrls, schemaRaw); setDrafts(next); applyRoute(readRoute(routeHash(routeRef.current), refreshed, ui.defaultBrand), true); setExternalChange(false); } catch { setLoadError(true); }
      }
    });
  }
  function openEditor(document, blockId) {
    withGuard(() => setEditor({ id: document.id, blockId, brand: brand.id, nonce: Date.now() }));
  }
  function create(kind, parent) {
    withGuard(() => setEditor({ createKind: kind, parent, brand: brand.id, nonce: Date.now() }));
  }
  function persist(id, raw, expected, creating) {
    const next = { ...drafts, [id]: raw };
    buildManagementData({ ...initialDocuments, ...next }, mediaUrls, schemaRaw);
    let saved;
    try { saved = commitDraft(localStorage, initialDocuments, id, raw, expected, latest => { try { buildManagementData({ ...initialDocuments, ...latest }, mediaUrls, schemaRaw); } catch { throw new Error('conflict'); } }); }
    catch (error) { if (error.message === 'conflict') throw error; throw new Error('storageError'); }
    setDrafts(saved); dirty.current = false; setEditor(null); setExternalChange(false);
    message.success(t.saved);
    const document = parseDocument(raw).meta;
    if (creating && document.kind === 'brand') applyRoute({ brand: id, page: 'profile', section: 'basic', product: '', line: '', sku: '', tab: 'facts' });
    else if (creating && document.kind === 'spu') applyRoute({ ...route, product: id, page: 'product', tab: 'facts', sku: '' });
    else if (creating && document.kind === 'product_line') applyRoute({ ...route, page: 'catalog', product: '', line: id, sku: '' });
    else if (route.sku || document.kind === 'sku') applyRoute({ ...route, product: document.parent, page: 'product', tab: 'skus', sku: '' });
  }
  function openProduct(item) { go({ page: 'product', product: item.id, tab: 'facts', sku: '' }); }
  function exportDoc(document) { downloadMd(document); message.success(t.downloaded); }
  function confirmPreview(document) {
    modal.info({ zIndex: 1400, title: t.confirmTitle, content: <><p>{t.confirmHint}</p><div className="mg-confirm-name">{t.currentDocument} · <strong>{document.name}</strong></div>{document.skus?.length > 0 && <p>{t.affectedSkus} · {document.skus.length}</p>}</>, okText: t.closePreview });
  }
  function reset() {
    modal.confirm({ zIndex: 1400, title: t.resetTitle, content: t.resetHint, okText: t.reset, cancelText: t.cancel, okButtonProps: { danger: true }, onOk: () => {
      try { localStorage.removeItem(STORAGE_KEY); } catch { message.error(t.storageError); return; }
      setDrafts({}); setEditor(null); dirty.current = false; setLoadError(false); setExternalChange(false);
      applyRoute(readRoute('', initialData, ui.defaultBrand), true); message.success(t.resetDone);
    } });
  }
  const uploadFiles = (document, files) => {
    const items = Array.from(files).map(file => {
      const url = URL.createObjectURL(file); urls.current.push(url);
      return { id: 'session_' + crypto.randomUUID(), name: file.name, url, media: { mime: file.type, size: file.size }, fields: { alt: file.name }, session: true };
    });
    setUploads(current => ({ ...current, [document.id]: [...current[document.id] || [], ...items] }));
    message.info(t.uploadDone);
  };
  const scopedAssets = document => [...document.assets || [], ...uploads[document.id] || []];
  function gallery(document, assets = scopedAssets(document)) {
    return <><div className="mg-section-heading"><div><h2>{t.attachments}</h2><p>{t.attachHint}</p></div><label className="mg-upload"><UploadOutlined/>{t.upload}<input type="file" multiple onChange={event => { uploadFiles(document, event.target.files); event.target.value = ''; }}/></label></div>
      {assets.length ? <div className="mg-gallery">{assets.map(asset => <div className="mg-media-card" key={asset.id}><button onClick={() => setImage(asset)} aria-label={t.previewMedia + ' · ' + asset.name}>{asset.media?.mime?.startsWith('image/') ? <Photo asset={asset} loading="lazy"/> : <div className="mg-file-preview"><FileOutlined/></div>}</button><strong>{asset.name}</strong><small>{asset.session ? t.sessionOnly : t.sourceFixture}</small>{asset.session && <Button type="text" size="small" onClick={() => setUploads(current => ({ ...current, [document.id]: current[document.id].filter(item => item.id !== asset.id) }))}>{t.removePreview}</Button>}</div>)}</div> : <div className="mg-empty"><PictureOutlined/><p>{t.noAttachments}</p></div>}
    </>;
  }
  function prose(document) {
    const blocks = document.blocks.filter(block => block.type === 'richtext' || block.type === 'unknown');
    return blocks.length ? blocks.map(block => <section className="mg-section" key={block.id}><div className="mg-section-heading"><h2>{block.title || t.sourceFixture}</h2>{block.type === 'richtext' && block.attrs.policy === 'local-edit' ? <Button size="small" icon={<EditOutlined/>} onClick={() => openEditor(document, block.id)}>{t.edit}</Button> : <span className="mg-muted">{t.blockReadonly}</span>}</div><div className="mg-prose"><Markdown>{block.content}</Markdown></div></section>) : <div className="mg-empty"><FileOutlined/><p>{document.kind === 'brand' ? t.storyEmpty : t.notesEmpty}</p></div>;
  }
  const filtered = filterProducts(brandProducts, { query, lineId: route.line, status: status === 'issues' ? 'issues' : 'all' }).filter(item => status !== 'drafts' || drafts[item.id] || item.skus.some(sku => drafts[sku.id]));
  const navItems = ui.navigation;
  const brandLogo = brand.assets?.find(asset => asset.fields.role === 'brand-wordmark');
  return <div className="mg-app">
    <aside className="mg-sidebar">
      <a className="mg-logo" href={routeHash({ brand: brand.id, page: 'catalog' })} onClick={event => { event.preventDefault(); go({ page: 'catalog', product: '', line: '', sku: '' }); }}><span className="mg-logo-symbol">↗</span>{t.wordmark}<span className="mg-logo-dot">.</span></a>
      <div className="mg-brand-switch"><span className="mg-nav-label">{t.brand}</span><Select aria-label={t.switchBrand} value={brand.id} options={[...data.brands.map(item => ({ label: item.name, value: item.id })), { label: '+ ' + t.newBrand, value: '__new' }]} onChange={id => id === '__new' ? create('brand') : go({ brand: id, page: 'profile', product: '', line: '', sku: '', section: 'basic' })}/></div>
      <div className="mg-nav-label">{t.management}</div>
      <nav className="mg-nav">{navItems.map(item => <button key={item.id} className={'mg-nav-item ' + ((route.page === item.id || item.id === 'catalog' && route.page === 'product') ? 'active' : '')} onClick={() => go({ page: item.id, product: '', line: '', sku: '' })}>{item.id === 'profile' ? <FolderOutlined/> : <AppstoreOutlined/>}<span>{item.label}</span>{item.id === 'catalog' && <span className="mg-count">{brandProducts.length}</span>}</button>)}</nav>
      <div className="mg-nav-label mg-lines-title"><span>{t.lines}</span><button className="mg-icon-button" aria-label={t.newLine} onClick={() => create('product_line', brand.id)}><PlusOutlined/></button></div>
      {brandLines.map(line => <button key={line.id} className={'mg-line-link ' + (route.line === line.id ? 'active' : '')} onClick={() => go({ page: 'catalog', line: line.id, product: '', sku: '' })}><span className="mg-line-dot"/><span>{line.name}</span><small>{brandProducts.filter(item => item.parent === line.id).length}</small></button>)}
      {!brandLines.length && <p className="mg-muted">{t.noLines}</p>}
      <div className="mg-sidebar-bottom"><button className="mg-nav-item" onClick={() => modal.info({ zIndex: 1400, title: t.aboutTitle, content: <><p>{t.aboutBody}</p><p>{t.aboutDesign}</p></>, okText: t.done })}><InfoCircleOutlined/><span>{t.about}</span></button><div className="mg-sidebar-foot"><span className="mg-avatar">O</span><div><strong>{t.workspace}</strong><small>{t.preview}</small></div></div></div>
    </aside>
    <div className="mg-workspace">
      <header className="mg-topbar"><div className="mg-breadcrumb"><span>{brand.name}</span><span>/</span><button onClick={() => go({ page: route.page === 'profile' ? 'profile' : 'catalog', product: '', sku: '' })}>{route.page === 'profile' ? t.profile : t.catalog}</button>{route.page === 'product' && product && <><span>/</span><strong>{modelName(product)}</strong></>}</div><div className="mg-top-actions"><Tooltip title={t.previewHint}><span className="mg-preview-badge"><span/>{t.preview}</span></Tooltip><Tooltip title={t.reset}><button className="mg-icon-button" aria-label={t.reset} onClick={reset}><MoreOutlined/></button></Tooltip></div></header>
      <main className="mg-main">
        {loadError && <Alert type="warning" message={t.loadError} showIcon/>}
        {externalChange && <Alert type="warning" message={t.externalChange} showIcon/>}
        {route.page === 'profile' && <>
          <div className="mg-page-heading"><div><span className="mg-eyebrow">{t.brandProfile}</span><h1>{t.profile}</h1><p>{t.profileSubtitle}</p></div><div className="mg-heading-actions"><Button icon={<LinkOutlined/>} onClick={() => setSourceId(brand.id)}>{t.source}</Button><Button type="primary" icon={<EditOutlined/>} onClick={() => openEditor(brand)}>{t.editBasic}</Button></div></div>
          <div className="mg-brand-hero"><div className="mg-brand-summary"><div className="mg-brand-mark">{brandLogo ? <Photo asset={brandLogo}/> : brand.name.slice(0, 1)}</div><h2>{brand.name}</h2><p>{brand.fields.description || t.missing}</p><div className="mg-inline-stats"><span>{brandLines.length} {t.lines}</span><span>{brandProducts.length} {t.productsUnit}</span><Status document={brand} draft={drafts[brand.id]}/></div></div><button className="mg-brand-cover" onClick={() => brand.primaryAsset && setImage(brand.primaryAsset)} aria-label={t.previewMedia}><Photo asset={brand.primaryAsset}/></button></div>
          <Tabs items={ui.profileSections} value={route.section} onChange={section => go({ section })} className="mg-section-nav"/>
          <div className="mg-sections">
          {route.section === 'basic' && <div className="mg-split"><div><section className="mg-section"><div className="mg-section-heading"><h2>{t.fields}</h2><Button type="text" icon={<EditOutlined/>} onClick={() => openEditor(brand)}>{t.edit}</Button></div><dl className="mg-facts"><div><dt>{t.brandName}</dt><dd>{brand.name}</dd></div><div className="mg-facts-wide"><dt>{t.description}</dt><dd>{brand.fields.description || t.missing}</dd></div></dl></section><section className="mg-section"><div className="mg-section-heading"><h2>{t.relatedLines}</h2><Button size="small" icon={<PlusOutlined/>} onClick={() => create('product_line', brand.id)}>{t.newLine}</Button></div><div className="mg-document-list">{brandLines.map(line => <button className="mg-document-row" key={line.id} onClick={() => go({ page: 'catalog', line: line.id, product: '' })}><FolderOutlined/><span><strong>{line.name}</strong><small>{line.fields.description || t.missing}</small></span><ArrowRightOutlined/></button>)}</div></section></div><aside className="mg-side-summary"><h3>{t.related}</h3><p>{t.relationHint}</p><div className="mg-relation-tree"><strong>{brand.name}</strong>{brandLines.map(line => <div key={line.id}>↳ {line.name}</div>)}</div><hr/><Status document={brand} draft={drafts[brand.id]}/><p>{t.unverifiedHint}</p><Button block onClick={() => confirmPreview(brand)}>{t.confirmPreview}</Button></aside></div>}
          {route.section === 'story' && <><div className="mg-section-heading"><div><h2>{t.story}</h2><p>{t.storyHint}</p></div></div>{prose(brand)}</>}
          {route.section === 'identity' && <section className="mg-section"><div className="mg-section-heading"><div><h2>{t.identity}</h2><p>{t.identityHint}</p></div></div>{gallery(brand)}<p className="mg-footer-note">{t.identityMissing}</p></section>}
          {route.section === 'sources' && <section className="mg-section"><div className="mg-section-heading"><h2>{t.source}</h2><Button icon={<DownloadOutlined/>} onClick={() => exportDoc(brand)}>{t.download}</Button></div><Sources document={brand}/><div className="mg-divider"/>{gallery(brand)}</section>}
          </div>
        </>}
        {route.page === 'catalog' && <>
          <div className="mg-page-heading"><div><span className="mg-eyebrow">{brand.name} / {t.catalog}</span><h1>{currentLine?.name || t.catalog}<span className="mg-heading-count">{currentLine ? brandProducts.filter(item => item.parent === currentLine.id).length : brandProducts.length}</span></h1><p>{currentLine?.fields.description || t.catalogSubtitle}</p></div><div className="mg-heading-actions">{currentLine && <Button icon={<EditOutlined/>} onClick={() => openEditor(currentLine)}>{t.editLine}</Button>}<Button icon={<PlusOutlined/>} onClick={() => create('product_line', brand.id)}>{t.newLine}</Button><Button type="primary" icon={<PlusOutlined/>} disabled={!brandLines.length} onClick={() => create('spu', route.line || brandLines[0]?.id)}>{t.newProduct}</Button></div></div>
          <section className="mg-panel">
            <div className="mg-toolbar"><Tabs value={status} onChange={setStatus} items={[{ id: 'all', label: t.all, count: brandProducts.length }, { id: 'issues', label: t.withIssues, count: brandProducts.filter(item => item.issues.length).length }, { id: 'drafts', label: t.withDrafts, count: brandProducts.filter(item => drafts[item.id] || item.skus.some(sku => drafts[sku.id])).length }]}/><div className="mg-view-toggle"><button aria-label={t.tableView} aria-pressed={view === 'table'} className={view === 'table' ? 'active' : ''} onClick={() => setView('table')}><TableOutlined/></button><button aria-label={t.gridView} aria-pressed={view === 'grid'} className={view === 'grid' ? 'active' : ''} onClick={() => setView('grid')}><AppstoreOutlined/></button></div></div>
            <div className="mg-toolbar mg-search-toolbar"><Input className="mg-search" aria-label={t.searchLabel} prefix={<SearchOutlined/>} allowClear placeholder={t.search} value={query} onChange={event => setQuery(event.target.value)}/><Select aria-label={t.lineFilter} value={route.line || ''} options={[{ value: '', label: t.allLines }, ...brandLines.map(line => ({ value: line.id, label: line.name }))]} onChange={line => go({ line })}/></div>
            {filtered.length ? view === 'table' ? <div className="mg-table-wrap"><table className="mg-table"><thead><tr><th>{t.productName}</th><th>{t.line}</th><th>{t.specifications}</th><th>{t.variants}</th><th>{t.status}</th><th><span className="mg-sr-only">{t.action}</span></th></tr></thead><tbody>{filtered.map(item => <tr key={item.id}><td><button className="mg-product-cell" onClick={() => openProduct(item)}><Photo className="mg-thumb" asset={item.primaryAsset}/><span><strong className="mg-product-name">{modelName(item)}</strong><small>{item.name}</small></span></button></td><td><span className="mg-line-tag">{item.line.name}</span></td><td><strong>{fmt(item.fields.volume)}</strong><small className="mg-cell-sub">{fmt(item.fields.weight)}</small></td><td><div className="mg-sku-stack">{item.skus.slice(0, 3).map(sku => <Photo asset={sku.primaryAsset} key={sku.id}/>)}</div><small className="mg-cell-sub">{item.skus.length} {t.skusUnit}</small></td><td><Status document={item} draft={drafts[item.id] || item.skus.some(sku => drafts[sku.id])}/></td><td><button className="mg-row-arrow" aria-label={t.openProduct + ' · ' + item.name} onClick={() => openProduct(item)}><ArrowRightOutlined/></button></td></tr>)}</tbody></table></div> : <div className="mg-grid">{filtered.map(item => <button className="mg-product-card" key={item.id} onClick={() => openProduct(item)}><div className="mg-card-photo"><Photo asset={item.primaryAsset}/><Status document={item} draft={drafts[item.id]}/></div><div className="mg-card-body"><small>{item.line.name}</small><h2>{modelName(item)}</h2><p>{item.name}</p><div><span>{fmt(item.fields.volume)} · {fmt(item.fields.weight)}</span><span>{item.skus.length} {t.skusUnit}<ArrowRightOutlined/></span></div></div></button>)}</div> : <div className="mg-empty"><SearchOutlined/><h3>{brandProducts.length ? t.noResults : t.emptyProducts}</h3><p>{brandProducts.length ? t.noResultsHint : t.emptyProductsHint}</p>{brandProducts.length > 0 && <Button onClick={() => { setQuery(''); setStatus('all'); go({ line: '' }); }}>{t.clearFilters}</Button>}</div>}
            <div className="mg-table-footer"><span>{t.resultCount} {filtered.length} / {brandProducts.length} {t.productsUnit}</span><span>{t.unverifiedHint}</span></div>
          </section><p className="mg-footer-note"><InfoCircleOutlined/> {t.previewHint}</p>
        </>}
        {route.page === 'product' && product && <>
          <button className="mg-back" onClick={() => go({ page: 'catalog', product: '', sku: '' })}><ArrowLeftOutlined/>{t.backCatalog}</button>
          <div className="mg-product-header"><button className="mg-product-cover" aria-label={t.previewMedia} onClick={() => product.primaryAsset && setImage(product.primaryAsset)}><Photo asset={product.primaryAsset}/></button><div className="mg-product-heading"><span className="mg-eyebrow">{product.line.name}</span><h1>{modelName(product)}</h1><p>{product.name}</p><div className="mg-inline-stats"><Status document={product} draft={drafts[product.id]}/><span>{product.skus.length} {t.skusUnit}</span><span>{product.assets.length} {t.assetsUnit}</span></div></div><div className="mg-heading-actions"><Button icon={<LinkOutlined/>} onClick={() => setSourceId(product.id)}>{t.source}</Button><Button type="primary" icon={<EditOutlined/>} onClick={() => openEditor(product)}>{t.editBasic}</Button></div></div>
          <Tabs items={ui.productSections.map(item => ({ ...item, ...(item.id === 'skus' ? { count: product.skus.length } : {}) }))} value={route.tab} onChange={tab => go({ tab, sku: '' })} className="mg-product-tabs"/>
          <div className="mg-product-body"><Issues document={product}/>
          {route.tab === 'facts' && <div className="mg-split"><div><section className="mg-section"><div className="mg-section-heading"><div><h2>{t.sharedFacts}</h2><p>{t.sharedHint}</p></div><Button type="text" icon={<EditOutlined/>} onClick={() => openEditor(product)}>{t.edit}</Button></div><Facts fields={product.fields}/></section>{prose(product)}</div><aside className="mg-side-summary"><h3>{t.related}</h3><div className="mg-relation-tree"><button onClick={() => go({ page: 'profile', product: '', section: 'basic' })}>{brand.name}</button><button onClick={() => go({ page: 'catalog', product: '', line: product.line.id })}>↳ {product.line.name}</button><strong>↳ {modelName(product)}</strong></div><hr/><h3>{t.variants}</h3>{product.skus.map(sku => <button className="mg-sku-summary" key={sku.id} onClick={() => go({ tab: 'skus', sku: sku.id })}><Photo asset={sku.primaryAsset}/><span><strong>{sku.fields.color || sku.name}</strong><small>{sku.fields.sku_code}</small></span><ArrowRightOutlined/></button>)}<hr/><Button block onClick={() => confirmPreview(product)}>{t.confirmPreview}</Button><Button block type="text" icon={<DownloadOutlined/>} onClick={() => exportDoc(product)}>{t.download}</Button></aside></div>}
          {route.tab === 'skus' && <section className="mg-panel"><div className="mg-panel-header"><div><h2>{t.compare}</h2><p>{t.skuHint}</p></div><Button icon={<PlusOutlined/>} onClick={() => create('sku', product.id)}>{t.newSku}</Button></div>{product.skus.length ? <div className="mg-table-wrap"><table className="mg-table mg-sku-matrix"><thead><tr><th>{t.variants}</th>{ui.matrixFields.map(key => <th key={key}>{label(key)}</th>)}<th>{t.action}</th></tr></thead><tbody><tr className="mg-shared-row"><th>{t.sharedColumn}</th>{ui.matrixFields.map(key => <td key={key}>{fmt(product.fields[key])}</td>)}<td><Button type="text" size="small" onClick={() => openEditor(product)}>{t.edit}</Button></td></tr>{product.skus.map(sku => <tr key={sku.id} className={route.sku === sku.id ? 'selected' : ''} onClick={() => go({ sku: sku.id })}><td><button className="mg-sku-cell" onClick={event => { event.stopPropagation(); go({ sku: sku.id }); }}><Photo asset={sku.primaryAsset}/><span><strong>{sku.fields.color || sku.name}</strong><small>{sku.name}</small></span></button></td>{ui.matrixFields.map(key => <td key={key}><span>{fmt(sku.effectiveFields[key])}</span><small className={'mg-source-pill ' + (sku.fieldSources[key]?.inherited ? 'inherited' : sku.overrides.includes(key) ? 'override' : 'own')}>{sku.fieldSources[key]?.inherited ? t.inherited : sku.overrides.includes(key) ? t.override : t.own}</small></td>)}<td><Button type="text" icon={<EditOutlined/>} aria-label={t.editSku + ' · ' + sku.fields.sku_code} onClick={event => { event.stopPropagation(); go({ sku: sku.id }); }}>{t.edit}</Button></td></tr>)}</tbody></table></div> : <div className="mg-empty"><h3>{t.skuEmpty}</h3><p>{t.skuEmptyHint}</p></div>}<div className="mg-table-footer"><span>{t.sharedHint}</span><span>{t.draft}</span></div></section>}
          {route.tab === 'media' && <section className="mg-section">{gallery(product)}</section>}
          </div>
        </>}
      </main>
    </div>
    {editor && <Editor key={[editor.id, editor.blockId, editor.createKind, editor.nonce].join(':')} context={editor} data={data} t={t} labels={ui.fieldLabels} onDirty={markDirty} onClose={closeEditor} onSave={persist} onSource={document => setSourceId(document.id)}/>}
    <Drawer rootClassName="mg-drawer mg-source-drawer" title={t.source} open={Boolean(source)} width={440} zIndex={1100} onClose={() => setSourceId('')} closable={false} extra={<Button type="text" aria-label={t.close} onClick={() => setSourceId('')}>×</Button>}>{source && <div className="mg-drawer-content"><h2>{source.name}</h2><Status document={source} draft={drafts[source.id]}/><p className="mg-muted">{t.sourceDescription}</p><Sources document={source}/><Issues document={source}/><Button icon={<DownloadOutlined/>} onClick={() => exportDoc(source)}>{t.download}</Button><details className="mg-raw"><summary>{t.advanced}</summary><small>{t.documentId}</small><code>{source.id}</code><pre>{source.raw}</pre></details></div>}</Drawer>
    <Modal open={Boolean(image)} onCancel={() => setImage(null)} footer={null} width={1050} className="mg-media-preview" rootClassName="mg-modal" title={image?.name} zIndex={1200} closeIcon={<span aria-label={t.close}>×</span>}>{image && <><div className="mg-media-stage">{image.media?.mime?.startsWith('image/') ? <Photo asset={image}/> : image.media?.mime?.startsWith('video/') ? <video src={image.url} controls/> : <div className="mg-file-preview"><FileOutlined/><p>{image.name}</p></div>}</div><div className="mg-media-caption"><span>{image.session ? t.sessionOnly : t.sourceFixture}</span><span>{image.fields?.rights || ''}</span><a href={image.url} target="_blank" rel="noreferrer">{t.downloadFile}<ArrowRightOutlined/></a></div></>}</Modal>
  </div>;
}

const reactRoot = createRoot(document.getElementById('root'));
reactRoot.render(<ConfigProvider button={{ autoInsertSpace: false }} locale={{ locale: 'zh-cn', Empty: { description: t.missing }, Select: { notFoundContent: t.noResults }, Modal: { okText: t.done, cancelText: t.cancel }, Popconfirm: { okText: t.done, cancelText: t.cancel } }} theme={{ token: { colorPrimary: '#242825', colorInfo: '#ec5d36', colorText: '#262b28', colorBgLayout: '#f6f6f4', colorBorder: '#e4e7e3', borderRadius: 9, fontFamily: 'Inter, -apple-system, BlinkMacSystemFont, Segoe UI, Microsoft YaHei, sans-serif', controlHeight: 38, fontSize: 13 }, components: { Button: { primaryShadow: 'none', fontWeight: 500 }, Drawer: { paddingLG: 24 }, Modal: { borderRadiusLG: 16 }, Select: { optionSelectedBg: '#f1f2ef' } } }}><AntApp><Management/></AntApp></ConfigProvider>);
if (import.meta.hot) import.meta.hot.dispose(() => reactRoot.unmount());
