import {taskScratchPath} from '../../scripts/workspace-scratch.mjs';
// Real account controllers; all identities and private responses are fixtures.
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import path from 'node:path';
import {browser,base,fixture,root,signedDriver,site} from './v2-browser-fixtures.mjs';

// CLUB-12: the club/team section — leader panel, member leave, join from the catalog link.
const out=taskScratchPath('v2-account-clubs-check');await fs.mkdir(out,{recursive:true});
const club=site.entity_details['clubs/asg-racing'];
const applicant=club.roster.find(member=>member.role==='member');
function payload(mode='owner'){
 const now=Date.now(),iso=offset=>new Date(now+offset).toISOString();
 const entity={id:'fixture-internal-club',public_id:club.public_id,slug:club.slug,display_name:club.display_name,status:'approved',role:mode==='member'?'member':'head',row_version:1,pending_revision:false};
 const request={id:'fixture-action-1',action_type:'request',target_type:'club',target_public_id:club.public_id,target_slug:club.slug,target_display_name:club.display_name,subject_public_id:'drv_fixture_applicant',initiated_by_public_id:'drv_fixture_applicant',created_at:iso(-3600000),expires_at:iso(6*86400000),resolution_role:'manager',subject_display_name:'Fixture Applicant'};
 const mine={...request,id:'fixture-action-2',subject_public_id:signedDriver,initiated_by_public_id:signedDriver,resolution_role:'observer',subject_display_name:'Fixture Pilot [ASG]'};
 if(mode==='draft')Object.assign(entity,{status:'rejected',editable_fields:{display_name:club.display_name,short_name:null,description_ru:null,description_en:null,website_url:null},revision_rejection_reason:'Уточните название'});
 if(mode==='suspended')Object.assign(entity,{status:'suspended',role:'member'});
 const state={public_id:signedDriver,club:mode==='pilot'?null:entity,team:null,membership_actions:mode==='owner'?[request]:mode==='pilot'?[mine]:[]};
 return {authenticated:true,linked:true,driver:{public_id:signedDriver,display_name:'Fixture Pilot [ASG]',profile_url:'/driver/?id='+signedDriver,rank:3,elo:1445,sr:9.99},steam:{persona_name:'Fixture Steam'},discord:{linked:true,sync_status:'synced'},csrf_token:'fixture-csrf',preferences:{race_number:765,can_change:true},titles:{enabled:true,definitions_version:6,active:null,available:[],selected_achievement_id:null},permissions:{moderation_issue:false,portal_manage:false},clubs_teams:{enabled:true,pending_commands:0,pending_assets:0,applied_state:state,notifications:[],asset_notifications:[],snapshot:{available:true,stale:false,revision:1}}};
}
async function create(language='ru',width=1920,mode='owner',query=''){
 const page=await browser.newPage({viewport:{width,height:936},reducedMotion:'reduce'}),errors=[],writes=[];let auth=payload(mode),failWrite=false,polls=0,refusal=null;
 if(mode==='unlinked')auth={...auth,driver:null,linked:false};
 if(mode==='guest')auth={authenticated:false};
 if(mode==='disabled')auth.clubs_teams.enabled=false;
 page.on('pageerror',e=>errors.push(e.message));
 // Every Auth request below is fulfilled by this route, so the preview's read-only guard can be lifted for write scenarios.
 await page.addInitScript(()=>Object.defineProperty(window,'ASG_LOCAL_READ_ONLY_TRANSPORT',{value:false,writable:false}));
 await page.route('**/*',async r=>{
  const req=r.request(),u=new URL(req.url());
  if(u.hostname==='auth.asgracing.ru'&&u.pathname==='/v1/me')return r.fulfill({status:mode==='error'?503:200,contentType:'application/json',body:JSON.stringify(auth)});
  if(u.hostname==='auth.asgracing.ru'&&u.pathname.startsWith('/v1/me/driver-overlay'))return r.fulfill({contentType:'application/json',body:JSON.stringify({enabled:false,settings:{show_avatar:true,show_race_number:true}})});
  if((u.hostname==='data.asgracing.ru'||u.pathname.startsWith('/__asg_public__/'))&&req.resourceType()==='image')return r.fulfill({contentType:'image/png',body:await fs.readFile(path.join(root,'social/asg.png'))});
  if(req.method()!=='GET'){
   if(u.hostname!=='auth.asgracing.ru')return fixture(r,[],{signed:true});
   writes.push({url:u.href,method:req.method(),headers:req.headers(),body:req.postDataJSON()});
   return r.fulfill({status:failWrite?403:200,contentType:'application/json',body:JSON.stringify(failWrite?{detail:'recent_auth_required'}:{command:{command_id:'fixture-command',status:'pending'}})});
  }
  if(u.hostname==='auth.asgracing.ru'&&u.pathname.includes('/v1/clubs-teams/commands/')){polls+=1;if(refusal)return r.fulfill({contentType:'application/json',body:JSON.stringify({command:{command_id:'fixture-command',status:'rejected',receipt:{error:{code:refusal}}}})});return r.fulfill({contentType:'application/json',body:JSON.stringify({command:{command_id:'fixture-command',status:polls%3===1?'leased':'applied'}})});}
  return fixture(r,[],{signed:mode!=='guest',admin:mode==='admin'});
 });
 await page.goto(base+`/v2/${language}/account/`+query,{waitUntil:'networkidle'});
 await page.locator('#account-content').waitFor();await page.waitForTimeout(250);
 const consent=page.locator('.asg-legal-banner-btn-secondary');if(await consent.isVisible())await consent.click();
 // Confirm dialogs are answered by the scenario.
 return {page,errors,writes,setFail:()=>failWrite=true,refuse:code=>{refusal=code;}};
}

