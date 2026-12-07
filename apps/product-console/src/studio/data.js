import { buildStudioData } from './parse.js';

// Source-attributed fixtures only; this entry never reads the live workspace.
const documents = import.meta.glob('/examples/inuk/entities/*.md', {
  eager: true,
  query: '?raw',
  import: 'default',
});

// Only package NAVI media and applicable shared brand assets into the pilot.
const media = import.meta.glob([
  '/examples/inuk/media/inuk/navi_*',
  '/examples/inuk/media/inuk/wordmark.png',
  '/examples/inuk/media/inuk/brand_story.png',
], { eager: true, query: '?url', import: 'default' });

export const studioData = buildStudioData(documents, media);
export { parseDocument } from './parse.js';
