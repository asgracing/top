import test from 'node:test';
import assert from 'node:assert/strict';
import {COMMUNITY_SECTIONS,RACING_SECTIONS,PENALTY_SECTIONS,PENALTY_NOTES,RULE_LINKS,COPYRIGHT} from '../../src/features/rules/rules-content.js';
import {renderRules,rulesTarget} from '../../src/features/rules/rules-view.js';

test('rules links have five tabs and six stable replay numbers on each of the two straights', () => {
  assert.equal(rulesTarget('#rules').tab, 'racing');
  for (const tab of ['racing','penalties','community','reports','examples']) {
    assert.equal(rulesTarget('#rules-' + tab).tab, tab);
  }
  for (const [suffix, turn] of [['',0], ['/lesmo',1]]) {
    for (let n = 1; n <= 6; n++) {
      assert.deepEqual(rulesTarget('#rules-examples/' + n + suffix), {tab:'examples', mode:n-1, turn});
    }
  }
  for (const hash of ['#rules-other','#rules-racing/2','#rules-examples/0','#rules-examples/7',
    '#rules-examples/3/extra','#rules-examples/1/lesmo/2','#tour-rules','#rules-%']) {
    assert.equal(rulesTarget(hash), null, hash);
  }
});

test('rulebook preserves every supplied community provision and penalty row in RU/EN',()=>{
  assert.deepEqual(COMMUNITY_SECTIONS.map(s=>s.items.length),[7,6,10]);
  assert.deepEqual(PENALTY_SECTIONS.map(s=>s.items.length),[13,8,6]);
  assert.equal(RACING_SECTIONS.find(s=>s.id==='track-main').items.length,16);
  assert.equal(RACING_SECTIONS.find(s=>s.id==='track-overtake').items.length,7);
  for(const section of [...COMMUNITY_SECTIONS,...RACING_SECTIONS,...PENALTY_SECTIONS]){
    for(const lang of ['ru','en']){
      assert.ok(section.title[lang]);
      for(const row of section.items){assert.ok(row.text[lang]);if(row.penalty)assert.ok(row.penalty[lang]);}
    }
  }
  assert.match(COMMUNITY_SECTIONS[1].items.at(-1).text.ru,/независимо от того/);
  assert.match(COMMUNITY_SECTIONS[2].items.at(-1).text.ru,/«Этого не было в правилах»/);
});
test('confirmed return deadline, track limits and October sanctions supersede August text',()=>{
  const main=RACING_SECTIONS[0].items;
  assert.match(main.find(r=>r.code==='1.11').text.ru,/в течение одного круга/);
  assert.match(main.find(r=>r.code==='1.11').text.ru,/5 секунд/);
  assert.match(main.find(r=>r.code==='1.12').text.ru,/менее двух колёс/);
  assert.equal(PENALTY_SECTIONS[0].items.find(r=>r.code==='2.8').penalty.ru,'10 секунд');
  assert.equal(PENALTY_SECTIONS[0].items.find(r=>r.code==='2.3').penalty.ru,'5 секунд');
  const notes=PENALTY_NOTES.map(note=>note.ru).join('\n');
  assert.match(notes,/одного круга/);
  assert.match(notes,/±20%/);
});
test('published penalty notes explain the strike expiry rule in both languages',()=>{
  assert.match(renderRules('ru'),/один страйк за 60 дней.*от предыдущего сгорания/);
  assert.match(renderRules('en'),/One strike expires every 60 days.*from the last expiry/);
});
test('rendered reader has accessible tabs, hidden panels, three tables and safe links',()=>{
  for(const lang of ['ru','en']){
    const html=renderRules(lang);
    assert.equal((html.match(/role="tab"/g)||[]).length,5);
    assert.equal((html.match(/role="tabpanel"/g)||[]).length,5);
    assert.equal((html.match(/tabindex="0" hidden/g)||[]).length,4);
    assert.equal((html.match(/<table>/g)||[]).length,3);
    const report=html.split('id="asg-rules-panel-reports"')[1].split('id="asg-rules-panel-examples"')[0];
    assert.doesNotMatch(report,/Discord|textarea/i);
    assert.match(report,/История гонок|Race history/);
    assert.match(report,/\/races\//);
    assert.match(report,/\/reports\//);
    assert.match(html,/Передний бампер|Front bumper/);
    assert.match(html,/data-examples/);
    assert.ok(html.includes(COPYRIGHT[lang]));
    assert.equal(new Set([...html.matchAll(/\bid="([^"]+)"/g)].map(m=>m[1])).size,[...html.matchAll(/\bid="([^"]+)"/g)].length);
    for(const link of Object.values(RULE_LINKS)){assert.equal(new URL(link).protocol,'https:');assert.equal(new URL(link).hostname,'discord.com');}
    assert.doesNotMatch(html,/<script|onerror=|javascript:/i);
  }
});

import {episode,road} from '../../src/features/rules/episodes.js';
test('Monza lanes preserve the two exits, space on return and both double moves',()=>{
  for (const turn of [0,1]) {
    const side=turn?-1:1;
    for(let mode=0;mode<6;mode++){
      const {lane,tracks}=episode(turn,mode);
      assert.equal(lane(.165,1),side*.37);
      for(const track of tracks){
        assert.equal(track.length,151);
        assert.ok(track.every(row=>Object.values(row).every(Number.isFinite)));
      }
    }
    const room=mode=>(.5+episode(turn,mode).lane(.82,1))*road-1;
    assert.ok(room(1)>=2);
    assert.ok(room(4)<2);
    const two=episode(turn,2).lane;
    assert.ok(two(.52,1)*side<0&&two(.8,1)*side>0);
    const right=episode(turn,5).lane;
    assert.ok(right(.49,1)>right(.36,1));
    assert.equal(right(.5,1),right(.68,1));
    assert.ok(right(.80,1)>right(.68,1));
  }
});
