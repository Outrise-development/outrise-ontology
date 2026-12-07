import React, { useEffect, useMemo, useRef, useState } from 'react';
import { createRoot } from 'react-dom/client';
import { App as AntApp, Button, ConfigProvider, Drawer, Input, Modal, Select, Tooltip } from 'antd';
import { AppstoreOutlined, ArrowDownOutlined, ArrowLeftOutlined, ArrowRightOutlined, ArrowUpOutlined, BookOutlined, CheckOutlined, CheckCircleOutlined, CloseOutlined, DeleteOutlined, DownloadOutlined, ExpandOutlined, FileImageOutlined, FolderOpenOutlined, InfoCircleOutlined, LinkOutlined, LockOutlined, MobileOutlined, PictureOutlined, PlusOutlined, QuestionCircleOutlined, SaveOutlined, SearchOutlined, SettingOutlined, UndoOutlined, UnorderedListOutlined } from '@ant-design/icons';
import { studioData } from './data.js';
import { parseDocument } from './parse.js';
import { moveModule, readPlan, serializePlan, withModuleEvidence } from './model.js';
import uiRaw from '../../studio/ui.md?raw';
import planRaw from '../../studio/plan.md?raw';
import './studio.css';

const config = parseDocument(uiRaw).meta;
const t = config.text;
const initial = readPlan(planRaw);
const storageKey = `outrise:studio-preview:${initial.meta.id}:v1`;
const assetById = Object.fromEntries(studioData.assets.map(asset => [asset.id, asset]));
const pointById = Object.fromEntries(studioData.strategy.sellingPoints.map(point => [point.id, point]));
const sectionIcons = { overview: AppstoreOutlined, facts: BookOutlined, strategy: LinkOutlined, creative: FileImageOutlined, listings: FolderOpenOutlined };
const serializeDraft = (meta, modules) => serializePlan(withModuleEvidence(meta, modules, studioData.strategy), modules);

function loadDraft() {
  try {
    const saved = localStorage.getItem(storageKey);
    if (!saved) return { ...initial, saved: false };
    const parsed = readPlan(saved);
    if (parsed.meta.id !== initial.meta.id || !parsed.modules.length || new Set(parsed.modules.map(m => m.id)).size !== parsed.modules.length) throw new Error();
    serializeDraft(parsed.meta, parsed.modules);
    return { ...parsed, saved: true };
  } catch { return { ...initial, saved: false, loadError: true }; }
}

function IconButton({ label, icon, ...props }) {
  return <Tooltip title={label}><Button type="text" aria-label={label} icon={icon} {...props}/></Tooltip>;
}

function Photo({ asset, className = '', ...props }) {
  return asset ? <img src={asset.url} alt={asset.fields?.alt || asset.name} className={className} {...props}/> : <div className={`photo-empty ${className}`}><PictureOutlined/><span>{t.noImage}</span></div>;
}

