import React, { useEffect, useMemo, useState } from 'react';
import { createRoot } from 'react-dom/client';
import { App as AntApp, Button, ConfigProvider, Drawer, Input, Modal, Select, Tooltip } from 'antd';
import { AppstoreOutlined, ArrowRightOutlined, CheckOutlined, DownloadOutlined, FileImageOutlined, FolderOpenOutlined, InfoCircleOutlined, LinkOutlined, PictureOutlined, SearchOutlined, TableOutlined, WarningOutlined } from '@ant-design/icons';
import Markdown from 'react-markdown';
import { catalogData, filterProducts, parseDocument } from './data.js';
import uiRaw from '../../catalog/ui.md?raw';
import './catalog.css';

const ui = parseDocument(uiRaw).meta;
const t = ui.text;
const products = [...catalogData.products].sort((a, b) => ui.productOrder.indexOf(a.id) - ui.productOrder.indexOf(b.id));
const brand = catalogData.brands[0];
const model = product => product.fields.model?.replace(/_WR$/, '') || product.name;
const stats = ['spu', 'sku', 'asset', 'listing'].map(kind => catalogData.documents.filter(document => document.kind === kind).length);
const statusLabel = product => product.sourceStatus === 'confirmed' ? t.confirmed : t.unverified;

function format(value) {
  if (value === undefined || value === null || value === '') return t.missing;
  if (typeof value === 'boolean') return value ? t.yes : t.no;
  if (Array.isArray(value)) return value.join(' · ');
  if (typeof value === 'object') return 'value' in value ? `${value.value} ${value.unit || ''}` : Object.values(value).join(' × ');
  return String(value);
}

function Photo({ asset, ...props }) {
  return asset ? <img src={asset.url} alt={asset.fields.alt || asset.name} {...props}/> : <div className="catalog-no-image"><PictureOutlined/><span>{t.noImage}</span></div>;
}

function Status({ product }) {
  return <span className={`catalog-status ${product.issues.length ? 'has-issue' : ''}`}><span/>{product.issues.length ? t.sourceConflict : statusLabel(product)}</span>;
}

function SourceLinks({ document }) {
  return <div className="catalog-source-links">{document.sources?.length ? document.sources.map((source, index) => <div key={index}>{source.url && <a href={source.url} target="_blank" rel="noreferrer"><LinkOutlined/>{t.originLink}<ArrowRightOutlined/></a>}{source.revision && <span>{t.sourceVersion} {source.revision}</span>}</div>) : <p>{t.sourceEmpty}</p>}</div>;
}

function RawDocument({ document }) {
  return <details className="catalog-raw"><summary>{t.advanced}</summary><small>{t.documentId}</small><code>{document.id}</code><pre>{document.raw}</pre></details>;
}