const confirm=async page=>{await page.locator('[data-account-confirm]').click();};
try{
 for(const width of [1440,390]){
  // Leader: request counter on the card, panel tabs, accept, roster removal, invite search.
  const c=await create('ru',width,'owner'),{page}=c;
  const card=page.locator('[data-ct-card="club"]');
  assert.match(await card.textContent(),/Новых заявок: 1/);
  await page.screenshot({path:out+`/${width}-01-cards.png`});
  await card.locator('[data-ct-manage="club"]').click();
  await page.locator('#ct-manage').waitFor();
  assert.equal(await page.locator('[data-ct-tab="requests"][aria-selected="true"]').count(),1);
  assert.match(await page.locator('[data-ct-manage-body]').textContent(),/Fixture Applicant/);
  await page.locator('#ct-manage').scrollIntoViewIfNeeded();
  await page.screenshot({path:out+`/${width}-02-requests.png`});
  await page.locator('[data-ct-manage-body] [data-ct-resolve="accepted"]').click();
  await confirm(page);
  await page.locator('.ct-sync').waitFor();
  await page.waitForTimeout(900);
  await page.screenshot({path:out+`/${width}-03-accepted.png`});
  assert.equal(c.writes.at(-1).body.command_type,'membership.resolve');
  assert.deepEqual(c.writes.at(-1).body.payload,{action_id:'fixture-action-1',decision:'accepted'});
  await page.locator('[data-ct-tab="roster"]').click();
  await page.locator('[data-ct-manage-body] .ct-table').waitFor();
  assert.equal(await page.locator('[data-ct-manage-body] [data-ct-remove-member]').count(),club.roster.filter(m=>m.role==='member').length);
  await page.locator('#ct-manage').scrollIntoViewIfNeeded();
  await page.screenshot({path:out+`/${width}-04-roster.png`});
  await page.locator(`[data-ct-remove-member="${applicant.public_id}"]`).click();
  await confirm(page);
  await page.waitForTimeout(300);
  assert.equal(c.writes.at(-1).body.command_type,'membership.remove');
  assert.equal(c.writes.at(-1).body.payload.subject_public_id,applicant.public_id);
  await page.locator('[data-ct-tab="invite"]').click();
  await page.locator('[data-ct-pilot-search]').waitFor();
  await page.locator('[data-ct-tab="affiliation"]').click();
  await page.locator('[data-ct-detach-team]').first().waitFor();
  await page.screenshot({path:out+`/${width}-05-teams.png`});
  // Detach: the confirmation says what happens, and a refusal is explained in words.
  c.refuse('leadership_transfer_required');
  await page.locator('[data-ct-detach-team]').first().click();
  assert.match(await page.locator('body').textContent(),/Она станет независимой, её пилоты выйдут из клуба вместе с ней/);
  await confirm(page);
  await page.locator('.ct-sync[data-kind="error"]').waitFor();
  assert.match(await page.locator('.ct-sync').textContent(),/В этой команде состоит руководитель клуба/);
  assert.equal(c.writes.at(-1).body.command_type,'team_club.detach');
  await page.waitForTimeout(300);
  await page.locator('[data-ct-tab="profile"]').click();
  assert.equal(await page.locator('[data-ct-manage-body] [data-ct-mode="revise"]').count(),1);
  assert.ok(await page.locator('#account-content').evaluate(e=>e.scrollWidth<=e.clientWidth+1));
  assert.deepEqual(c.errors,[]);await page.close();

  // Member: leave with an explanatory confirmation.
  const m=await create('ru',width,'member');
  assert.equal(await m.page.locator('[data-ct-manage]').count(),0);
  await m.page.locator('[data-ct-leave="club"]').click();
  assert.match(await m.page.locator('[data-account-confirm]').locator('xpath=ancestor::*[self::dialog or contains(@class,"account")][1]').textContent(),/Уже набранные очки остаются/);
  await confirm(m.page);await m.page.waitForTimeout(300);
  assert.equal(m.writes.at(-1).body.command_type,'membership.leave');
  assert.deepEqual(m.errors,[]);await m.page.close();

  // The author of a rejected record may fix or withdraw it; a member may leave a suspended club.
  for(const [mode,text] of [['draft',/название освободится/],['suspended',/Уже набранные очки остаются/]]){
   const d=await create('ru',width,mode);
   if(mode==='draft')assert.equal(await d.page.locator('[data-ct-card="club"] [data-ct-mode="revise"]:enabled').count(),1);
   await d.page.locator('[data-ct-card="club"]').scrollIntoViewIfNeeded();
   await d.page.screenshot({path:out+`/${width}-07-${mode}.png`});
   await d.page.locator('[data-ct-leave="club"]').click();
   assert.match(await d.page.locator('body').textContent(),text);
   await confirm(d.page);await d.page.waitForTimeout(300);
   assert.deepEqual(d.writes.at(-1).body,{command_type:'membership.leave',payload:{entity_type:'club',entity_id:'fixture-internal-club',reason:'leave'}});
   assert.deepEqual(d.errors,[]);await d.page.close();
  }

  // Pilot: the catalog "Join" link opens the request with rules; own pending request is listed.
  const query='?'+new URLSearchParams({membership_type:'club',membership_target:club.public_id,membership_name:club.display_name});
  const p=await create('ru',width,'pilot',query);
  await p.page.locator('.account-join-request').waitFor();
  assert.match(await p.page.locator('.account-join-request').textContent(),/со следующей гонки/);
  assert.match(await p.page.locator('.account-my-actions').textContent(),/Ждёт решения руководителя/);
  await p.page.locator('.account-join-request').scrollIntoViewIfNeeded();
  await p.page.screenshot({path:out+`/${width}-06-join.png`});
  await p.page.locator('[data-ct-request-membership]').click();await p.page.waitForTimeout(300);
  assert.equal(p.writes.at(-1).body.command_type,'membership.request');
  assert.deepEqual(p.errors,[]);await p.page.close();
 }
 console.log('Club section checks passed: leader panel (accept, roster removal, invite, teams, profile), member leave, pilot join on desktop and mobile. Screenshots: '+out);
}finally{await browser.close()}
