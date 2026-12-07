import { buildCatalogData } from './parse.js';
import schemaRaw from '../../demo/schemas/product.md?raw';

const documents = import.meta.glob('/examples/inuk/entities/*.md', {
  eager: true, query: '?raw', import: 'default',
});
const media = import.meta.glob('/examples/inuk/media/inuk/*', {
  eager: true, query: '?url', import: 'default',
});

export const catalogData = buildCatalogData(documents, media, schemaRaw);
export { filterProducts, parseDocument } from './parse.js';
