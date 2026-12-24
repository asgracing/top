// Adds a style sheet and tells when it is ready; the returned function removes it.
export function useStyles(address) {
  const link=document.createElement('link');
  link.rel='stylesheet';link.href=address;
  let settle,finished=false;
  const ready=new Promise(resolve=>{settle=resolve;});
  const complete=value=>{if(finished)return;finished=true;clearTimeout(timer);link.removeEventListener('load',loaded);link.removeEventListener('error',failed);settle(value);};
  const loaded=()=>complete(true),failed=()=>complete(false);
  const timer=setTimeout(failed,8000);
  link.addEventListener('load',loaded);link.addEventListener('error',failed);
  document.head.append(link);
  const remove=()=>{complete(false);link.remove();};
  remove.ready=ready;
  return remove;
}