function ProductDetails({ product, section, setSection, download, openImage }) {
  const [skuId, setSkuId] = useState('');
  const [listingId, setListingId] = useState('');
  const sku = product.skus.find(item => item.id === skuId) || product.skus[0];
  const listing = product.listings.find(item => item.id === listingId) || product.listings[0];
  return <>
    <div className="catalog-detail-hero"><div><Photo asset={product.primaryAsset}/></div><section><span className="catalog-eyebrow">{product.line.name}</span><h2>{model(product)}</h2><p>{product.name}</p><Status product={product}/></section><Button icon={<DownloadOutlined/>} onClick={() => download(product)}>{t.export}</Button></div>
    <div className="catalog-detail-tabs" role="tablist" aria-label={t.productDetail}>{ui.sections.map(item => <button key={item.id} role="tab" aria-selected={section === item.id} onClick={() => setSection(item.id)}>{item.label}{item.id === 'variants' && <span>{product.skus.length}</span>}</button>)}</div>
    <section className="catalog-detail-body" role="tabpanel" aria-label={ui.sections.find(item => item.id === section)?.label}>
      {section === 'overview' && <>
        {product.issues.map(issue => <div className="catalog-issue" key={issue.id}><WarningOutlined/><div><strong>{t.sourceConflict}</strong><p>{issue.message}</p></div></div>)}
        <div className="catalog-section-title"><h3>{t.productFacts}</h3><span>{statusLabel(product)}</span></div><p className="catalog-detail-hint">{t.factHint}</p>
        <dl className="catalog-fact-grid">{Object.entries(product.fields).filter(([key]) => key !== 'features').map(([key, value]) => <div key={key}><dt>{ui.fieldLabels[key] || key}</dt><dd>{format(value)}</dd></div>)}</dl>
        {product.fields.features?.length > 0 && <div className="catalog-feature-list"><h3>{ui.fieldLabels.features}</h3><ul>{product.fields.features.map(feature => <li key={feature}>{feature}</li>)}</ul></div>}
        <div className="catalog-section-title"><h3>{t.source}</h3><LinkOutlined/></div><SourceLinks document={product}/>
        {product.blocks.filter(block => block.type === 'richtext' && block.id !== 'usage-note').map(block => <details className="catalog-prose" key={block.id}><summary>{block.title || t.sourceNote}</summary><Markdown>{block.content}</Markdown></details>)}
        <RawDocument document={product}/>
      </>}
      {section === 'variants' && <>
        <p className="catalog-detail-hint">{t.variantHint}</p>
        <div className="catalog-sku-picker">{product.skus.map(item => <button key={item.id} aria-pressed={sku?.id === item.id} onClick={() => setSkuId(item.id)}><Photo asset={item.primaryAsset || product.primaryAsset}/><span><strong>{item.fields.color}</strong><small>{item.fields.sku_code}</small></span>{sku?.id === item.id && <CheckOutlined/>}</button>)}</div>
        {sku && <div className="catalog-matrix-wrap"><table className="catalog-matrix"><thead><tr><th>{t.factsLabel}</th><th>{t.valueLabel}</th><th>{t.provenanceLabel}</th></tr></thead><tbody>{Object.entries(sku.effectiveFields).map(([key, value]) => { const source = sku.fieldSources[key]; return <tr key={key}><th>{ui.fieldLabels[key] || key}</th><td>{format(value)}</td><td><span className={source?.inherited ? 'catalog-inherited' : 'catalog-owned'}>{source?.inherited ? t.inherited : sku.overrides.includes(key) ? t.override : t.own}</span><small>{source?.inherited ? model(product) : sku.fields.sku_code}</small></td></tr>; })}</tbody></table><SourceLinks document={sku}/><RawDocument document={sku}/></div>}
      </>}
      {section === 'strategy' && <>
        <p className="catalog-detail-hint">{t.strategyHint}</p>
        {!product.strategies.length && <p>{t.strategyEmpty}</p>}
        {product.strategies.map(strategy => <article className="catalog-strategy" key={strategy.id}><div className="catalog-section-title"><h3>{strategy.name}</h3><span className="catalog-tag">{t.draft}</span></div><div className="catalog-scope">{t.strategyScope} · {strategy.scopes.map(id => catalogData.byId[id]?.name || id).join(' / ')}</div>
          <dl>{Object.entries(strategy.fields).map(([key, value]) => <div key={key}><dt>{ui.fieldLabels[key] || key}</dt><dd>{format(value)}</dd></div>)}</dl>
          {strategy.selling_points?.length > 0 && <div className="catalog-selling-points">{[...strategy.selling_points].sort((a,b) => a.priority-b.priority).map(point => <div key={point.id}><b>{String(point.priority).padStart(2,'0')}</b><section><strong>{point.feature}</strong><p>{point.benefit}</p></section></div>)}</div>}
          {strategy.blocks.filter(block => block.type === 'richtext').map(block => <details className="catalog-prose" key={block.id}><summary>{block.title || t.sourceNote}</summary><Markdown>{block.content}</Markdown></details>)}<SourceLinks document={strategy}/><RawDocument document={strategy}/>
        </article>)}
      </>}
      {section === 'media' && <><p className="catalog-detail-hint">{t.assetHint}</p><div className="catalog-media-grid">{product.assets.map(asset => <button key={asset.id} onClick={() => openImage(asset)}><div><Photo asset={asset} loading="lazy"/></div><strong>{asset.name}</strong><span>{asset.stage === 'final' ? t.assetFinal : t.assetSource}</span></button>)}</div></>}
      {section === 'channels' && <>
        <p className="catalog-detail-hint">{t.channelHint}</p>
        <div className="catalog-platform-tabs">{product.listings.map(item => <button key={item.id} aria-pressed={listing?.id === item.id} onClick={() => setListingId(item.id)}>{ui.platforms[item.platform] || item.platform}<span>{t.draft}</span></button>)}</div>
        {listing ? <article className="catalog-listing"><div className="catalog-section-title"><h3>{listing.name}</h3><Button type="text" icon={<DownloadOutlined/>} aria-label={t.listingSource} onClick={() => download(listing)}/></div><dl><dt>{t.listingTitle}</dt><dd>{listing.fields.title || t.missing}</dd>{listing.fields.bullet_points && <><dt>{t.listingBullets}</dt><dd><ol>{listing.fields.bullet_points.map((bullet,index) => <li key={index}>{bullet}</li>)}</ol></dd></>}</dl>{listing.blocks.filter(block => block.type === 'richtext').map(block => <details className="catalog-prose" key={block.id}><summary>{block.title || t.listingDescription}</summary><Markdown>{block.content}</Markdown></details>)}<h4>{t.mediaOrder}</h4><div className="catalog-listing-media">{listing.assets?.map((id,index) => { const asset = catalogData.byId[id]; return asset?.url && <button key={id} onClick={() => openImage(asset)} aria-label={asset.name}><Photo asset={asset}/><span>{index+1}</span></button>; })}</div><RawDocument document={listing}/></article> : <p>{t.channelEmpty}</p>}
      </>}
    </section>
  </>;
}

