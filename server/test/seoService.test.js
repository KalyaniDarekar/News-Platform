import { test, mock } from 'node:test';
import assert from 'node:assert/strict';
import articleService from '../services/articleService.js';
import seoService from '../services/seoService.js';

test('article share metadata uses the article featured image before its OG override', async () => {
  const articleStub = mock.method(articleService, 'getArticleBySlug', async () => ({
    title: 'News story',
    slug: 'news-story',
    short_description: 'A short summary',
    featured_image: '/uploads/news-story.jpg',
    og_image: '/logo.png'
  }));

  try {
    const result = await seoService.prerenderArticleHtml(
      'news-story',
      'https://jantajournal.in',
      '<!DOCTYPE html><html><head><title>Janta Journal</title></head><body><div id="root"></div></body></html>'
    );

    assert.equal(result.notFound, false);
    assert.match(result.html, /<meta property="og:image" content="https:\/\/jantajournal\.in\/uploads\/news-story\.jpg"/);
    assert.match(result.html, /<meta name="twitter:image" content="https:\/\/jantajournal\.in\/uploads\/news-story\.jpg"/);
  } finally {
    articleStub.mock.restore();
  }
});
