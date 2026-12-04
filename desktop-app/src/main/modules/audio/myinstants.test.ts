import { describe, expect, it } from 'vitest';
import {
  MyInstants, instantPageUrl, nameFromFile, parseInstantPage, parseSearchPage, queryVariants, rankResults,
  readAiQueries, relevance, soundFileUrl
} from './myinstants';

const button = (file: string, slug: string, title: string, color = '#FF0000'): string => `
  <div class="instant">
    <div class="circle small-button-background" style="background-color:${color};"></div>
    <button class="small-button" onclick="play('${file}', 'loader-1', '${slug}')" title="Jouer ${title}" type="button"></button>
    <div class="loader" id="loader-1"></div>
    <a href="/fr/instant/${slug}/" class="instant-link link-secondary">${title}</a>
  </div>`;

describe('Myinstants : lecture des pages', () => {
  it('reads each button: file, page, title and colour', () => {
    const html = button('/media/sounds/movie_1.mp3', 'bruh-44087', 'Bruh') +
      button('/media/sounds/ah-tes-pas-bien.mp3', 'ah-t-es-pas-bien-1', 'Ah t&#39;es pas bien &amp; tout', '#00ff00');
    expect(parseSearchPage(html)).toEqual([
      { title: 'Bruh', file: 'https://www.myinstants.com/media/sounds/movie_1.mp3', page: 'https://www.myinstants.com/fr/instant/bruh-44087/', color: '#FF0000' },
      { title: "Ah t'es pas bien & tout", file: 'https://www.myinstants.com/media/sounds/ah-tes-pas-bien.mp3', page: 'https://www.myinstants.com/fr/instant/ah-t-es-pas-bien-1/', color: '#00ff00' }
    ]);
  });

  it('falls back to page links when the buttons change', () => {
    const html = '<a href="/fr/instant/oui-1/">Oui</a><a href="/fr/instant/oui-1/">Oui</a><a href="/fr/search/">x</a>';
    expect(parseSearchPage(html)).toEqual([{ title: 'Oui', file: null, page: 'https://www.myinstants.com/fr/instant/oui-1/', color: null }]);
  });

  it('reads a sound page from og:audio and cleans the title', () => {
    const html = '<meta property="og:title" content="Bruh - Myinstants" /><meta property="og:audio" content="https://www.myinstants.com/media/sounds/movie_1.mp3" />';
    expect(parseInstantPage(html, 'https://www.myinstants.com/fr/instant/bruh/')).toMatchObject({
      title: 'Bruh', file: 'https://www.myinstants.com/media/sounds/movie_1.mp3'
    });
    expect(parseInstantPage('<a href="/media/sounds/x.mp3">Télécharger MP3</a><h1>X</h1>', 'p')?.file)
      .toBe('https://www.myinstants.com/media/sounds/x.mp3');
  });

  it('only accepts Myinstants addresses', () => {
    expect(soundFileUrl('https://evil.com/media/sounds/x.mp3')).toBeNull();
    expect(soundFileUrl('/media/sounds/../x.exe')).toBeNull();
    expect(soundFileUrl('http://myinstants.com/media/sounds/a%20b.mp3')).toBe('https://www.myinstants.com/media/sounds/a%20b.mp3');
    expect(instantPageUrl('https://www.myinstants.com/en/instant/vine-boom-71/?x=1')).toBe('https://www.myinstants.com/en/instant/vine-boom-71/');
    expect(instantPageUrl('https://www.myinstants.com/fr/search/?name=a')).toBeNull();
    expect(nameFromFile('https://www.myinstants.com/media/sounds/vine-boom_1.mp3')).toBe('vine boom');
  });
});

describe('Myinstants : pertinence', () => {
  it('tolerates accents and small typos', () => {
    expect(relevance('Ça marche', 'ca marche')).toBeGreaterThan(4);
    expect(relevance('Kaamelott Perceval', 'kamelott')).toBeGreaterThan(1);
    expect(relevance('Vine boom', 'kaamelott')).toBe(0);
  });

  it('builds a few variants without duplicates', () => {
    expect(queryVariants('Éléphant qui barrit fort', ['elephant'])).toEqual(['Éléphant qui barrit fort', 'Elephant qui barrit fort', 'elephant', 'barrit']);
    expect(queryVariants('bruh', ['bruh', 'BRUH', 'vine boom', 'a', 'oof', 'boom', 'vine', 'bonk', 'meme'])).toEqual(['bruh', 'vine boom', 'oof', 'boom', 'vine', 'bonk']);
  });

  it('ranks the closest titles first and merges duplicates', () => {
    const a = { title: 'Je suis pas content', file: 'a', page: null, color: null };
    const b = { title: 'Content', file: 'b', page: null, color: null };
    const c = { title: 'Autre chose', file: 'c', page: null, color: null };
    expect(rankResults('pas content', [[c, b, a], [a]]).map((item) => item.file)).toEqual(['a', 'b', 'c']);
  });

  it('reads the AI answer safely', () => {
    expect(readAiQueries('Voilà : ["vine boom", "boom", 3, ""]')).toEqual(['vine boom', 'boom']);
    expect(readAiQueries('pas de json')).toEqual([]);
  });
});

describe('Myinstants : requêtes', () => {
  it('caches pages and survives a failing variant', async () => {
    const calls: string[] = [];
    const site = new MyInstants(async (url) => {
      calls.push(url);
      if (url.includes('fail')) return new Response('', { status: 500 });
      return new Response(button('/media/sounds/x.mp3', 'x-1', 'Gros boom'));
    });
    const first = await site.search('boom', ['fail']);
    expect(first.map((item) => item.title)).toEqual(['Gros boom']);
    await site.search('boom');
    expect(calls.filter((url) => url.endsWith('name=boom'))).toHaveLength(1);
    await expect(new MyInstants(async () => new Response('', { status: 500 })).search('x y')).rejects.toThrow('sound-web');
  });

  it('refuses tiny or foreign downloads', async () => {
    const site = new MyInstants(async () => new Response('x'));
    await expect(site.download('https://evil.com/media/sounds/x.mp3')).rejects.toThrow('sound-link');
    await expect(site.download('https://www.myinstants.com/media/sounds/x.mp3')).rejects.toThrow('sound-web');
  });
});
