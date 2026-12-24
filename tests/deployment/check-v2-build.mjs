import {taskScratchPath,assertArchiveScratchPath} from '../../scripts/workspace-scratch.mjs';
// Prove a source-only build works even when the public HTML is absent/overwritten.
import assert from 'node:assert/strict';
import {cp,mkdir,mkdtemp,readFile,readdir,realpath,rm,symlink,writeFile} from 'node:fs/promises';
import {resolve,dirname,join,sep} from 'node:path';
import {execFile} from 'node:child_process';
import {promisify} from 'node:util';
import {createHash} from 'node:crypto';
import {pageRegistry} from '../../v2/page-registry.js';
import {migratedPaths} from '../../v2/routes.js';
import {pageHasSidebarWidgets} from '../../v2/page-layout.js';
import {nodes} from '../../scripts/seo/html-source.mjs';
const exec=promisify(execFile),root=resolve(import.meta.dirname,'../..');
assert.equal(pageRegistry.length,migratedPaths.size,'No duplicated routes');
assert.deepEqual([...migratedPaths],[...pageRegistry.map(page=>page.route)]);
assert.ok(!migratedPaths.has('asg-lab/')&&!migratedPaths.has('hourly/team/'),'Excluded flows are not migrated');
for(const page of pageRegistry){
  assert.equal(page.target.ru,'/'+page.route);
  assert.equal(page.target.en,'/en/'+page.route);
  for(const language of ['ru','en'])if(page.route){assert.ok(page.title[language]);assert.ok(page.description[language]);}
}
const parent=assertArchiveScratchPath(process.env.ASG_V2_BUILD_CHECK_DIR||taskScratchPath('v2-source-build-check'));await mkdir(parent,{recursive:true});
const work=await mkdtemp(join(parent,'candidate-'));
assert.ok(work.startsWith(parent+sep),'Cleanup stays within the test directory');
async function tree(directory,prefix=''){
  const files=[];
  for(const entry of await readdir(directory,{withFileTypes:true})){
    const path=prefix+entry.name;
    if(entry.isDirectory()) files.push(...await tree(join(directory,entry.name),path+'/'));
    else files.push([path,createHash('sha256').update(await readFile(join(directory,entry.name))).digest('hex')]);
  }
  return files.sort(([a],[b])=>a.localeCompare(b));
}
try{
  const workspace=join(work,'source'),first=join(work,'first'),second=join(work,'second');
  await mkdir(workspace,{recursive:true});
  // Copy maintained inputs only. No public index/ru/legal/controller HTML.
  for(const path of ['package.json','package-lock.json','scripts','v1-source','v2-source','styles','styles.css','legal.css','app.js','news-read-state.js','legal.js','community/posts.js','account/driver-overlay.js','overlay/driver','hourly/app.js','hourly/championship/app.js','hourly/championship/history/app.js','src','assets/track-maps','assets/content/safety-rating-v3.json','v2']){
    const destination=join(workspace,path);await mkdir(dirname(destination),{recursive:true});await cp(join(root,path),destination,{recursive:true,filter:source=>path!=='v2'||!/[\\/]v2[\\/](?:ru|en|runtime|boot|assets|styles|pages[\\/]views)(?:[\\/]|$)/.test(source)});
  }
  // A junction needs no administrator rights on Windows; elsewhere it is an ordinary link.
  await symlink(await realpath(join(root,'node_modules')),join(workspace,'node_modules'),'junction');
  const run=out=>exec(process.execPath,['scripts/build-v2.mjs'],{cwd:workspace,env:{...process.env,ASG_V2_OUTPUT_DIR:out,ASG_V2_PRESENTATION_ONLY:'0'},maxBuffer:1024*1024});
  await run(first);
  const manifest=JSON.parse(await readFile(join(workspace,'v1-source/manifest.json'),'utf8'));
  for(const path of manifest.templates){await mkdir(dirname(join(workspace,path)),{recursive:true});await writeFile(join(workspace,path),'<html>POISONED_PUBLIC_OUTPUT</html>');}
  await run(second);
  assert.deepEqual(await tree(first),await tree(second),'Public HTML cannot change the generated site');
  for(const language of ['ru','en'])for(const page of pageRegistry){
    const html=await readFile(join(second,`v2/${language}/${page.route}index.html`),'utf8');
    assert.ok(html.includes(`lang="${language}"`));assert.ok(!html.includes('POISONED_PUBLIC_OUTPUT'));
    const elements=nodes(html),hasClass=(node,name)=>(node.attrs.class||'').split(/\s+/).includes(name);
    assert.equal(elements.filter(node=>node.name==='script'&&node.attrs.src?.startsWith('/static/site-appearance-')).length,1,'Shared seasonal loader for '+page.route);
    const dashboard=elements.find(node=>hasClass(node,'dashboard'));
    const sidebars=elements.filter(node=>node.name==='aside'&&(hasClass(node,'left-column')||hasClass(node,'right-column')));
    assert.equal(sidebars.length,2,'Keep controller nodes for '+page.route);
    const visible=pageHasSidebarWidgets(page.screen);
    assert.equal(hasClass(dashboard,'page-wide'),!visible,'Initial width for '+page.route);
    for(const sidebar of sidebars){
      assert.equal(sidebar.attrs.hidden==='hidden',!visible,'Initial sidebar visibility for '+page.route);
      if(!visible)for(const image of elements.filter(node=>node.name==='img'&&node.start>sidebar.start&&node.end<sidebar.end)){
        assert.ok(!image.attrs.src&&!image.attrs.srcset,'Hidden sidebars cannot download images for '+page.route);
      }
    }
  }
  const generation=await exec(process.execPath,['scripts/generate-localized-pages.mjs','--output-dir',join(work,'localized')],{cwd:workspace,maxBuffer:1024*1024});
  assert.match(generation.stdout,/Localized HTML generated/);
  await assert.rejects(exec(process.execPath,['scripts/build-v2.mjs'],{cwd:workspace,env:{...process.env,ASG_V2_PRESENTATION_ONLY:'1'},maxBuffer:1024*1024}),/Presentation-only builds are retired/);
  console.log(`V2 build regression passed: source-only build, ${pageRegistry.length*2} RU/EN pages, poisoned public HTML, deterministic output, full runtime required.`);
}finally{await rm(work,{recursive:true,force:true});}
