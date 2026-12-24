import test from 'node:test';
import assert from 'node:assert/strict';
import {access,readFile} from 'node:fs/promises';

const root=new URL('../../',import.meta.url);

test('every track cover has the two smaller versions that the server cards ask for',async()=>{
  const source=await readFile(new URL('src/features/server-status/track-background.js',root),'utf8');
  const tracks=[...new Set([...source.matchAll(/"([\w]+)\.jpg"/g)].map(match=>match[1]))];
  assert.ok(tracks.length>15);
  for(const track of tracks)for(const width of [640,960])await access(new URL(`assets/v2-light/tracks/${track}-${width}.webp`,root));
});

test('news and community pictures are light WebP files that exist',async()=>{
  const {items}=JSON.parse(await readFile(new URL('news-content/news.json',root),'utf8'));
  const urls=items.flatMap(item=>[item.thumbnail_url,item.cover_image_url]).filter(Boolean);
  assert.ok(urls.length>5);
  for(const url of urls){assert.match(url,/-(640|1280)\.webp$/);await access(new URL('.'+url,root));}
  const posts=await readFile(new URL('community/posts.js',root),'utf8');
  for(const [,path]of posts.matchAll(/src: "([^"]+)"/g)){assert.doesNotMatch(path,/\.png$/);await access(new URL('community/'+path,root));}
});