function Studio() {
  const { message, modal } = AntApp.useApp();
  const [boot] = useState(loadDraft);
  const [modules, setModules] = useState(boot.modules);
  const [selectedId, setSelectedId] = useState(boot.modules[0].id);
  const [savedRaw, setSavedRaw] = useState(() => serializeDraft(boot.meta, boot.modules));
  const [hasSaved, setHasSaved] = useState(boot.saved);
  const [assetPicker, setAssetPicker] = useState(false);
  const [assetSearch, setAssetSearch] = useState('');
  const [showSource, setShowSource] = useState(false);
  const [showZoom, setShowZoom] = useState(false);
  const [showAdd, setShowAdd] = useState(false);
  const [showInfo, setShowInfo] = useState(false);
  const [view, setView] = useState('compose');
  const [portrait, setPortrait] = useState(false);
  const moduleRefs = useRef({});
  const selected = modules.find(module => module.id === selectedId) || modules[0];
  const selectedIndex = modules.findIndex(module => module.id === selected.id);
  const asset = assetById[selected.attrs.asset];
  const point = pointById[selected.attrs.point];
  const serialization = useMemo(() => {
    try { return { raw: serializeDraft(boot.meta, modules), error: false }; }
    catch { return { raw: '', error: true }; }
  }, [boot.meta, modules]);
  const raw = serialization.raw;
  const dirty = serialization.error || raw !== savedRaw;
  const filteredAssets = studioData.assets.filter(item => `${item.name} ${item.fields?.role || ''}`.toLowerCase().includes(assetSearch.toLowerCase()));
  const canMove = delta => moveModule(modules, selected.id, delta).map(m => m.id).join() !== modules.map(m => m.id).join();

  useEffect(() => { document.title = t.documentTitle; if (boot.loadError) message.warning(t.loadError); }, []);
  useEffect(() => {
    const beforeUnload = event => { if (dirty) { event.preventDefault(); event.returnValue = ''; } };
    window.addEventListener('beforeunload', beforeUnload);
    return () => window.removeEventListener('beforeunload', beforeUnload);
  }, [dirty]);

  function updateSelected(update) {
    setModules(current => current.map(module => module.id === selected.id ? { ...module, ...update, attrs: { ...module.attrs, ...(update.attrs || {}) } } : module));
  }
  function move(delta) {
    setModules(current => moveModule(current, selected.id, delta));
    requestAnimationFrame(() => moduleRefs.current[selected.id]?.focus());
  }
  function save() {
    if (serialization.error) { message.error(t.invalidBrief); return; }
    try { localStorage.setItem(storageKey, raw); setSavedRaw(raw); setHasSaved(true); message.success(t.saveSuccess); }
    catch { message.error(t.saveError); }
  }
  function download() {
    if (serialization.error) { message.error(t.invalidBrief); return; }
    const url = URL.createObjectURL(new Blob([raw], { type: 'text/markdown;charset=utf-8' }));
    const anchor = document.createElement('a'); anchor.href = url; anchor.download = t.exportFile; anchor.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000); message.success(t.exportSuccess);
  }
  function reset() {
    modal.confirm({ title: t.resetTitle, content: t.resetBody, okText: t.resetOk, cancelText: t.cancel,
      onOk: () => { try { localStorage.removeItem(storageKey); } catch {} setModules(initial.modules); setSelectedId(initial.modules[0].id); setSavedRaw(serializeDraft(initial.meta, initial.modules)); setHasSaved(false); message.success(t.resetSuccess); } });
  }
  function remove() {
    if (selected.attrs.fixed === 'true') return;
    modal.confirm({ title: t.deleteTitle, content: t.deleteBody, okText: t.deleteOk, cancelText: t.cancel, okButtonProps: { danger: true },
      onOk: () => { setModules(current => current.filter(module => module.id !== selected.id)); setSelectedId(modules[Math.max(0, selectedIndex - 1)].id); } });
  }
  function add(type) {
    const id = `navi-${type.id}-${crypto.randomUUID().slice(0, 8)}`;
    setModules(current => [...current, { id, type: 'richtext', title: type.label, content: '', attrs: { region: 'content', policy: 'local-edit', purpose: 'brief', preview_type: type.id, title: type.label, caption: '' } }]);
    setSelectedId(id); setShowAdd(false); setView('compose');
  }
  function chooseAsset(item) { updateSelected({ attrs: { asset: item.id } }); setAssetPicker(false); }
  function openAssets() { setAssetSearch(''); setAssetPicker(true); }

  return <div className="studio-app">
    <aside className="studio-sidebar">
      <div className="studio-logo"><span className="logo-symbol"><AppstoreOutlined/></span><strong>{t.wordmark}</strong></div>
      <div className="sidebar-tagline">{t.tagline}</div>
      <nav className="global-nav" aria-label={t.workspace}>
        <button className="active" onClick={() => { window.location.href = './catalog.html'; }}><AppstoreOutlined/>{t.workspace}<span className="active-dot"/></button>
        <button onClick={openAssets}><FolderOpenOutlined/>{t.shared}</button>
        <Tooltip title={t.otherPage}><button disabled><CheckCircleOutlined/>{t.inbox}</button></Tooltip>
      </nav>
      <div className="sidebar-context"><span className="eyebrow">{t.currentBrand}</span><div className="brand-row"><span className="brand-avatar">{studioData.brand.name.slice(0, 1)}</span><div><strong>{studioData.brand.name}</strong><small>{t.brandTheme}</small></div></div></div>
      <div className="sidebar-context product-context"><span className="eyebrow">{t.currentProduct}</span><Photo asset={assetById.asset_inuk_navi_main}/><strong>{t.productShort}</strong><span>{t.productType}</span><small>{t.collection}</small></div>
      <div className="sidebar-bottom"><p>{t.sidebarFoot}<br/><span>{t.sidebarFootSub}</span></p><button onClick={() => setShowInfo(true)}><QuestionCircleOutlined/>{t.settings}<ArrowRightOutlined/></button></div>
    </aside>

    <div className="studio-main">
      <header className="studio-topbar"><div className="breadcrumbs"><span>{t.productLibrary}</span><span>/</span><span>{studioData.brand.name}</span><span>/</span><strong>{t.productShort}</strong></div><Tooltip title={t.previewHint}><span className="preview-badge"><span/>{t.previewBadge}</span></Tooltip><IconButton label={t.settings} icon={<InfoCircleOutlined/>} onClick={() => setShowInfo(true)}/></header>
      <div className="product-navigation" aria-label={t.currentProduct}>{config.sections.map(section => { const Icon = sectionIcons[section.id]; return <Tooltip key={section.id} title={section.id === 'creative' ? undefined : t.otherPage}><button className={section.id === 'creative' ? 'active' : ''} disabled={section.id !== 'creative'} onClick={() => setView('compose')}><Icon/>{section.label}</button></Tooltip>; })}</div>

      <section className="studio-heading"><div><div className="eyebrow">{t.collection}<span className="eyebrow-divider"/>{t.productShort}</div><h1>{t.pageTitle}<span className="draft-badge">{t.draft}</span></h1><p>{t.pageSubtitle}</p></div><div className="heading-actions"><Tooltip title={t.saveScope}><span className={`save-state ${dirty ? 'dirty' : ''}`}><span/>{dirty ? t.unsaved : hasSaved ? t.saved : t.original}</span></Tooltip><Button icon={<DownloadOutlined/>} onClick={download}>{t.export}</Button><Button type="primary" icon={<SaveOutlined/>} onClick={save} disabled={!dirty && hasSaved}>{t.save}</Button></div></section>

      <div className="studio-tabs" role="tablist" aria-label={t.pageTitle}>{[{id:'compose',label:t.editTab,icon:<UnorderedListOutlined/>},{id:'assets',label:t.assetsTab,icon:<PictureOutlined/>},{id:'deliverables',label:t.deliverablesTab,icon:<CheckCircleOutlined/>}].map(tab => <button key={tab.id} role="tab" aria-selected={view===tab.id} onClick={() => setView(tab.id)} className={view===tab.id?'active':''}>{tab.icon}{tab.label}{tab.id === 'assets' && <span className="count-badge">{studioData.assets.length}</span>}</button>)}<div className="tabs-end"><LinkOutlined/>{t.commonPlan}<span className="small-dot"/></div></div>

      {view === 'compose' && <div className="composer-layout" role="tabpanel" aria-label={t.editTab}>
        <section className="module-column"><div className="column-heading"><h2>{t.moduleTitle}</h2><span>{String(modules.length).padStart(2,'0')}</span></div><p className="column-description">{t.moduleHint}</p>
          <div className="module-list">{modules.map((module,index) => <button ref={node=>{moduleRefs.current[module.id]=node;}} key={module.id} className={`module-item ${selected.id===module.id?'selected':''}`} onClick={()=>setSelectedId(module.id)} aria-pressed={selected.id===module.id} aria-label={`${index+1}. ${module.title}`}>
            <span className="module-number">{String(index+1).padStart(2,'0')}</span><Photo asset={assetById[module.attrs.asset]} loading="lazy"/><span className="module-item-copy"><strong>{config.typeLabels[module.attrs.preview_type] || module.attrs.preview_type}</strong><span>{module.title}</span></span>{module.attrs.fixed==='true'?<LockOutlined className="module-lock"/>:<span className="module-handle" aria-hidden="true">⠿</span>}
          </button>)}</div>
          <Button type="dashed" block icon={<PlusOutlined/>} onClick={()=>setShowAdd(true)} className="add-module">{t.addModule}</Button>
          <div className="module-toolbar"><IconButton label={t.moveUp} icon={<ArrowUpOutlined/>} onClick={()=>move(-1)} disabled={!canMove(-1)}/><IconButton label={t.moveDown} icon={<ArrowDownOutlined/>} onClick={()=>move(1)} disabled={!canMove(1)}/><span/><IconButton label={t.deleteModule} icon={<DeleteOutlined/>} onClick={remove} disabled={selected.attrs.fixed==='true'}/></div>
          <div className="module-note"><InfoCircleOutlined/><span>{t.workingNote}</span></div>
          <button className="reset-link" onClick={reset}><UndoOutlined/>{t.reset}</button>
        </section>

        <section className="preview-column"><div className="preview-toolbar"><div><span className="live-dot"/>{t.stageLabel}<span className="preview-page">{String(selectedIndex+1).padStart(2,'0')} / {String(modules.length).padStart(2,'0')}</span></div><div className="preview-controls"><IconButton label={t.desktop} icon={<PictureOutlined/>} className={!portrait?'selected':''} onClick={()=>setPortrait(false)}/><IconButton label={t.mobile} icon={<MobileOutlined/>} className={portrait?'selected':''} onClick={()=>setPortrait(true)}/><span className="toolbar-divider"/><IconButton label={t.fullscreen} icon={<ExpandOutlined/>} disabled={!asset} onClick={()=>setShowZoom(true)}/></div></div>
          <div className="preview-stage"><article className={`creative-card ${portrait?'portrait':''}`}><div className="creative-image"><Photo asset={asset}/>{asset && <span className="image-type">{config.typeLabels[selected.attrs.preview_type]}</span>}</div><div className="creative-copy"><span className="creative-kicker">{t.previewKicker}</span><h2>{selected.title}</h2><p>{selected.attrs.caption}</p><div className="creative-copy-footer"><span>{t.brandTheme}</span><span>{String(selectedIndex+1).padStart(2,'0')}</span></div></div></article><p className="stage-caption">{t.stageNote}</p></div>
          <div className="filmstrip">{modules.map((module,index)=><button key={module.id} onClick={()=>setSelectedId(module.id)} className={selected.id===module.id?'active':''} aria-label={`${t.selectedModule} ${index+1}: ${module.title}`}><Photo asset={assetById[module.attrs.asset]} loading="lazy"/><span>{String(index+1).padStart(2,'0')}</span></button>)}</div>
          <div className="source-strip"><LinkOutlined/><span>{t.aboutData}</span><button onClick={()=>setShowSource(true)}>{t.viewSource}<ArrowRightOutlined/></button></div>
        </section>

        <aside className="inspector-column"><div className="column-heading"><h2>{t.inspector}</h2><SettingOutlined/></div><div className="inspector-section"><div className="inspector-meta"><span>{config.typeLabels[selected.attrs.preview_type]}</span>{selected.attrs.fixed==='true' && <span><LockOutlined/>{t.fixed}</span>}</div><label htmlFor="module-title">{t.titleLabel}</label><Input id="module-title" value={selected.title} onChange={event=>updateSelected({title:event.target.value})}/><label htmlFor="module-caption">{t.captionLabel}</label><Input.TextArea id="module-caption" value={selected.attrs.caption || ''} onChange={event=>updateSelected({attrs:{caption:event.target.value}})} autoSize={{minRows:2,maxRows:4}}/></div>
          <div className="inspector-section"><div className="field-heading"><label>{t.assetLabel}</label><button onClick={openAssets}>{asset?t.replaceAsset:t.chooseAsset}</button></div><button className="selected-asset" onClick={openAssets}><Photo asset={asset}/><span><strong>{asset?.name || t.noImage}</strong><small>{asset?.stage === 'final' ? t.finalAsset : t.originalAsset}</small></span><ArrowRightOutlined/></button></div>
          <div className="inspector-section"><label htmlFor="module-point">{t.pointLabel}</label><Select id="module-point" aria-label={t.pointLabel} value={selected.attrs.point || undefined} placeholder={t.selectPoint} allowClear onChange={value=>updateSelected({attrs:{point:value || ''}})} options={studioData.strategy.sellingPoints.map(p=>({value:p.id,label:p.feature}))} popupMatchSelectWidth={300}/>{point && <div className="point-evidence"><LinkOutlined/><p>{point.benefit}</p></div>}<button className="evidence-link" onClick={()=>setShowSource(true)}>{t.viewEvidence}<ArrowRightOutlined/></button></div>
          <div className="inspector-section brief-section"><label htmlFor="module-brief">{t.briefLabel}</label><Input.TextArea id="module-brief" value={selected.content} placeholder={t.briefHint} status={serialization.error?'error':undefined} autoSize={{minRows:4,maxRows:9}} onChange={event=>updateSelected({content:event.target.value})}/>{serialization.error&&<p role="alert" className="brief-error">{t.invalidBrief}</p>}</div><div className="inspector-foot"><LockOutlined/>{t.editNotice}</div>
        </aside>
      </div>}

      {view === 'assets' && <section className="library-page" role="tabpanel" aria-label={t.assetsTab}><div className="library-heading"><div><h2>{t.assetsTab}<span>{studioData.assets.length} {t.assetCount}</span></h2><p>{t.aboutData}</p></div><Input aria-label={t.assetSearch} placeholder={t.assetSearch} prefix={<SearchOutlined/>} value={assetSearch} onChange={e=>setAssetSearch(e.target.value)}/></div><div className="asset-grid">{filteredAssets.map(item=><AssetTile key={item.id} item={item} selected={selected.attrs.asset===item.id} onChoose={()=>{chooseAsset(item);setView('compose');}}/>)}</div>{!filteredAssets.length&&<p className="empty-results">{t.noResults}</p>}</section>}
      {view === 'deliverables' && <section className="deliverables-empty" role="tabpanel" aria-label={t.deliverablesTab}><CheckCircleOutlined/><h2>{t.deliverablesEmpty}</h2><p>{t.deliverablesHint}</p><Button onClick={()=>setView('compose')} icon={<ArrowLeftOutlined/>}>{t.editTab}</Button></section>}
    </div>

    <Drawer rootClassName="studio-overlay" title={t.assetLibrary} placement="right" width="min(720px, 100vw)" open={assetPicker} onClose={()=>setAssetPicker(false)} closeIcon={<span aria-label={t.close}><CloseOutlined/></span>}><div className="asset-picker-intro"><span>{studioData.assets.length} {t.assetCount}</span><span>{t.productShort}</span></div><Input aria-label={t.assetSearch} placeholder={t.assetSearch} prefix={<SearchOutlined/>} value={assetSearch} onChange={e=>setAssetSearch(e.target.value)}/><div className="asset-grid picker-grid">{filteredAssets.map(item=><AssetTile key={item.id} item={item} selected={selected.attrs.asset===item.id} onChoose={()=>chooseAsset(item)}/>)}</div>{!filteredAssets.length&&<p className="empty-results">{t.noResults}</p>}</Drawer>
    <Drawer rootClassName="studio-overlay" title={t.sourceTitle} width="min(520px, 100vw)" open={showSource} onClose={()=>setShowSource(false)} closeIcon={<span aria-label={t.close}><CloseOutlined/></span>}><span className="source-status"><InfoCircleOutlined/>{t.sourceStatus}</span><p className="source-intro">{t.evidenceHint}</p><SourceSection title={t.sourceStrategy} document={studioData.strategy}>{point?<><h3>{point.feature}</h3><p>{point.advantage}</p><p>{point.benefit}</p></>:<p>{t.sourceEmpty}</p>}</SourceSection><SourceSection title={t.sourceFact} document={studioData.product}><dl className="source-facts">{['material','volume','weight','dimensions'].map(key=><React.Fragment key={key}><dt>{config.factLabels?.[key]||key}</dt><dd>{formatValue(studioData.product.fields[key])}</dd></React.Fragment>)}</dl></SourceSection>{asset&&<SourceSection title={t.sourceAsset} document={asset}><Photo asset={asset}/><h3>{asset.name}</h3><p>{asset.fields.rights}</p></SourceSection>}</Drawer>
    <Modal rootClassName="studio-overlay" title={t.addTitle} open={showAdd} footer={null} onCancel={()=>setShowAdd(false)} closeIcon={<span aria-label={t.close}><CloseOutlined/></span>}><p className="modal-intro">{t.addHint}</p><div className="module-types">{config.moduleTypes.map(type=><button key={type.id} onClick={()=>add(type)}><PictureOutlined/><span><strong>{type.label}</strong><small>{type.description}</small></span><PlusOutlined/></button>)}</div></Modal>
    <Modal rootClassName="studio-overlay" title={t.zoomTitle} open={showZoom} footer={null} width="min(1000px, 96vw)" onCancel={()=>setShowZoom(false)} closeIcon={<span aria-label={t.close}><CloseOutlined/></span>}><div className="zoom-stage"><Photo asset={asset}/></div><p className="zoom-caption">{asset?.name}</p></Modal>
    <Modal rootClassName="studio-overlay" title={t.readmeTitle} open={showInfo} onCancel={()=>setShowInfo(false)} footer={<Button type="primary" onClick={()=>setShowInfo(false)}>{t.close}</Button>} closeIcon={<span aria-label={t.close}><CloseOutlined/></span>}><p className="about-copy">{t.readmeBody}</p></Modal>
  </div>;
}

