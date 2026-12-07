import { parseDocument } from '../../shared/protocol.js';
import productSchema from '../../demo/schemas/product.md?raw';

const fixtureDocuments = import.meta.glob(['/examples/inuk/entities/*.md', '/demo/entities/*.md'], {
  eager: true, query: '?raw', import: 'default',
});
const fixtureMedia = import.meta.glob(['/examples/inuk/media/inuk/*', '/demo/media/*'], {
  eager: true, query: '?url', import: 'default',
});

// Fixture MD remains the source; browser edits are separately serialized MD drafts.
export const initialDocuments = Object.create(null);
for (const raw of Object.values(fixtureDocuments)) {
  const id = parseDocument(raw).meta.id;
  if (initialDocuments[id]) throw new Error('duplicate_fixture_id:' + id);
  initialDocuments[id] = raw;
}
export const mediaUrls = Object.fromEntries(Object.entries(fixtureMedia).map(([path, url]) => [path.replace(/^\/(?:examples\/inuk|demo)\//, ''), url]));
export const schemaRaw = productSchema;
