import {trackScenes} from '../../src/shared/track-scenes.js';
import {selectRandomTrackBackgroundFile} from '../../src/features/server-status/track-background.js';

const layouts = new WeakMap();
const headerTracks = new WeakMap();
const trackKey = 'asgProfileHeaderTrack';

function headerTrack(document) {
  if(headerTracks.has(document))return headerTracks.get(document);
  let previous;
  try{previous=document.defaultView.sessionStorage.getItem(trackKey);}catch{}
  const track=selectRandomTrackBackgroundFile(Math.random,previous).replace(/\.jpg$/,'.webp');
  try{document.defaultView.sessionStorage.setItem(trackKey,track.replace(/\.webp$/,'.jpg'));}catch{}
  headerTracks.set(document,track);
  return track;
}

export function profileHeaderImage(document) {
  return `url("${trackScenes.header(headerTrack(document))}")`;
}

export function setProfileLayout(root, hero, modern, text) {
  const refreshed=on=>root.ownerDocument.body.classList.toggle('studio-refreshed',on);
  const previous=layouts.get(hero);
  // The modern layout moves the discipline block out of the header, so the way back
  // relies on the saved places and never on searching the header again.
  if(!modern){
    refreshed(false);
    if(!previous)return;
    for(const [marker,node] of previous.origins)marker.replaceWith(node);
    previous.summary.remove();
    previous.photo.remove();
    layouts.delete(hero);
    return;
  }
  if(previous){
    refreshed(true);
    return;
  }

  const workspace=root.querySelector('.profile-workspace');
  const main=workspace?.querySelector('.profile-main');
  const analysis=main?.querySelector('.profile-analysis');
  const discipline=hero.querySelector('.profile-discipline');
  const shelf=hero.querySelector('.cup-shelf');
  const stats=main?.querySelector('.profile-stat-grid');
  if(!workspace || !main || !analysis || !stats || !discipline)return;
  refreshed(true);

  const doc=root.ownerDocument;
  const summary=doc.createElement('section');
  summary.className='studio-key-metrics';
  summary.setAttribute('aria-label',text('Ключевые показатели пилота','Driver highlights'));
  const highlights=[...stats.querySelectorAll('[data-profile-key-metric]')];
  const origins=[hero,analysis,discipline,...highlights,...shelf?[shelf]:[]].map(node=>{
    const marker=doc.createComment('Classic profile layout');
    node.before(marker);
    return [marker,node];
  });
  const photo=doc.createElement('div');
  photo.className='studio-hero-photo';
  photo.setAttribute('aria-hidden','true');
  photo.style.setProperty('--studio-hero-image',profileHeaderImage(doc));
  hero.prepend(photo);
  // The cups are a column of their own between the name and the ratings.
  if(shelf)hero.append(shelf);
  workspace.before(hero,summary);
  summary.append(...highlights);
  main.prepend(analysis);
  stats.after(discipline);
  layouts.set(hero,{origins,summary,photo});
}