function AssetTile({item,selected,onChoose}) {
  return <button className={`asset-tile ${selected?'selected':''}`} onClick={onChoose} aria-label={`${t.useAsset}: ${item.name}`}><div><Photo asset={item} loading="lazy"/>{selected&&<span className="asset-check"><CheckOutlined/></span>}</div><strong>{item.name}</strong><span>{selected?t.selectedAsset:item.stage === 'final' ? t.finalAsset : t.originalAsset}<ArrowRightOutlined/></span></button>;
}
function formatValue(value) { if(value==null)return '—';if(Array.isArray(value))return value.join(' · ');if(typeof value==='object'){if('value'in value)return `${value.value} ${value.unit||''}`;return Object.values(value).join(' × ');}return String(value); }
function SourceSection({title,document,children}) {
  return <section className="source-section"><span className="eyebrow">{title}</span>{children}<details><summary>{t.sourceId}</summary><code>{document.id}</code></details>{document.sources?.filter(s=>s.url).map((source,index)=><a key={index} href={source.url} target="_blank" rel="noreferrer">{t.sourceOrigin}<LinkOutlined/></a>)}</section>;
}

const studioRoot = import.meta.hot?.data.root || createRoot(document.getElementById('root'));
if (import.meta.hot) import.meta.hot.data.root = studioRoot;
studioRoot.render(<ConfigProvider theme={{token:{colorPrimary:'#262e2b',colorText:'#262e2b',colorBorder:'#e2e5e0',borderRadius:6,fontFamily:'"Segoe UI", "Microsoft YaHei", sans-serif',fontSize:14,controlHeight:36},components:{Button:{primaryShadow:'none',defaultShadow:'none'},Input:{activeShadow:'0 0 0 2px rgba(61,105,78,.08)'},Drawer:{paddingLG:24}}}} locale={{locale:'zh-cn',global:{close:t.close},Empty:{description:t.noResults},Modal:{okText:t.close,cancelText:t.cancel},Select:{notFoundContent:t.noResults}}}><AntApp><Studio/></AntApp></ConfigProvider>);
