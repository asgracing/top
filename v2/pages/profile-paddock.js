import {createHttpClient} from '/src/shared/http-client.js';
import {APPEARANCE_URL,SAVED_EVENT,normalizeEffect} from './profile-effects.js?v=20261121studiopolish';
import {loadDriverSupportStyles,mountDriverSupport} from './driver-support.js?v=20261222mottos1';
import {passProfile} from './profile-racing-pass.js?v=20261121publicpaddock';

const client = createHttpClient({defaultTimeoutMs:8000});
const allowed = value => ['pro','admin'].includes(value?.tier);

export async function openPaddock({root,profile,language,text,signal,publicAppearance,auth,onSave}) {
  function message(value) {
    const notice=root.ownerDocument.createElement('p');
    notice.className='page-help';
    notice.setAttribute('role','status');
    notice.textContent=value;
    root.replaceChildren(notice);
  }

  message(text('Загружаем паддок…','Loading paddock…'));
  try {
    if(!profile)return;
    const headers={Accept:'application/json'};
    const request={credentials:'include',cache:'no-store',signal,headers};
    let current=auth?await client.requestJson(APPEARANCE_URL,request):publicAppearance;
    if(signal.aborted)return;
    if(!allowed(current)){
      message(text('Витрина гонок, личный прогресс и карточки доступны в PRO.','Race showcases, personal progress and cards are available with PRO.'));
      return;
    }
    if(current.paddock_version!==1){
      message(text('Паддок временно недоступен.','Paddock is temporarily unavailable.'));
      return;
    }
    const owner=Boolean(auth?.csrfToken && current.can_edit===true && Number.isInteger(current.revision));
    await loadDriverSupportStyles();
    if(signal.aborted)return;
    const controller=mountDriverSupport({root,profile:passProfile(profile,root.closest('#page-view')),language,owner,settings:current.effect,mottoReview:current.motto_review,advanced:current.pass_editor_version===2,
      loadRace:archive=>client.requestJson('/v3/api/race/'+archive,{signal,headers}),
      async onSave(changes){
        const write=()=>client.requestJson(APPEARANCE_URL,{
          ...request,method:'POST',headers:{...headers,'Content-Type':'application/json','X-CSRF-Token':auth.csrfToken},
          body:JSON.stringify({expected_revision:current.revision,effect:{...normalizeEffect(current.effect),...changes}}),
        });
        let result;
        try{result=await write();}
        catch(error){
          // The header and effect are saved by another panel of this page. Take its version
          // and send only our own fields again.
          if(error.status!==409)throw error;
          current=await client.requestJson(APPEARANCE_URL,request);
          result=await write();
        }
        if(!Number.isInteger(result.revision) || result.revision<=current.revision)throw new Error('appearance_revision');
        const base=current.revision;
        current={...current,revision:result.revision,effect:{...current.effect,...changes}};
        root.closest('#page-view')?.dispatchEvent(new CustomEvent(SAVED_EVENT,{detail:{base,revision:result.revision,changes}}));
        onSave?.();
        return result.motto_review;
      },
    });
    signal.addEventListener('abort',()=>controller?.destroy(),{once:true});
  } catch {
    if(!signal.aborted)message(text('Паддок временно недоступен.','Paddock is temporarily unavailable.'));
  }
}