function Catalog() {
  const { message } = AntApp.useApp();
  const [query, setQuery] = useState('');
  const [lineId, setLineId] = useState('');
  const [status, setStatus] = useState('all');
  const [view, setView] = useState('list');
  const [selectedId, setSelectedId] = useState(ui.defaultProduct);
  const [detailOpen, setDetailOpen] = useState(false);
  const [section, setSection] = useState('overview');
  const [helpOpen, setHelpOpen] = useState(false);
  const [imageAsset, setImageAsset] = useState(null);
  const filtered = useMemo(() => filterProducts(products, { query, lineId, status }), [query, lineId, status]);
  const selected = filtered.find(product => product.id === selectedId) || filtered[0];
  const issues = filtered.flatMap(product => product.issues.map(issue => ({ ...issue, product })));
  useEffect(() => { document.title = t.documentTitle; }, []);
  function openDetails(product, nextSection = 'overview') { setSelectedId(product.id); setSection(nextSection); setDetailOpen(true); }
  function quickLook(product) { if (window.matchMedia('(max-width:1100px)').matches) openDetails(product); else setSelectedId(product.id); }
  function resetFilters() { setQuery(''); setLineId(''); setStatus('all'); }
  function download(document) {
    const url = URL.createObjectURL(new Blob([document.raw], {type:'text/markdown;charset=utf-8'}));
    const anchor = window.document.createElement('a'); anchor.href=url; anchor.download=document.id+t.fileNameSuffix; anchor.click();
    setTimeout(() => URL.revokeObjectURL(url),1000); message.success(t.downloadDone);
  }
  return <div className="catalog-app">
    <aside className="catalog-sidebar">
      <a href="./catalog.html" className="catalog-logo"><AppstoreOutlined/><strong>{t.wordmark}</strong></a><span className="catalog-workspace-label">{t.workspace}</span>
      <div className="catalog-brand"><span>{brand.name.slice(0,1)}</span><div><strong>{brand.name}</strong><small>{t.brandTheme}</small></div></div>
      <span className="catalog-nav-label">{t.primaryNav}</span><nav aria-label={t.workspaceName}><button className="active" onClick={resetFilters}><FolderOpenOutlined/>{t.catalog}<span className="catalog-active-dot"/></button><a href="./studio.html"><FileImageOutlined/>{t.studio}<ArrowRightOutlined/></a></nav>
      <div className="catalog-collections"><span className="catalog-nav-label">{t.collections}</span><button className={!lineId?'selected':''} onClick={() => setLineId('')}><span className="collection-square"/>{t.allLines}<small>{products.length}</small></button>{catalogData.lines.map(line => <button key={line.id} className={lineId===line.id?'selected':''} onClick={() => setLineId(line.id)}><span className="collection-square"/><span>{line.name.replace(/ Collection$/, '')}</span><small>{products.filter(product => product.parent===line.id).length}</small></button>)}</div>
      <div className="catalog-sidebar-bottom"><div className="catalog-brand-note"><span>{t.brandTheme}</span><p>{t.sidebarFoot}</p></div><button onClick={() => setHelpOpen(true)}><InfoCircleOutlined/>{t.help}<ArrowRightOutlined/></button></div>
    </aside>
    <main className="catalog-main">
      <header className="catalog-topbar"><div>{t.breadcrumb}<span>/</span>{brand.name}<span>/</span><b>{t.productLibrary}</b></div><Tooltip title={t.previewHint}><span className="catalog-preview-badge"><span/>{t.preview}</span></Tooltip><button aria-label={t.help} onClick={() => setHelpOpen(true)}><InfoCircleOutlined/></button></header>
      <section className="catalog-heading"><div><span className="catalog-eyebrow">{t.eyebrow}</span><h1>{t.pageTitle}<span>{brand.name}</span></h1><p>{t.subtitle}</p></div><Button type="primary" icon={<DownloadOutlined/>} disabled={!selected} onClick={() => download(selected)}>{t.export}</Button></section>
      <section className="catalog-summary" aria-label={t.productLibrary}>{stats.map((count,index) => <div key={index}><strong>{String(count).padStart(2,'0')}</strong><span>{[t.products,t.skus,t.assets,t.listings][index]}</span></div>)}<p><span className="catalog-green-dot"/>{t.sourceDisclaimer}</p></section>
      <div className="catalog-workspace">
        <section className="catalog-results">
          <div className="catalog-filter-tabs" role="tablist" aria-label={t.statusColumn}>{[{id:'all',label:t.statusAll,count:products.length},{id:'unverified',label:t.statusUnverified,count:products.filter(p=>p.sourceStatus==='unverified').length},{id:'issues',label:t.statusIssues,count:products.filter(p=>p.issues.length).length}].map(tab => <button key={tab.id} role="tab" aria-selected={status===tab.id} onClick={() => setStatus(tab.id)}>{tab.label}<span>{tab.count}</span></button>)}</div>
          <div className="catalog-searchbar"><Input allowClear prefix={<SearchOutlined/>} placeholder={t.search} aria-label={t.searchLabel} value={query} onChange={event => setQuery(event.target.value)}/><Select aria-label={t.collectionFilter} value={lineId} onChange={setLineId} options={[{value:'',label:t.allLines},...catalogData.lines.map(line=>({value:line.id,label:line.name.replace(/ Collection$/,'')}))]}/><div className="catalog-view-toggle"><Tooltip title={t.listView}><button aria-label={t.listView} aria-pressed={view==='list'} onClick={() => setView('list')}><TableOutlined/></button></Tooltip><Tooltip title={t.gridView}><button aria-label={t.gridView} aria-pressed={view==='grid'} onClick={() => setView('grid')}><AppstoreOutlined/></button></Tooltip></div></div>
          {!filtered.length ? <div className="catalog-empty"><SearchOutlined/><h3>{t.noResults}</h3><p>{t.noResultsHint}</p><Button onClick={resetFilters}>{t.resetFilters}</Button></div> : view==='list' ? <div className="catalog-table-wrap"><table className="catalog-table"><thead><tr><th>{t.productColumn}</th><th>{t.specColumn}</th><th>{t.variantColumn}</th><th className="catalog-channel-cell">{t.channelColumn}</th><th>{t.statusColumn}</th><th><span className="catalog-sr-only">{t.details}</span></th></tr></thead><tbody>{filtered.map(product => <tr key={product.id} className={selected?.id===product.id?'selected':''}>
            <td><button className="catalog-product-cell" aria-label={`${t.quickLook}: ${product.name}`} aria-pressed={selected?.id===product.id} onClick={() => quickLook(product)}><div><Photo asset={product.primaryAsset}/></div><span><strong>{model(product)}</strong><span>{product.name.split(' · ').slice(1).join(' · ')}</span><small>{product.line.name.replace(/ Collection$/,'')}</small></span></button></td>
            <td><strong className="catalog-quantity">{format(product.fields.volume)}</strong><span className="catalog-cell-secondary">{format(product.fields.weight)}</span></td>
            <td><span className="catalog-sku-count">{product.skus.length}<small>{t.skus}</small></span><div className="catalog-variant-thumbs">{product.skus.map(sku => <Tooltip key={sku.id} title={sku.fields.color}><span><Photo asset={sku.primaryAsset || product.primaryAsset} loading="lazy"/></span></Tooltip>)}</div></td>
            <td className="catalog-channel-cell"><div className="catalog-channel-markers">{product.listings.map(listing => <Tooltip key={listing.id} title={`${ui.platforms[listing.platform]} · ${t.draft}`}><span className={listing.platform}>{ui.platforms[listing.platform]?.slice(0,1)}</span></Tooltip>)}</div><small className="catalog-cell-secondary">{product.listings.length} {t.listingUnit}</small></td>
            <td><Status product={product}/><small className="catalog-cell-secondary">{product.assets.length} {t.assetUnit}</small></td><td><button className="catalog-row-open" aria-label={`${t.viewProduct}: ${product.name}`} onClick={() => openDetails(product)}><ArrowRightOutlined/></button></td>
          </tr>)}</tbody></table></div> : <div className="catalog-product-grid">{filtered.map(product => <article className={selected?.id===product.id?'selected':''} key={product.id}><button className="catalog-grid-photo" aria-label={`${t.quickLook}: ${product.name}`} aria-pressed={selected?.id===product.id} onClick={() => quickLook(product)}><Photo asset={product.primaryAsset}/><span>{format(product.fields.volume)}</span></button><div><span className="catalog-eyebrow">{product.line.name}</span><h3>{model(product)}<button aria-label={`${t.viewProduct}: ${product.name}`} onClick={() => openDetails(product)}><ArrowRightOutlined/></button></h3><p>{product.skus.length} {t.skuUnit} · {product.assets.length} {t.assetUnit}</p><Status product={product}/></div></article>)}</div>}
          <div className="catalog-results-footer"><span>{t.visibleCount} <b>{filtered.length}</b> {t.productUnit} / {t.totalCount} {products.length} {t.productUnit}</span>{(query||lineId||status!=='all') && <button onClick={resetFilters}>{t.resetFilters}</button>}<span>{t.preview}</span></div>
          <section className="catalog-review"><div className="catalog-review-header"><div><span className="catalog-eyebrow">{t.taskEyebrow}</span><h2>{t.taskTitle}<span>{issues.length}</span></h2></div><p>{t.taskIntro}</p></div>{issues.length ? issues.map(issue => <button key={issue.documentId+issue.id} onClick={() => openDetails(issue.product)}><span className="catalog-review-icon"><WarningOutlined/></span><div><strong>{model(issue.product)}</strong><span>{issue.message}</span></div><span className="catalog-review-action">{t.taskOpen}<ArrowRightOutlined/></span></button>) : <p className="catalog-no-tasks">{t.noTasks}</p>}<footer><InfoCircleOutlined/>{t.taskFooter}</footer></section>
        </section>
        <aside className="catalog-inspector">{selected ? <><header><h2>{t.selectedProduct}</h2><span>{String(products.indexOf(selected)+1).padStart(2,'0')} / {String(products.length).padStart(2,'0')}</span></header><button className="catalog-inspector-image" aria-label={t.imagePreview} onClick={() => setImageAsset(selected.primaryAsset)}><Photo asset={selected.primaryAsset}/><span>{brand.name}</span></button><div className="catalog-inspector-content"><span className="catalog-eyebrow">{selected.line.name}</span><h2>{model(selected)}</h2><p className="catalog-inspector-name">{selected.name}</p><Status product={selected}/><dl><div><dt>{ui.fieldLabels.volume}</dt><dd>{format(selected.fields.volume)}</dd></div><div><dt>{ui.fieldLabels.weight}</dt><dd>{format(selected.fields.weight)}</dd></div><div className="full"><dt>{ui.fieldLabels.material}</dt><dd>{format(selected.fields.material)}</dd></div></dl><div className="catalog-inspector-links">{[{label:t.variantsTab,count:selected.skus.length,section:'variants'},{label:t.assets,count:selected.assets.length,section:'media'},{label:t.channelsTab,count:selected.listings.length,section:'channels'}].map(item=><button key={item.section} onClick={() => openDetails(selected,item.section)}><span>{item.label}</span><b>{item.count}</b><ArrowRightOutlined/></button>)}</div><Button block type="primary" onClick={() => openDetails(selected)}>{t.viewProduct}<ArrowRightOutlined/></Button>{selected.id===ui.defaultProduct && <a href="./studio.html" className="catalog-studio-link"><FileImageOutlined/>{t.editInStudio}<ArrowRightOutlined/></a>}<button className="catalog-source-button" onClick={() => openDetails(selected)}><LinkOutlined/>{t.source}<ArrowRightOutlined/></button></div></> : <div className="catalog-empty-inspector"><FolderOpenOutlined/><h3>{t.chooseProduct}</h3><p>{t.chooseProductHint}</p></div>}</aside>
      </div>
    </main>
    <Drawer title={t.detailTitle} width="min(1000px, 100vw)" rootClassName="catalog-overlay" open={detailOpen && !!selected} onClose={() => setDetailOpen(false)} destroyOnClose>{selected && <ProductDetails key={selected.id} product={selected} section={section} setSection={setSection} download={download} openImage={setImageAsset}/>}</Drawer>
    <Modal closable={{ 'aria-label': t.close }} title={t.imagePreview} rootClassName="catalog-overlay" open={!!imageAsset} onCancel={() => setImageAsset(null)} footer={null} width="min(1000px, 96vw)"><div className="catalog-zoom"><Photo asset={imageAsset}/></div><p>{imageAsset?.name}</p></Modal>
    <Modal closable={{ 'aria-label': t.close }} title={t.helpTitle} rootClassName="catalog-overlay" open={helpOpen} onCancel={() => setHelpOpen(false)} footer={<Button type="primary" onClick={() => setHelpOpen(false)}>{t.close}</Button>}><p className="catalog-help-copy">{t.helpBody}</p></Modal>
  </div>;
}

const root = import.meta.hot?.data.root || createRoot(document.getElementById('root'));
if (import.meta.hot) import.meta.hot.data.root = root;
root.render(<ConfigProvider theme={{token:{colorPrimary:'#293d32',colorText:'#26342c',colorBorder:'#e1e5df',borderRadius:7,fontFamily:'"Segoe UI", "Microsoft YaHei", sans-serif',fontSize:14,controlHeight:36},components:{Button:{primaryShadow:'none',defaultShadow:'none'}}}} locale={{locale:'zh-cn',global:{close:t.close},Empty:{description:t.emptyText},Select:{notFoundContent:t.emptyText},Modal:{okText:t.close,cancelText:t.cancel}}}><AntApp><Catalog/></AntApp></ConfigProvider>);
