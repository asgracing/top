(()=>{"use strict";const P={32:"Ferrari 296 GT3",35:"McLaren 720S GT3 Evo",30:"BMW M4 GT3",15:"Lexus RC F GT3",36:"Ford Mustang GT3",34:"Porsche 992 GT3 R",20:"AMR V8 Vantage",25:"Mercedes-AMG GT3",6:"Nissan GT-R Nismo GT3",31:"Audi R8 LMS GT3 evo II",33:"Lamborghini Huracan Evo2",8:"Bentley Continental GT3",23:"Porsche 911II GT3 R",22:"McLaren 720S GT3",1:"Mercedes-AMG GT3",12:"Aston Martin V12 Vantage GT3",16:"Lamborghini Huracan Evo",2:"Ferrari 488 GT3",21:"Honda NSX Evo",24:"Ferrari 488 GT3 Evo",19:"Audi R8 LMS Evo",3:"Audi R8 LMS",0:"Porsche 991 GT3 R",7:"BMW M6 GT3",14:"Jaguar G3",10:"Nissan GT-R Nismo GT3",11:"Bentley Continental GT3",13:"Lamborghini Gallardo R-EX",5:"McLaren 650S GT3",4:"Lamborghini Huracan GT3",17:"Honda NSX GT3",80:"Car model 80"},V=location.pathname.startsWith("/en/"),o=(e,t)=>V?t:e,w=e=>String(e??"").replaceAll("&","&amp;").replaceAll("<","&lt;").replaceAll(">","&gt;").replaceAll('"',"&quot;"),R=e=>e>0?Math.floor(e/6e4)+":"+String(Math.floor(e/1e3)%60).padStart(2,"0")+"."+String(e%1e3).padStart(3,"0"):"—",G=e=>e==null?"—":Number(e).toFixed(2),k=async e=>{const t=await fetch("/v3/api/"+e,{cache:e==="revision"?"no-store":"no-cache"});if(!t.ok)throw Error("Stand unavailable");return t.json()},A=window.fetch.bind(window);window.fetch=async function(e,t){const a=await A(e,t);if(!a.ok||new URL(e.url||e,location.href).href!=="https://auth.asgracing.ru/v1/me")return a;try{const n=await a.clone().json();if(!n.linked||!/^drv_[a-f0-9]{12}$/.test(n.driver?.public_id))return a;const r=await A("/v3/api/profile/"+n.driver.public_id+"/summary",{credentials:"omit",signal:AbortSignal.timeout(3500)}).then(s=>s.ok?s.json():null);return!r||r.public_id!==n.driver.public_id?a:(Object.assign(n.driver,{rank:r.rank,elo:r.elo,sr:r.sr,sr_category:null}),Response.json(n,{headers:{"Cache-Control":"no-store"}}))}catch{return a}};
// Only the public safety board is included. Missing or expired data is unknown.
let webStrikeRead, webStrikeEnd=0;
async function webStrikes(){
  if(!webStrikeRead || performance.now()>=webStrikeEnd){
    webStrikeEnd=Infinity;
    const started=performance.now();
    webStrikeRead=A("https://auth.asgracing.ru/v1/drivers/safety/strike-counts",{
      credentials:"omit",cache:"no-store",signal:AbortSignal.timeout(6500)
    }).then(async response=>{
      if(!response.ok)throw Error("Safety counts unavailable");
      const data=await response.json();
      if(!data.counts || !(data.valid_ms>0))throw Error("No safety snapshot");
      webStrikeEnd=started+Math.min(data.valid_ms,30000);
      return data.counts;
    }).catch(()=>{webStrikeEnd=performance.now()+3000;return null});
  }
  const counts=await webStrikeRead;
  return performance.now()<webStrikeEnd?counts:null;
}
function webStatus(n){
  return Number.isInteger(n)&&n>=0 ? {active_strikes:n,strikes:{active:n}} : {};
}
async function webPilot(id){
  const counts=await webStrikes();
  if(counts && Object.hasOwn(counts,id))return webStatus(counts[id]);
  if(!/^drv_[a-f0-9]{12}$/.test(id))return {};
  try{
    const response=await A("https://auth.asgracing.ru/v1/drivers/"+id+"/strike-status",{
      cache:"no-store",credentials:"omit",signal:AbortSignal.timeout(3500)
    });
    const item=response.ok?await response.json():null;
    return item?.public_id===id ? webStatus(item.active_strikes):{};
  }catch{return {}}
}
async function webSort(rows,key,direction){
  let value=row=>row[key];
  if(key==="club"||key==="team"){
    const bridge=await import("/v2/bridge.js?v=20261006v2k");
    const runtime=bridge.getRuntime();
    await runtime.prepareAffiliations();
    const names=new Map();
    const template=document.createElement("template");
    for(const row of rows){
      const label=runtime.affiliation(row,key);
      if(!label||label==="—")continue;
      template.innerHTML=label;
      const name=template.content.textContent.trim();
      if(name && name!=="—")names.set(row.public_id,name);
    }
    value=row=>names.get(row.public_id);
  }
  const compare=new Intl.Collator(document.documentElement.lang||"ru",{numeric:true,sensitivity:"base"}).compare;
  rows.sort((a,b)=>{
    const x=value(a),y=value(b);
    if(x==null||y==null)return Number(x==null)-Number(y==null);
    const result=typeof x==="number"&&typeof y==="number"?x-y:compare(x,y);
    return (direction||1)*result;
  });
}
// Historical event overrides are tied to the actual finish and track.
const webFormatBySha=new Map([["00bbdb3f4a7cda28dfd9b7d7458edb5de7a9771b573a4fac9c8cdccb6631c944","hourly"],["01abe0bec371b7d627b3d813cc718be1c6b0790965ab99c30e5278893aa54e56","hourly"],["028749a2a1b34e1fdd4d0b43fdaf3fcdfc73202854f22d6f3a5388000b7400d7","hourly"],["04cd7095aec91867c3a9b4eb4a0cec4d8daefc55233d75ad494a985ae9683b06","hourly"],["071a115167c99cb88f45d9a36451e2afbd2f2ada5ce9e48034710d51921670b4","endurance"],["076a6b263ab0dba74ab2439575951922021a4ee1d80c5b0e1bd86fa85ef61c86","hourly"],["0891f532bd2a6036ce83156af56156154a1917b63273634ef5c6dc81abf6eb89","hourly"],["0acb3901879672ac37cf5445ce866e86679cf7a055d5e8669b7a460d23ee8dbd","hourly"],["0b51ba4ee862cf74c14142820a6116a32aad00df5a3fbe01af7f85d463e41d0e","hourly"],["0cd51efc33357f6ed2103919783bcdbeb1fe7df6df084f99fe4c2845bbeaed23","endurance"],["0d31ee4128f09d2d6d9abbf0720a436fbfbbc7cbdd62e20b1bbccbbede3079eb","hourly"],["0e1b12b79e96a3ca11db137dcc17852431c467e038f8123d2ff9a99e2c3f3d04","hourly"],["0eb8b163738f3021672bea1f822e60d8082cb053f48e7529f8253e5d3ab27c0c","hourly"],["0eeab83a2765d2ce8d37715f5c5c7c0346923e16d78482caa01c0226b4772554","hourly"],["0f1aa231b70887956bb181d15251f9b8fa9478700402865292bc0d3331260fbe","championship"],["101cad7ae0d1b7c811c16ada811ce86abcb0563e7cf18137de019b872aeae9fd","hourly"],["112683af1fde2c4cb301f45d9e0008f4a0421630631bd64debbed75c3b97d3f7","hourly"],["114e31d0daa28d4c2baa93d1785471be65bd2e978c1c628c4464f58a87b3ae99","championship"],["120c8d0e1e398d96a2f9c76f78c0538c0b4329f4d9c441c6ae2342cb48332071","hourly"],["12d69a9bd4ea18200238926cd2b7e84c4f51469d8188d7779f7c0d6df806d35f","hourly"],["164e608077347441e4c2bcbee2998787829dbf04c871d8f2826153516e636811","hourly"],["19ca1d8712313619f0b3c27dba264b3805b440ac7e9d07efde88a470955be941","hourly"],["1aa64dc249978f126b5e99a269a27d9d2a33c0c257250d4b4be80889ce326d6a","hourly"],["1b59f520f8410dbb7752ef0fb09e82bca90deada7b91e92b6cc17c8282714811","endurance"],["1ba3625f178922127484896618ddd67b57109e076c75c6afd1b4ed59c8cf237e","hourly"],["1cf9c7ac756827f74f4b232c96dd50e6fbc01090ba73a0c00a6754377e49757a","hourly"],["1cfe29165bb3d872ddd30165fc06741525c71b897f75b0753d0c1ab2c0aa9f64","hourly"],["1ed18dc740225d7d88f4efdbdf9c4ca5cdc77e01d1175bca56e384f799046a1e","hourly"],["1f37c891403f85b4b89692c275bc728511bd9250ee388016992c2219d68ae914","hourly"],["202d274b095c846a46d089237eedbe3bf81c22cef4dad05aa49bdaf4390f6797","hourly"],["220b3e31c35f0f67786bb072790101a517ee2b3f56d9ba33fd1dd3db502dd7d5","endurance"],["2222ea45502d894fa7979f623b98ef19338dff4244e32327c5ff6cee6df9fdfd","hourly"],["223a377fe4e60b8140e7c9242be75e31af755f2b76383bdd709ca7bb88a0e64f","hourly"],["2250d5a3e7333946d11f148f9d6f6e81200574b153ef45e1f80210f61e4ed254","hourly"],["22e51f06591e9b0313cb845d3e683ec3c27bd67e822940534a1e42e8061af562","endurance"],["2425270bd9045d47d9784533a24809bd4c71b0c833df960e612e731b6c179ea9","hourly"],["2582728899bf95993e52bb22cb1607e240c722cf21dc3f51f8de84dd60fb5c45","hourly"],["278e29051663ba75f43b18c7f15585fd686c555d61503a8d3f5d00566b9bb58c","hourly"],["27a45aecb16c9e91bf4a4ead2d7b8b96b77bcc45165a725a4c34c9f52e7c4ca4","hourly"],["2a40520e35f2227fdee7d665a5ff47d1cef0fb95b24f2ab127f040ce9d060bf7","hourly"],["2a4ddd1c352a8bfaf9afa897fb13ab8eea0c09d17bfd330bd5d486d4697614e4","hourly"],["2b0a2d06f1b9fd9cca490f23da259a459a382d8b8f8394127127f159ad786561","championship"],["2ceb39de49998ec6d104aea7e016ec999990ccece450f07540b6339b6d97a53b","hourly"],["2dbf8db416ae3e1024b89b2a1bcc149c9c3224cdff8c17fe6260cc60ad22bbd1","hourly"],["2f9d034e472770128389ef1dc4c93f6469b76fbcaaf5ac4e05b3d9c6801b736d","hourly"],["3004ecc81f057e5e7ad1cc25142756e02062143b73e5145b84db360468dd87dc","hourly"],["31677e07c95117d1a77a8a3f07ceb363503d58f5153400f7587e95e69434100e","championship"],["319cf3dbbd5138f270013e223db12b0895863826dc67e4f5543d9bb46f9815e4","hourly"],["3251ede73fae065f9acbe2af58cc267cb3d185accb084eda3be555be1e4ae72c","hourly"],["33106238e287977bfacd25a0f0571ddcd49b6f0de9a856d88d54c757827e75a2","hourly"],["357b3894c2a420efaa5cd5daf88a0c64615ccb7845341655871ba2da036cb006","hourly"],["35f6bfd94c0d16f5b3075683883366ec492766cb398deb6c1c917fa120ddefe5","endurance"],["36f1b442a3f9df0c066abd67c72489c4c80bdf90e5837920d4779f1fb745fc55","hourly"],["392606cf19bbdcf2ff8eddc1ca8e1acd59493067377e3d69694384e0907d6ec6","hourly"],["3aa94cbd0247bf6635750168c14ca10be18a4d89a12813c3174e4fbe421cb4c8","hourly"],["3c232072f01298e45eea039ef44fe60d8501dfc81e7d3afbd4078bbee2a05454","hourly"],["3d098f415a2f01d64bdfd7a20899de75a0f1a45e739c14ef26673430c418f710","hourly"],["3dabf8350b3e1c8ab402caff6a46539b90101537ce912a45aa90bc44937559e9","hourly"],["3dd4e771e94a5a6f14f4275bc61caeaf2a6dc842c740432721bf45f01a852d60","hourly"],["3e1fe349fe30a115219978db86cc8192b47e40f75b8738ccd159ba04ad3281ad","hourly"],["3f8582c6ee8c23271f48d24c2eadeb8a4e4f4533f5077b0f3998e0908641b358","hourly"],["424621cc59285fe0a980757f9fd7e4a43ff27e6fda06197b2d632f9dbb9c13fa","hourly"],["42667a83efb215d3e0a9780050c7fc4871ac36c27621bbf659e0afd6aa9779ff","hourly"],["452af9c9d953dbf54500d6d5b1754b6765d546ef45a31d435543d0e3f43c2be1","hourly"],["452b42347f794f7038f9bb389ada40684af50b5e3f4ae2824d20754cb0e39c15","hourly"],["4654e73f0e629d23f8c796f31ae8fdc45e596a17c786b99c4865c48c46c12cb7","hourly"],["46a9f60028e1424f0ce984afe129385259d9a338158a5e6de1b7e3ba1be6c7aa","hourly"],["47cdeec02bc98a3073149d5b252835819499d8c3b865ce10b09af09c90906ff2","hourly"],["48969f752109397958befaa0021275775ac28e3f25bacb06ee104dbf3ff6a232","hourly"],["48bd23f5453f960b777fb057cefdc33ea9bf35d8315be07b0a812a2e9a735b18","hourly"],["48d35e6a471a37ded5a49cc2607f16e5317172cf5dbdf8c072d45a94a29e236b","hourly"],["48fc4c3ca62aa969651d458d5945c5f390dc620cd8f9266882c927d555158514","hourly"],["4c28b4ff4e06336b2f77e4c2952cf7d33ca35bb14b60cfd260e00cfd102f4416","hourly"],["4d1c3c62d0cf279746cef36859158f12cb0d71592a9c3756249ef8c9a3d06191","hourly"],["4d32a51b107113ff8a642e634709dfb3f589c33cbd7fbab38232c73f0b0e4028","hourly"],["4d918408f40a442616ed94bc17ebe345b1eeead3903a819da721e9a3963d85fe","endurance"],["4eb2b70a4162216b5c43d13fef1a12bbbad078565cf09f796cb4dbdab9f659dd","hourly"],["4efad3eb597e8914de1a2faa68d9150dd5350ed811d16f5d66fd88803122533b","hourly"],["4f256082f1e00871fa90ae0880778f3f050a5d5a6ec07e90dd256e86d6eab485","hourly"],["4f7992bde1297bf43dcbda85a485cf20d7374d28a30edc89de2a1f8e4b9835cf","hourly"],["4fffb08e62258127c1854b7c97e0e4537a4645e360926c96a0a6f57f21150ce1","hourly"],["50109510a477a5a003259d1b498e2fd05558044b4b73fe8c86c090dd2f4d68c2","hourly"],["521b301ec45af220f7cbdc05614ec3dfb3cdd6f76d71f057f6b40efcf11bbd69","championship"],["5283a068f1ac24c57ce4d4e817fcd05de335f4712eef8e718f5f5117fd8a1d0f","championship"],["539e2a68984524cd944181858801a65fea65ca545d75454e54c98eaa2945de29","hourly"],["54e225fc9ab72ba3bbae33a954e8198cce250495edac7295b064e908dc4b833e","hourly"],["56828b96f9b26455b40df4c3a2230a9ad8c43a60b4d2d293d5572aabaeac82b0","hourly"],["56ccbed6bc01f1f9cf32999acef6f99217e4a48b9e0cbcbde0413296179c6f83","hourly"],["5744b6211d3f67fdcf043341ca390d38b0663f789b8f7606206e90b447a9a7cb","hourly"],["597daeeceb47c71ab5a99ef075c2670723728419791576c1c933f004d56886dd","endurance"],["5b49e317e3d975b4ee82d357a77e6e13388058e05e385a773b377be7bb75c77d","hourly"],["5f65f88d20d70be84eb1911ad2d435acd4d13c2cf2acde3147e5bbc78aa999c6","hourly"],["5ffd35f50373105986fd88262edb7f2911d3db14d4c9996daab0bae26a73778e","hourly"],["615c2d937e979252164a77eb52162009e216fdbf60fe3914ee4c57a7c0a57694","hourly"],["61c93501fbb42817c55b9f9996cd7c15df428c7493880bf1e9d2a019329f01e3","hourly"],["6227a95edb176a93311b0093a5e6c6ea4a71f8986ed7681149a2255aa9f45a29","hourly"],["62cdb4404384d600a71a457d2f29d5f49364e716f025ba9b555ea2e7b1a7a6d8","hourly"],["62eeb383243421336eae1b6de8df0d55221b937382620efb6cf238adcb91f393","hourly"],["63fe97445d7c0e8993ce180c6e262797d5feb00ac982561882842fe9d56265d8","hourly"],["6420d49501a680c400c7654ab79078c9a8fbf3c2e6ac79a9d27814fb60b2dd43","hourly"],["6799e2c8089d38d5887294422c3b00732d31f5a86299f8c9c8ae54c2f402383d","hourly"],["685c2af517941dc972ec373c0fbba9abbe027918099327872cbbf53431aac83b","championship"],["6861b70693ae8330509d91cbffe553b56ae89b872ec91cb932a72442730b201f","hourly"],["68f1431536f4bf75d635d33a72c674e7394d2cbeb5ed60f188af5e82856b3739","endurance"],["699c0746f503f9ecefc0f0d6ce6f65e659a4b5a2d2212f91d4da93d7f4ab27f5","hourly"],["6aaf32db3502a1c22c4a5a8279dd0a3d7286d1659a20055bd1b65c684166a345","hourly"],["6cc3fb0636f118c319db46a4b1b66e583190ec3bdb80ac96dadea05aa46e0ac4","hourly"],["6e2f7a673afb24aecdafd85c133c37af7c1d4528dd4523b16ee17f569ddee612","hourly"],["6e5a1a5f00cda2399bdc714c9a83b87355a6a2cddfdedbb1b6706bbb737f2f4d","hourly"],["6ef292f90f2fd9adc7a50289f4816b5e40d30f41d9c4bc0f4d8e3aae399398e7","hourly"],["6fce6981459190ec3c7bc944820e5bdbb5e3d5071e1d21c1a7dea96256197f0c","hourly"],["713c369dec6416def9ceeeeb1c30640d39c882806e6b585677351354ab4ca4a8","hourly"],["7164839840546ee5925501fe0fa1d68152198d5373e8ad46dacd25b392f136ba","hourly"],["72977341f7598b4f98d61b15cbcb0159007bae99b29b3948cfa459358083eff6","hourly"],["740cae7172b256f71a13c7bc88431ded9b4906eb32cfd94b6080e8533e92461b","hourly"],["74f38a423261891351cea42bd354a016658aa330b19f12fbba9270b240995e92","hourly"],["75ef9d1d91a22eb43202c1ba390dbd8c844f12e73e8e5d2f04309e7650f766cd","hourly"],["76bee7b942cc0d865aa7ee06ff7bc788802f139fbc5ac1c8ad63c39cbc5bda97","hourly"],["79b720cdf3c0b58b7e731d27accb958f1141f46a1474e9aac37ec9e436663cae","hourly"],["7a8190705126bd0ff217189b506d7dedf5750ab5ea6b9d14f58f9f894f42dabb","hourly"],["7ab26774f11932db7a7d89ec27e98760ada0ce59965dc8fcdcbbe86baf8f14ec","hourly"],["7f4c797904e4390812cc9a520db53a686c377406156220d7d96cfe44a5d4451f","hourly"],["7f8cd38057d76c411dd0a4917f7c6dbeac64026e40697abe5f82e82d690ca5f3","endurance"],["80c6efa8e4e40480ebfdbaefac9c8e21c820645ca78ef5dc8c90dfcbc7a55c72","hourly"],["80fb15e85b0c539e8dc947ddb454d2181535798ee3b5fde0ad310f42fe3f990f","hourly"],["813a771561dbd4d8337e17432eaf26319611d1f4597187a44eea0d771148aef1","hourly"],["81fc70f4ce76742021ae73899c24ab429b0fb2da7714ad78716d60564b398bd0","hourly"],["826d5ce5ab96d69a57d72b44ec64730ecb64baa861013b26f08647ad183db513","hourly"],["83274d7686d5364691f8d89a87727a6c3850a593a640f8111af0bd0225625de5","hourly"],["83b05520b09fdcd9f303a8fa88b61af421cb7df580bbe967381e02c676f612fe","hourly"],["8480522e9720d56d920d626f9fceebfa71acca4ef617a6f0cac7ecc1102764c9","hourly"],["85d7ee3cb0f96f4d16947d6f48a0c400b682d2cebaba0948bd93d031d4e9adae","hourly"],["8a3588cf0f4cd69f0ba450f09a9c1b1c6f8e09226992ff5cf8c83cca7779bd01","hourly"],["8b8a867b6553ff0f7909bf8056342b81250b4dcdaadf95a03e775c363df4c154","hourly"],["8c3ab5e9398cabdf8997330bc450dfc7bb4e4bc439995c52c940d286ba015d75","endurance"],["8d77be3a88bf9cefb1f49241c30731a3b3d5698dbc09ccdbfcc4ff7b80f3ed6d","hourly"],["8eb8147154b2f51eebbe8785ad5b99093354153c4a660dafd6d8a1e93f2c4afa","hourly"],["90345443ed34a2689dd041371531a0ebd838e0e89ae9e7e1920f8ed2f37db5dd","hourly"],["926daf3d87eb649a67018462d423763d17ecd9b918db348e6f71eef93119ae2f","hourly"],["9406c3c32afa0ad30686608ce4987ca9068f8bf65086030499169de21781211a","hourly"],["9461aded5e6b359a97fe24e724a67eb26d88facf02f6fb1c1958248b0da2ab1d","hourly"],["949fe1bdb128a6950d86f88704b5f22b1f55a2d915820b8c282af70e6f1deca7","endurance"],["94d0e7bb9603f15ea41c64bca2fb4200f1a17e6950032f0760b43896d8533cd2","championship"],["954260a81e671b6536d74bf9f406596479a06de74c0df993fc2b108dc0369ba0","hourly"],["9612b51e60f2ebb112df7b89b0faf6864d122bd5ef232922ab30d16ad580351a","hourly"],["9714a54c50491d63008e6fd416f845c6f5f66af86f029045ee0589bae4ed30b5","hourly"],["9835ba9c70920cbe8bc57fb7156407007809d2a08aae77d2d8a46c1995f25ba8","hourly"],["9ac64171d6a10674666b7d0077aa066a48fd586dddeb2877cb2df2b6ac8db5d9","hourly"],["a1756fec998abdcc355f5e1a0c6518312abec671aeb7cd6c5e9df61d83d02809","hourly"],["a22532549857db1ea54c2843311ed7c2f89c1e9b9df9dc9af96f031c50adf88f","hourly"],["a5eb62d1ac5365d412f294d297a88861fe287be15277740ebaa9cb07b86f9d39","hourly"],["a621af9d26fa69a0db67ea357e63ef0b016859e8fd5d665644d2aa39c7659a57","hourly"],["a76423ee42c113afda6e58d00495d04f91f45693f1d90cd06a5782bf94092838","hourly"],["a7c1739e1ee8ff4d086b4c8832cf038ef389881f1398678c4f8ab8eed284ace2","hourly"],["a88e9c6a6e917174124ffb440cfdb74379a75d50148b16f1825800fb862dacc4","hourly"],["ab5438a622833d6a635bac80046e78cf97a9aeba83a7e80457997ffe1574e549","hourly"],["ab588bdfe68a47a80c01632a10b3809f41e071b4e97b71c618cc2b42ec46e061","endurance"],["ae0e52507249e574c3701b21b0b26149cd02773384c2345ecbf7993d0638043c","hourly"],["b20bdaef3038c1d696b9e48406b37f70a0a619ba7b9f37c695639316f2b615a2","hourly"],["b2e5057ac48e48a8c2b351bd06c741d6b5e670051a47445121b57911bb3f7fde","hourly"],["b4890a7b0fb085769d989f16e91e3f7475c0855274e1cdb221de0e54d83d83a5","hourly"],["b77aafe1e09b5f00f24bbca37874e2cee0c9a4c09241d10d73b184014e9d70bb","hourly"],["b79586fb335222afc7c85087f6ecb585e65c181eba93203fc9ce00969b23cdc6","hourly"],["b88b1f9cd9d0ae93586e7ea9636a79a358486d2c80bea5155850dc69eca9b275","championship"],["b972304a39a251f5376a06be1a31e4ba855d0f2e2998e01dce5526e6b9f320dd","hourly"],["b9ef9ce640aa0657f3ba9f9685c843af6af0025700bd4553bb41e955a789785e","hourly"],["bb9e83d3f7738430c4e43630a7e9a789c864077395b3ad9b43b9ddb11292eeee","hourly"],["bc619432fe04ad8b482bf15ee623f37980de71e52f0a8f82c06183ea5eb9bb3b","hourly"],["bcba93132d58b757cd39fe69f048ba631ae1a2fd55b6150d545510574614031d","hourly"],["bd47add019eb17aee657423e2ed7c49d0840ced94c9b401907bb992e5a6b5b7c","hourly"],["bd74af774b922bb016f2c89c7d01ce29d71f8ecf05b4e3e7fec6b00f5b750141","hourly"],["bd94db0f3ad2f9fd0ae9a7e21da78eb17dad0fd45234401874b15b961a5443fc","hourly"],["bfd314cd63b763407acc10e8e897999eb8ee73ee9a9b85d0515534a96258ff23","endurance"],["bfdc8497b6f98ddb53b06de2c7bef75d6dc279f989acdecd9469111bac6f5411","championship"],["c05452088ca8311dd4b1ff7d70b9b719c9d0d01db9f6cfbe03d83ca5679bb9c6","hourly"],["c18216fc88e370b5f25c560fee9f6b828bf02637bda2f1a508ad918378f3aaa6","hourly"],["c21d29176d5a0b2045c53045d312876f6134bb68a06ee677c4801b9cff7c883a","hourly"],["c2461f39b863973409df71bcfb059bb1ac37cea22afb929764cc309a4117fc1c","hourly"],["c2f725a64ecba9c2bc965c472dfc3f40e8c3643e3ed3ad69220f0a0bd75b501c","hourly"],["c4734ba336a0dbbff28127f63d454c5d35a58499336c9ad6fedba80625461c37","hourly"],["c4bff01e5808f8b48cbf78ea2db1f86c17e65d1384fffcca8c128d2aceb1f303","hourly"],["c56e4a27a629c4d96e903f91e75efae5bf52c7e48c3476784b451ffda598243d","hourly"],["c7af3dd88e6d0efa35019c88eab8974502b1230d431e07f56e5c5996963e7a10","hourly"],["c7c0cf0f60419fe2f169edcae3fb661cdacab651d452d565735e285e723144e2","endurance"],["c7ddad972e2b0c795fe6ccc5fb27a065dc01b5d6301c046527eb0a93571b63de","hourly"],["c7ecc90378303839df9e3f2ab1219e9dd22f5c8b3e2d88333231b9de44ee3a95","hourly"],["c8e3be25d6087da3528ebb5f64e4305d896f3b3d87ece7c0ceb0f6b1a0f9071f","hourly"],["c9db12ce116238b534cf90071ea14015409c658b903a4aef0dbde2a195cc8e51","hourly"],["c9f7a30a275fc1d533fc68fd90a23908c4b8c6133e04d8a15c93e6717789ddd4","hourly"],["ca3b13d054028ed75c811e2ef2dd5bf491c654ef842b4bac3f161a0e91614ccb","hourly"],["cb5094e1aeec1021c4587c6ce5c180ae65b025680fd66dbcd5d892ecd8f3cedd","hourly"],["ce22b61ef61ecd1610e13912e2d002fce658a68cff8fc5653ab53dea4d07f570","hourly"],["ce5a3b8e6fa45eec9d3f15b5102a508eda504258b5f9ffe700c74ef5f398b676","hourly"],["ceb4fcf0bc6776e6a184349d952d00c3a5aaa35ab9f16693288a22553c77002a","hourly"],["cf13ce5cffe5a8f546cdf9b7b21012490dbfb95ec1a2dd67902915c3685e01cf","hourly"],["d0d031c745e19fb084ccea82ee29b0f3e867ac88b7a8b426725b0912c6a9be0c","hourly"],["d23143e53751a5503b42280b4b877f15be23a6cf4225935f7a256a5985bac183","hourly"],["d2c2458933e37bf3eff87668599a7ce04ecf87290e556425a84573387b0be86c","hourly"],["d4aadd15ff95a8ebd09071809d0093be1e9f55b939ef098dd5ae6789bfe16f62","endurance"],["d4cace2b7d0b16c840b3764568ed012eab455e1d1b1146feb6a21c92b9723952","championship"],["d50aa07171d52a3bfe0546e76ea80d0d0f93470b7818c975843d42ac92e75026","hourly"],["d5ff29620be9f30e7483390072638fe0c5fe6a3af048b10c565087628c6a24bb","hourly"],["d718367bc4d20d0e73143c04cff0b9247ac96460548126ceb0b07d027c07cdeb","hourly"],["d7fb1e1dfe6ed35b174662902dd29039bb866d7c01bed7a160c4c5ca9a5370b0","hourly"],["d89f855489068adb5f641b505eaf7b81e3e17f90718a441d7e995f24a1cd3382","hourly"],["d92a1a9e4db96fd0eb1a94b4fe211e3aacb6dd215b72d6a760253cf603e5f217","championship"],["d97a1333f300fb813fd40074b66f4da667174c74b75edc8995dc79fde787b847","hourly"],["d98ca67dfcd1c42766a703f882780d49a11c154083c268474f2984b0a2a2f6c9","endurance"],["db8856e414218dac84f30fd848ac215645f25cbd1bddcf41e1a9c4de1deec5be","hourly"],["dde8eb8db3db1aad926c319b15f628dc6519a8c208ca1a3dfe3629aa234bf5dc","hourly"],["df0e3b472f4f452710d56b16a0f0434167b629b3609f4bf28f7f070fa100822c","hourly"],["e0a57d46584914a29e60dfefc73a79e00671b641397adff93ed9d87d9da5b385","hourly"],["e0d252addf25cb20c638ff3893215f056006a73f9969e864605c2d25120ef4b8","hourly"],["e22f3da1afb3b28aa941522a808dcc39f1361e83c3d566e2c170103aaae5a6b4","hourly"],["e44a9b92e56e7b594a93cd32370d0887f4d802abea306b0a34121f11c71f4dac","hourly"],["e48ff38e25fba99618022889cd155db9123607a26c19ad3dc72a37cefe18e6c6","hourly"],["e61c733bc5e35d1ffd06cc6273c342faf3b697906884c60656b459d38c8b1b8f","hourly"],["e733dd27a6073bde6c9239be6d07f8975d6351deb71ac996cd179a6be8bce47b","hourly"],["ec82aceff07f11077b94328c4d8a57365b0a49bac06733e251816103b7c81be0","hourly"],["ed44b658c5b0fb7a8c36a4ff994114ef1e858e907edf8e58f777cbcb840328a2","championship"],["ee64a1f8d5f704f62bc10c54733383fa004a2568e1410aa468f95b60cad470f5","hourly"],["ef8affc1b5ade856d716c076db962a43ce27776bb1a184d7b3fcc1bff6d7e3c2","hourly"],["f26432fb490a9c87e8f9e6f073967aa58180aac0fd866861bc548fff96a81cf6","hourly"],["f422fec0ed615c5d76c14d4decf42e1475ab0ca9525d92021d9bbb3838e5bac5","hourly"],["f42acf030d422c3b15226acfd2fd1a6c779b49424351cd4b8837289b7b4ff347","hourly"],["f4d3af881ba8e856fc8224b47d19950d708aed77efbd0a26b2cc8ed463b38760","championship"],["f4fb328041067866b369c1ab1696538cba6acd2689f8c8395ec5e9ae385c7e0c","championship"],["f504c4a359731344e00efef72d2830a69305e71c3a4c6e46a0825156a3e89ca4","hourly"],["f54fe91501580ef3007072dd0d0492923b06fa6d262d948393b290fcdbe258d6","hourly"],["f6777b2772a1ad7b5ed70c285ff54afe809083fe5076b7cda55583e867e1c257","hourly"],["f6a0e443bf50ba5f6bcb9d4b72edc4f7a548609c9d9784385fdc227ee3690a32","hourly"],["f7012ec42c29f20afcc1338f26a1a62add68addd61ebaa629301b670e2dce93f","hourly"],["f7278eae819c07dbba90c40f316ec2ddd9f50d3f980c4da64d49f96edac7572f","hourly"],["f80ebf5ea20794bd0dc5730980e69bad4da17d356bf4fa8b3df6c5ecdfd79708","hourly"],["f9831811f1a53edc06ed2cbf88bd10bba78b886cb92d0e99a74b789e657d79ed","endurance"],["f99167c0623b0253fd038d8ed5650b3d6cd2c82d4e45d3b2f340d546c377ebb3","hourly"],["fadfcd6386f6c10186f4da348fc8121345a5dff61e853d1373eee1d8fee82bce","endurance"],["fb1f3312f2e56d2fd2dab81efd4d16d59cd05f957013d3325f004122886a7d87","hourly"],["fe2131d5f4dda02c8c7cfdf5742124f17b632f7776a29494ce755df289a8de28","hourly"],["fe8e585428a8f589d56d10df260f71886d8fd1794b72ca6e3c89c0a7c283e542","hourly"]]);
let webPlan,webPlanEnd=0;
async function webCalendar(){
  if(!webPlan||Date.now()>webPlanEnd){
    webPlanEnd=Date.now()+300000;
    webPlan=A("https://data.asgracing.ru/hourly-data/schedule.json",{credentials:"omit",signal:AbortSignal.timeout(3500)})
      .then(r=>r.json()).then(data=>{
        const slots=new Map();
        for(const item of data.items){
          const key=item.date+"/"+item.track_code;
          slots.set(key,slots.has(key)?null:item.event_type);
        }
        return slots;
      }).catch(()=>{webPlanEnd=Date.now()+30000;return new Map()});
  }
  webSlots=await webPlan;
}
let webSlots=new Map();
function webKind(row){
  const kind=_e(row.kind);
  const frozen=webFormatBySha.get(row.sha);
  if(frozen)return frozen;
  if(kind!=="public"||row.instance!=="hourly")return kind;
  if(row.stamp>"261215_235959" && row.track){
    const planned=webSlots.get(N(row.stamp).slice(0,10)+"/"+row.track);
    if(["endurance","championship","monoclass"].includes(planned))return planned;
  }
  return "hourly";
}


function U(e,t){const a=Math.ceil(e.length/10)||1;return t=Math.min(a,Math.max(1,Number(t)||1)),{items:e.slice(t*10-10,t*10),page:t,total_pages:a,total_items:e.length}}const O=!0,Q=!0;let v,M;const E=e=>v[e]?.driver||"—";function W(){const e=new URLSearchParams(location.search).get("id"),t=document.querySelector(".profile-heading .eyebrow");t&&v?.[e]&&!t.dataset.identity&&(t.dataset.identity=e,t.style.textTransform="none",t.textContent=["ASG RACING",v[e].code,e].filter(Boolean).join(" / "))}document.documentElement.dataset.v2Page==="driver"&&new MutationObserver(W).observe(document.documentElement,{childList:!0,subtree:!0});const ge=new Map,Ee=o("Итоги V1","V1 results"),Te=o("Архив ACC","ACC archive"),N=e=>"20"+e.slice(0,2)+"-"+e.slice(2,4)+"-"+e.slice(4,6)+"T"+e.slice(7,9)+":"+e.slice(9,11)+":"+e.slice(11,13)+"+03:00",_e=e=>({Hourly:"hourly",Championship:"championship",Endurance:"endurance",Monoclass:"monoclass"})[e]||"public",z=e=>({race_id:"hist_"+e.sha,finished_at:N(e.stamp),track:e.track,track_code:e.track,game_time:e.game_time,wet:e.wet,average_elo:e.average_elo,server_name:O?ct(e):[e.host,e.instance,e.official||e.counted!=null?Ee:Te].filter(Boolean).join(" · "),source:"open",event_type:webKind(e),kind:webKind(e),competition_mode:webKind(e)}),$=e=>({...v[e.pilot],public_id:e.pilot,driver:E(e.pilot),elo:e.elo,elo_internal_rating:e.elo,sr:e.sr,safety_rating:e.sr}),Pe=(e,t)=>e==null||t==null?null:t-e;function J(e){const t=Array.isArray(e.laps)?e.laps:[],a=t.filter(n=>n[7]&&n[3]>0&&n[3]<2147483647).sort((n,r)=>n[3]-r[3])[0];return{...z(e),...$({...e,elo:e.elo_after,sr:e.sr_after}),position:e.pos??e.raw_pos,start_position:e.grid,points:e.points,counted_for_stats:e.career_counted==null?e.counted===1:!!e.career_counted,positions_delta:e.grid?e.grid-(e.pos??e.raw_pos):null,penalties:e.penalties||[],split:e.split,split_position:e.split_rank,gap:e.gap_laps>0?"+"+e.gap_laps+o(" кр."," laps"):e.gap_ms>0?"+"+R(e.gap_ms):null,elo_rating_after:e.elo_after,elo_rating_before:e.elo_before,elo_rating_delta:Pe(e.elo_before,e.elo_after),safety_rating_after:e.sr_after,safety_rating_before:e.sr_before,safety_delta:e.sr_before==null||e.sr_after==null?null:Math.round((e.sr_after-e.sr_before)*100)/100,race_number:e.number,car_model_id:e.model,car:e.car,slot:e.slot,car_name:e.model==null?null:P[e.model]||"ACC #"+e.model,best_lap_ms:a?.[3],best_lap:R(a?.[3]),session_type:e.session||"R",updated_at:N(e.stamp),laps:t,best:a}}let te,ae;async function Ge(e){return e}const ee=()=>te??=M.then(()=>k("races")).then(Ge).then(e=>e.map(t=>({...z(t),participants_count:t.cars,winner_car_model_id:t.winner_model,winner_car_name:t.winner_model==null?null:P[t.winner_model]||"ACC #"+t.winner_model,winner_public_id:t.winner,best_lap_public_id:t.fastest,best_lap_driver:t.fastest?E(t.fastest):null,winner:t.winner?E(t.winner):"—",best_lap:R(t.best<2147483647?t.best:null)}))),ne=()=>ae??=M.then(()=>k("board")).then(e=>e.map(t=>({...t,...$(t),championship_rank:t.rank,average_points_per_race:t.races?t.points/t.races:null,win_rate:t.races?100*t.wins/t.races:null,podium_rate:t.races?100*t.podiums/t.races:null}))),Ie=async()=>[...new Set((await ee()).map(e=>e.track))].sort().map(e=>({track:e,track_code:e}));// One state for paged rankings, search and sort. A track change resets the existing pager.
let lapScope="";
function scopedTrack(track) {
  return encodeURIComponent(track+(lapScope?"--"+lapScope:""));
}
function setupSessions(){
  const track=document.getElementById("v2-ranking-track");
  if(!track||document.getElementById("asg-lap-session"))return;
  const parent=track.closest("label");
  if(!parent)return;
  const label=document.createElement("label");
  const english=document.documentElement.lang.startsWith("en");
  label.append(english?"Session ":"Сессия ");
  label.id="asg-session-label";
  const select=document.createElement("select");
  select.id="asg-lap-session";
  select.setAttribute("aria-label",english?"Lap session":"Сессия лучшего круга");
  for(const [key,ru,en] of [
    ["","Все","All"],["FP","FP · Практика","FP · Practice"],
    ["Q","Q · Квалификация","Q · Qualifying"],["R","R · Гонка","R · Race"]
  ])select.add(new Option(english?en:ru,key));
  select.value=lapScope;
  label.append(select);
  parent.after(label);
  const sync=()=>{ label.hidden=parent.hidden; };
  sync();
  new MutationObserver(sync).observe(parent,{attributes:true,attributeFilter:["hidden"]});
  select.addEventListener("change",()=>{
    lapScope=select.value;
    track.dispatchEvent(new Event("change",{bubbles:true}));
  });
  const style=document.createElement("style");
  style.textContent="#v2-ranking-filters{flex-wrap:wrap;gap:6px}#asg-session-label[hidden]{display:none!important}#asg-lap-session{max-width:165px}#asg-session-label{min-width:0}@media(max-width:600px){#asg-lap-session{max-width:128px}#v2-ranking-filters{max-width:100%}}";
  document.head.append(style);
}
if(document.readyState==="loading")document.addEventListener("DOMContentLoaded",setupSessions);
else setupSessions();

let se,X;function be(e){return(scopedTrack(e)!==se||!X)&&(se=scopedTrack(e),X=Promise.all([k("best?track="+scopedTrack(e)),ee()]).then(([t,a])=>{const n=new Map(a.map(r=>[r.race_id,r]));return t.map((r,s)=>({...J({...r,laps:[[r.car,r.slot,r.n??"—",r.ms,r.s1,r.s2,r.s3,1]]}),...$(r),rank:s+1,server_name:n.get("hist_"+r.sha)?.server_name}))})),X}const ye=e=>e.filter(t=>t.sr!=null).sort((t,a)=>a.sr-t.sr).map((t,a)=>({...t,rank:a+1}));async function je(e){return{details:e,profile:await k("profile/"+e.winner_public_id+"/summary")}}let re,oe=0;const asgFrontOpen=e=>{
  const c=e.safety,keys=Object.keys(c).filter(x=>!/^(person_|known$|now$)/.test(x)),people={...e.people},now={...e.now};
  const safety=(c.pilot||[]).map((pilot,i)=>{
    if(c.known[i])people[pilot]={pilot,driver:c.person_driver[i],code:c.person_code[i],race_number:c.person_race_number[i]};
    if(c.now[i]!=null)now[pilot]=c.now[i];
    const row={};
    for(const key of keys)row[key]=c[key][i];
    return row;
  });
  return{...e,safety,people,now};
},asgFront=()=>k("front/compact").then(asgFrontOpen,()=>k("front"));const q=()=>((!re||Date.now()>oe)&&(oe=Date.now()+12e3,re=Promise.all([asgFront(),webCalendar()]).then(([front])=>front).then(e=>(F!==e.version&&(F=null,ae=te=le=X=void 0,v={...e.people},M=Promise.resolve(v),D={now:e.now,then:{}}),de(),e)).catch(e=>{throw oe=0,e})),re),H=e=>({...e,...$(e),championship_rank:e.rank}),Y=e=>({...z(e),date:N(e.stamp).slice(0,10),participants_count:e.cars,winner_public_id:e.winner,winner:e.winner_name,winner_car_model_id:e.winner_model,winner_car_name:P[e.winner_model],best_lap_public_id:e.fastest,best_lap_driver:e.fastest_name,best_lap:R(e.best<2147483647?e.best:null),_data_namespace:"top"});async function Ne(){const e=await q(),t=e.day,a=e.hourly[0],n=a&&e.winner?J(e.winner):null,r=t?{...H(t),best_lap:R(t.best_lap_ms),best_lap_car_name:P[t.best_lap_car_model_id],best_lap_updated_at:t.beststamp?N(t.beststamp):null,updated_at:N(t.updated),best_lap_session_type:"R"}:null;return{leaderboard:e.board.map(H),safety:e.safety.slice(0,10).map(H),bestlaps:[],bestlapTracks:e.tracks.map(s=>({track:s,track_code:s})),globalStats:{drivers_total:e.drivers,races_total:e.races},tables:{leaderboard:{total_items:e.drivers}},racesSummary:{total_items:e.races},driverOfDay:r,online:e.online,latestHourlyRace:a?{...Y(a),results:n?[n]:[]}:null,serverStatus:null}}async function qe(e,t,a,n={}){const r=await q();if(e==="leaderboard"&&Number(t||1)===1&&!n.query&&!n.sort)return{items:r.board.map(H),page:1,total_items:r.drivers,total_pages:Math.ceil(r.drivers/10)};if(e==="safety"){const snapshot=await webStrikes();const s=String(n.query||"").trim().toLowerCase(),l=r.safety.map((i,c)=>({...H(i),...webStatus(snapshot?.[i.pilot]),rank:c+1})).filter(i=>i.public_id!==excludedPilot).filter(i=>[i.driver,i.code,i.public_id,"#"+i.race_number].join(" ").toLowerCase().includes(s));return n.sort&&await webSort(l,n.sort,n.direction),U(l,t)}if(!n.query&&!n.sort&&["leaderboard","bestlaps"].includes(e)){const s=e==="bestlaps",l=await k("page/"+(s?"best/"+scopedTrack(a||"nurburgring"):"board/all")+"/"+(Number(t)||1));for(const i of l.items)v[i.pilot]={pilot:i.pilot,driver:i.driver,code:i.code,race_number:i.race_number};return l.items=l.items.map((i,c)=>s?{...J({...i,laps:[[i.car,i.slot,i.n??"—",i.ms,i.s1,i.s2,i.s3,1]]}),...$(i),rank:(l.page-1)*10+c+1}:H(i)),l}return ue(Be)(e,t,a,n)}function Oe(e,t){const a=new Map;for(const n of e){const r=Number.isInteger(n.split)&&n.split>0?n.split:0;a.has(r)||a.set(r,[]),a.get(r).push(n)}return a.size<2?e.map(t).join(""):[...a.keys()].sort((n,r)=>(n||1/0)-(r||1/0)).map(n=>{const r=a.get(n).sort((l,i)=>(l.split_position??1/0)-(i.split_position??1/0));return'<tr class="split-heading"><th colspan="12" style="padding:14px 10px;background:#21364a;color:white;text-align:left">'+(n?o("Сплит ","Split ")+n:o("Без сплита","Unassigned"))+" · "+r.length+"</th></tr>"+r.map(l=>t({...l,overall:l.position,position:l.split_position??l.position})).join("")}).join("</tbody><tbody>")}async function ie(e){const t=await q(),a=asgSeasonText(await e);for(const n of a.races)if(!n.protocol){const r=t.hourly.find(s=>De(s)===n.finished_at?.slice(0,10)&&s.track===n.track_code);r&&(n.protocol="hist_"+r.sha,n.wet=r.wet??n.wet)}return a}const De=e=>N(e.stamp).slice(0,10),asgSeasonText=e=>e.description_i18n?{...e,description:o(e.description_i18n.ru,e.description_i18n.en)}:e,ve=async()=>{const e=await fetch("https://data.asgracing.ru/hourly-data/events/december-2026/index.json",{cache:"no-store",signal:AbortSignal.timeout(2e4)});if(!e.ok)throw Error("HTTP "+e.status);return e.json()};async function Fe(e){return{...e,items:e.items.map(asgSeasonText)}}async function He(){if(O)return Ne();const[e,t,a,n]=await Promise.all([ne(),ee(),be("nurburgring"),k("count")]);return{leaderboard:e,bestlaps:a,safety:ye(e),bestlapTracks:await Ie(),globalStats:{drivers_total:n[0].pilots,races_total:t.length},tables:{leaderboard:{total_items:e.length}},racesSummary:{total_items:t.length},online:[],latestHourlyRace:null,serverStatus:null}}async function Be(e,t,a,{query:n="",sort:r,direction:s}={}){const l=e==="bestlaps"?await be(a||"nurburgring"):e==="safety"?ye(await ne()):await ne(),i=n.trim().toLowerCase(),c=u=>/^#\d+$/.test(i)?u.race_number===Number(i.slice(1)):[u.driver,u.code,u.public_id,u.race_number?"#"+u.race_number:""].join(" ").toLowerCase().includes(i),_=l.filter(c);if(i&&e==="leaderboard"){const u=new Set(l.map(d=>d.public_id));for(const[d,p]of Object.entries(v))d!==excludedPilot&&!u.has(d)&&c({...p,public_id:d})&&_.push({...p,public_id:d})}if(r){const u=r==="best_lap"?"best_lap_ms":r;await webSort(_,u,s)}return U(_,t)}async function Ue(e){const t=await ee(),a=t.filter(n=>(!e.track||n.track===e.track)&&(!e.kind||n.kind===e.kind||e.kind==="open"&&n.kind==="public")&&[n.track,n.server_name,n.winner].join(" ").toLowerCase().includes((e.query||"").trim().toLowerCase()));return e.order==="asc"&&a.reverse(),{...U(a,e.page),archive_total:t.length,generated_at:t[0]?.finished_at}}async function we(e){if(!/^hist_[a-f0-9]{64}$/.test(e))throw Error("Invalid race");await M;const t=await k("race/"+e.slice(5));if(!t.length)throw Error("Unknown race");for(const s of t)v[s.pilot]={pilot:s.pilot,driver:s.driver,code:s.code,race_number:s.race_number};const a=t.map(s=>{const row=J(s);if(s.coverage==="complete"&&Object.hasOwn(s,"counted"))row.counted_for_stats=s.counted===1;return row});let n;if(O){const s=await A("/v3/live/qualifying/"+e.slice(5)).then(l=>l.ok?l.json():[]);if(s.length){s.filter(c=>c.public_id&&!v[c.public_id]).length&&Object.assign(v,await k("people"));const i=s[0].best_lap_ms;n={status:"available",results:s.map(c=>({...c,driver:c.public_id?E(c.public_id):"—",car_name:P[c.car_model_id],best_lap:R(c.best_lap_ms),gap_ms:i&&c.best_lap_ms?c.best_lap_ms-i:null}))}}}const r=a.filter(s=>s.best).sort((s,l)=>s.best_lap_ms-l.best_lap_ms)[0];return{qualifying:n,race_conditions:t[0].conditions,wet:t[0].wet,...z({...t[0],official:t.some(s=>s.counted!=null)}),results:a,winner:a.find(s=>s.position===1)?.driver,participants_count:new Set(a.map(s=>s.car)).size,best_lap:r?.best_lap,best_lap_public_id:r?.public_id,best_lap_driver:r?.driver}}let le;async function asgPilots(ids){ids=[...new Set(ids)].filter(id=>/^drv_[a-f0-9]{12}$/.test(id)).sort();if(!ids.length)return;const x=ids.length>200?null:await k("pilots/"+ids.join(",")).catch(()=>null);if(!x)return st((await k("revision")).version);v=Object.assign(v||{},x.people);D={now:{...D?.now,...x.now},then:D?.then||{}}}function ke(e,t){const{members:a,recent:n,slug:r,...s}=t||{position:null,total_points:0,race_count:0,average_elo:null,average_sr:null};return{...e,...s,total_points:Math.round((s.total_points||0)*100)/100}}async function Ve(e,t){const a=await k("standings"),n=r=>t[r].map(s=>ke(s,a[e+"/"+r]?.[s.public_id])).sort((s,l)=>(s.position??1/0)-(l.position??1/0)||s.slug.localeCompare(l.slug));return{...t,clubs:n("clubs"),teams:n("teams")}}async function We(e,t){const a=t.detail,n=e.endsWith("s")?e:e+"s",r=(await k("standings"))["general/"+n]?.[a.public_id];await M;await asgPilots([...a.roster.map(c=>c.public_id),...Object.keys(r?.members||{})]);const s=(/^club-[0-9]+-[0-9a-f]{16}$/.test(t.pointer?.snapshot_id)?a.roster.map(c=>{const l=c.public_id,i=r?.members?.[l];return{...c,display_name:v[l]?E(l):c.display_name,race_number:v[l]?.race_number,elo:i?.elo??null,safety_rating:i?.safety_rating??null,elo_category_id:null,safety_category:null,elo_rating_after:i?.elo??null,safety_rating_after:i?.safety_rating??null}}):Object.entries(r?.members||{}).map(([l,i])=>({...a.roster.find(c=>c.public_id===l),public_id:l,display_name:E(l),...i,race_number:v[l]?.race_number,elo_category_id:null,safety_category:null,elo_rating_after:i.elo,safety_rating_after:i.safety_rating})));return{...t,detail:{...a,roster:s,rating:ke(a.rating,r),recent_races:r?.recent||[]}}}function $e(e,t){const a=p=>{const g=[...p].sort((m,b)=>m-b),f=g.length>>1;return g.length%2?g[f]:(g[f-1]+g[f])/2},n=new Map;for(const p of e){if(p.track!==t||!p.career_counted)continue;const g=p.sha;n.has(g)||n.set(g,{stamp:p.stamp,wet:p.wet,ms:[]});for(const f of p.laps||[])f[7]&&f[2]>1&&Number.isInteger(f[3])&&f[3]>0&&f[3]<2147483647&&n.get(g).ms.push(f[3])}const r=[[],[],[]];for(const p of[...n.values()].sort((g,f)=>f.stamp.localeCompare(g.stamp))){if(p.ms.length<3)continue;const g=a(p.ms),f=a(p.ms.map(b=>Math.abs(b-g))),m=p.ms.filter(b=>Math.abs(b-g)<=Math.max(g*.02,4*f));m.length>=3&&r[p.wet==null?2:p.wet?1:0].push({ms:a(m),n:m.length})}const s=o("Медиана темпа последних 10 зачётных гонок в одинаковых условиях. В каждой — медиана минимум трёх валидных кругов без первого и выбросов.","Median of up to 10 recent counted race medians in the same conditions. At least three valid laps per race, excluding lap one and outliers."),l=r.map(p=>p.slice(0,10)),i=[o("Сухо","Dry"),o("Мокро","Wet"),o("Условия неизвестны","Unknown conditions")],c=l.map((p,g)=>p.length?i[g]+" · "+o("гонок ","races ")+p.length+" · "+o("кругов ","laps ")+p.reduce((f,m)=>f+m.n,0)+(p.length<3?o(" · предварительно"," · preliminary"):""):null),_=p=>R(Math.round(a(p.map(g=>g.ms)))),u=l.findIndex(p=>p.length);if(u<0)return{track:t,average_pace:null,caption:o("Недостаточно кругов","Not enough laps"),note:s};const d=l.map((p,g)=>p.length&&g!==u?c[g]+" · "+_(p):"").filter(Boolean);return{track:t,average_pace:_(l[u]),caption:c[u],note:[s,...d].join(" ")}}
// Read the same signed public snapshot as the ban list, independently of the sports revision.
const excludedPilot="drv_0b8968fdfcff";
let banRead,banUntil=0,rankBans,rankTable;
const badgeObserver=new MutationObserver(paintCompactBans);
function paintCompactBans(){
  if(!rankTable||!rankBans)return;
  for(const a of rankTable.querySelectorAll('tbody td a[href*="/driver/?id="]')){
    const cell=a.closest('td'),tr=cell.closest('tr');
    const id=new URL(a.href).searchParams.get('id');
    const own=cell.querySelector('[data-rank-ban]');
    const show=rankBans.has(id)&&!tr.querySelector('.car-cell,.banned-badge:not([data-rank-ban])');
    if(!show){own?.remove();continue}
    if(own)continue;
    const tag=document.createElement('span');
    tag.className='banned-badge';
    tag.dataset.rankBan='1';
    tag.style.marginInlineStart='6px';
    tag.textContent=V?'BANNED':'ЗАБАНЕН';
    cell.append(tag);
  }
}
function watchCompactBans(bans){
  if(!bans)return;
  rankBans=bans;
  const table=document.getElementById('v2-rating-table');
  if(table!==rankTable){
    badgeObserver.disconnect();
    rankTable=table;
    if(table)badgeObserver.observe(table,{childList:true,subtree:true});
  }
  paintCompactBans();
}
function activeBans(){
  if(!banRead||Date.now()>=banUntil){
    banUntil=Date.now()+15000;
    banRead=readBans().catch(()=>{banUntil=0;return null});
  }
  return banRead;
}
function flagRows(rows,bans){
  watchCompactBans(bans);
  return rows.filter(x=>x.public_id!==excludedPilot).map(x=>bans?{...x,is_banned:bans.has(x.public_id)}:x);
}
async function rankingWithBans(...args){
  const [result,bans]=await Promise.all([qe(...args),activeBans()]);
  return {...result,items:flagRows(result.items,bans)};
}
async function homeWithBans(){
  const [result,bans,snapshot]=await Promise.all([He(),activeBans(),webStrikes()]);
  for(const row of result.safety||[])Object.assign(row,webStatus(snapshot?.[row.public_id]));
  for(const name of ['leaderboard','safety','bestlaps']){
    if(Array.isArray(result[name]))result[name]=flagRows(result[name],bans);
  }
  return result;
}
async function readBans(){
    const response = await window.fetch("https://data.asgracing.ru/top-data/bans.json",
      {cache:"no-store",credentials:"omit",signal:AbortSignal.timeout(3500)})
    if (!response.ok) throw Error("Ban status unavailable");
    const doc = await response.json()
    if (!Array.isArray(doc.items)) throw Error("Missing ban list");
    return new Map(doc.items.filter(x=>x?.public_id).map(x=>[x.public_id,x]));
}
async function accessBan15(id){const [ban,status]=await Promise.all([webBan(id),webPilot(id)]);return {...ban,...status}}
async function webBan(id){
  try {
    const bans=await activeBans();
    if(!bans)return {};
    const row = bans.get(id) || null
    return {is_banned:!!row,global_banned:!!row,manually_banned:!!row && row.reason_code !== "strike_limit",
      ban:row,ban_details:row}
  } catch {
    return {}
  }
}
async function K(e,t,a,n){const ban15=accessBan15(e);if(await M,!/^drv_[a-f0-9]{12}$/.test(e))throw Object.assign(Error("Missing driver"),{status:404});const r=h=>k("profile/"+e+"/"+h).catch(()=>null),s=window.asgFirstProfile,i=(s?.id===e?await s.read:null)?.revision===n?s:null,c=async(h,C)=>await h??C(),_=async()=>{const h=s?.id===e?await s.read:null;if(h?.revision===n&&h.public_id===e)return h;const C=await r("brief");return C?.revision===n?C:r("summary")},[u,d,p,g,f,,m]=await Promise.all([c(i?.history,()=>k("driver/"+encodeURIComponent(e))),_(),Q?c(i?.awards,()=>k("career/"+e)):r("achievement"),t?.steamAvatar(e).catch(()=>null),t?.driverTitle(e).catch(()=>null),t?.prepareAffiliations().catch(()=>{}),a?c(i?.experience,()=>asgExperience(e)):null]);a&&(D=m);const b=O?{strikes:d?.strikes,is_banned:d?.is_banned,penalty_points:d?.penalty_points}:d;if(!d||d.public_id!==e)throw Error("Missing profile");v[e]={pilot:e,driver:d.driver,code:d.code,race_number:d.race_number};const y={...b,...d,...H(d),...await ban15,public_id:e,win_rate:d.races?100*d.wins/d.races:null,podium_rate:d.races?100*d.podiums/d.races:null,average_points_per_race:d.races?d.points/d.races:null,avatar_url:g||null,achievementTitle:f};Q&&(y.fastest_lap_awards=p.fastest_lap_awards,f&&!p.titles?.includes(f.title)&&(y.achievementTitle=null));const S=u.map(J);if(O){const h=new Map;for(const x of S)x.car_name&&h.set(x.car_name,(h.get(x.car_name)||0)+1);y.favorite_car=[...h].sort((x,j)=>j[1]-x[1])[0]?.[0],y.penalty_count=S.reduce((x,j)=>x+j.penalties.length,0);const C=S.filter(x=>x.positions_delta!=null);y.average_positions_delta=C.length?C.reduce((x,j)=>x+j.positions_delta,0)/C.length:null,y.positions_delta_races=C.length,y.first_seen_at=S.at(-1)?.finished_at??null,y.last_seen_at=S[0]?.finished_at??null,y.latest_change_at=S.find(x=>x.elo!=null||x.safety_rating!=null)?.finished_at??null,delete y.latest_changes,delete y.elo_category_id,delete y.elo_category_name,delete y.safety_category}const I=S.filter(h=>h.safety_rating!=null).map(h=>({...h,new_sr:h.safety_rating,old_sr:h.safety_rating_before,delta_sr:h.safety_delta})),B=S.filter(h=>h.elo!=null).map(h=>({...h,new_rating:h.elo,old_rating:h.elo_rating_before,rating_delta:h.elo_rating_delta})),T=[],L=[];for(const h of new Set(u.map(C=>C.track))){const C=S.filter(j=>j.track===h&&j.best).sort((j,ut)=>j.best_lap_ms-ut.best_lap_ms);if(!C.length)continue;const x=C[0];T.push({track:h,best_lap:x.best_lap,best_lap_updated_at:x.finished_at,best_lap_car_name:x.car_name,best_lap_car_model_id:x.car_model_id,best_lap_session_type:"R"}),L.push($e(u,h))}return e===excludedPilot?T.splice(0):d.records&&T.splice(0,T.length,...Me(d.records)),{profile:{...y,best_laps_by_track:T,average_pace_by_track:L,recent_form:S.filter(h=>h.counted_for_stats).slice(0,5).map(h=>h.position),safety_races:I.length,summary:{...y},leaderboard_rank:{rank:y.rank,status:"current"},race_history:S,safety_history:I,elo_history:B},achievement:{...p,summary:{series_completed:"—",series_total:"—",...p?.summary},preview:p?.preview||[]}}}const Z=[[800,"Новичок","Rookie","#d6dfed","#303c52","#192131"],[1e3,"Железо","Iron","#b3dcff","#214870","#13283c"],[1500,"Бронза","Bronze","#ffbe8b","#71391e","#351b15"],[2e3,"Серебро","Silver","#f2f7ff","#4a5d76","#222f42"],[2500,"Золото","Gold","#ffe489","#745013","#382109"],[3e3,"Платина","Platinum","#80ffdf","#0b5a55","#08323c"],[3500,"Бриллиант","Diamond","#8feaff","#0a517f","#192b69"],[4e3,"Чемпион","Champion","#e8c5ff","#673399","#2f1a63"],[4500,"Легенда","Legend","#ffbedd","#88275e","#481647"],[5e3,"Уникум","Unique","#ffe8b6","#a12839","#59132e"]],ce=([e,,,t,a,n])=>"--tone:"+t+";--shine:"+a+";--metal:"+n+";--glint:"+(e>=3500?".16":".065"),Je='<section class="stage-help"><h3>'+o("Как работает ELO V3","How ELO V3 works")+"</h3>"+[[o("Первые три гонки","Your first three races"),o("Вы начинаете с 1 000 ELO. Для калибровки нужны три гонки хотя бы с двумя зачётными машинами в вашем сплите. После первых двух рейтинг остаётся 1 000. После третьей система определяет стартовый рейтинг по результатам всех трёх гонок.","Start at 1,000 ELO. Calibration takes three races with at least two classified cars in your split. Your rating stays at 1,000 for the first two. All three results determine your initial rating after race three.")],[o("Как формируются сплиты","How splits are formed"),o("Все едут вместе, но у каждого класса свой зачёт. До 20 зачётных машин включительно это один сплит. От 21 машины их сортируют по ELO до гонки, от высокого к низкому. Для экипажа берут средний рейтинг пилотов. В первом сплите собираются машины с самым высоким ELO.","Cars race together but each class is scored separately. Up to 20 classified cars form one split. With 21 or more, cars are sorted by pre-race ELO, highest first. A crew uses the average of its drivers’ ratings. Split 1 has the highest ratings.")+"</p><p>"+o("После разделения в каждом сплите от 10 до 20 машин, ориентир — 16. При выборе границ система учитывает разрывы в рейтинге. Размеры групп отличаются максимум на четыре машины.","Each group in a divided class has 10 to 20 cars, aiming for 16. Rating gaps help determine the boundaries. Group sizes differ by at most four cars.")],[o("Шестой в гонке, первый в сплите","Sixth overall, first in your split"),o("Если все пять машин впереди из другого сплита, вы выиграли свой. Для ELO вас сравнят только с соперниками вашего сплита. Общее место остаётся в протоколе.","If the five cars ahead are all in another split, you won yours. Only your split counts for ELO. The results still show your overall position.")],[o("Что меняет рейтинг после калибровки","What changes your rating after calibration"),o("С четвёртой гонки система сравнивает долю соперников, которых вы опередили, с ожидаемой по рейтингу до старта. Выше ожиданий — прибавка, ниже — потеря. Поэтому одинаковое место в разных составах даёт разный результат. Влияют также опыт и размер сплита. Нижняя граница — 800 ELO.","From race four, the share of rivals you beat is compared with the share expected from pre-race ratings. Beating expectations earns ELO, falling short costs ELO. The same finish can give different results depending on the field, experience and split size. The minimum is 800 ELO.")],[o("Часовые гонки и бонус за позиции","Hourly races and position bonus"),o("В Hourly базовую прибавку умножают на 1,5, а потерю делят на 1,5. Затем можно получить до 18 ELO за чистый выигрыш позиций. Бонус доступен и в обычных гонках. Потерянные позиции уменьшают бонус без отдельного штрафа.","Hourly multiplies the base gain by 1.5 or divides the loss by 1.5. A bonus of up to 18 ELO for net positions gained can then apply, including in ordinary races. Lost places reduce the bonus without a separate penalty.")+"</p><p>"+o("Для бонуса нужно от 8 машин в сплите. Минимум у 80% машин сплита должен быть один пилот и известное стартовое место. Стартовые места этих машин не должны совпадать. Максимальная дистанция среди них должна быть от 3 кругов. Сравниваются пилоты с хронометражем, проехавшие не менее 90% этой дистанции.","The bonus requires at least 8 cars in the split. Single-driver cars with confirmed, distinct grid positions must account for at least 80% of the split. The longest distance among them must be at least 3 laps. Only timed drivers completing at least 90% of that distance are compared.")]].map(([e,t])=>"<h4>"+e+"</h4><p>"+t+"</p>").join("")+"<h4>"+o("Ранги ELO","ELO ranks")+'</h4><div class="stage-bands">'+Z.map(e=>'<div style="'+ce(e)+'"><b>'+o(e[1],e[2])+"</b><span>"+e[0]+"+</span></div>").join("")+"</div></section>",Xe='<section class="stage-help">'+[[o("Круги и дистанция","Laps and distance"),o("Если пилот участвовал в гонках до запуска системы, он начинает с 4,00 SR. При дебюте с момента запуска — с 3,00 SR. Засчитываются гонки с полным окном телеметрии. Доля чистых кругов — число валидных кругов пилота, делённое на число кругов лидера, максимум 100%. Из доли вычитаем 0,50. Результат умножаем на 0,20 при доле от 50% или на 0,10 ниже 50%. Добавляем 0,10 за дистанцию.","Drivers who raced before launch start at 4.00 SR. Drivers making their debut at or after launch start at 3.00 SR. A complete telemetry window is required. Divide valid laps by leader laps, capped at 100%. Subtract 0.50 and multiply by 0.20 at or above 50%, or 0.10 below. Add 0.10 for distance.")],[o("Ранний сход","Early retirement"),o("В полном режиме до половины дистанции бонуса нет. Если красных кругов не было, вклад кругов равен нулю. Подтверждённые контакты и штрафы могут учитываться и при нуле кругов. В режиме с минимальной дистанцией до 50% изменение равно нулю.","In full mode below half distance there is no bonus and no lap deduction without invalid laps. Verified incidents can count even with no completed laps. In minimum-distance mode below 50% the change is zero.")],[o("Контакты и повреждения","Contacts and damage"),o("Парный контакт стоит 0,02–0,05 SR, групповой — 0,01–0,02, удар о стену — 0,01–0,03. Стоимость зависит от роста повреждений. Односторонний контакт стоит 0,01 для зафиксированной стороны. За продолжение того же эпизода повторного списания нет.","Paired contact costs 0.02–0.05 SR, group contact 0.01–0.02 and a wall impact 0.01–0.03 depending on damage growth. One-sided contact costs the recorded side 0.01. Follow-ups have no extra cost.")],[o("Штрафы ACC","ACC penalties"),o("Drive Through — 0,10 SR, за скорость на пит-лейне — 0,15. Stop & Go — 0,10–0,20. Дисквалификация — 0,30, за троллинг — 0,40. Штрафы временем после финиша учитываются отдельно.","Drive Through costs 0.10 SR or 0.15 for pit speeding. Stop & Go costs 0.10–0.20. Disqualification costs 0.30 or 0.40 for trolling. Post-race time penalties are assessed separately.")],[o("Смена машины","Changing cars"),o("Все круги, контакты и штрафы пилота на разных машинах учитываются в одном результате SR. Контакты учитываются и при штрафе за троллинг. Повтор одной санкции на том же подтверждённом круге списывается один раз.","All laps, contacts and penalties across your cars contribute to one SR result. Contacts still count alongside trolling penalties. Repeated observations of the same sanction on one confirmed lap count once.")],[o("Итог за гонку","Race total"),o("Из суммы за круги и дистанцию вычитаем контакты и штрафы. Только положительный итог Hourly и Endurance умножается по плану гонки. 1 час ×2, 2 часа ×3, 4 часа ×4, 8 часов ×5. Максимальное снижение за гонку — 0,50 SR. Итог округляется до сотых и ограничивается шкалой рейтинга.","Subtract contacts and penalties from laps plus distance. Only positive Hourly and Endurance results scale with planned duration. 1h ×2, 2h ×3, 4h ×4, 8h ×5. A race can cost at most 0.50 SR. Round to hundredths and apply the rating limits.")]].map(([e,t])=>"<h4>"+e+"</h4><p>"+t+"</p>").join("")+"</section>",Se=document.createElement("style");Se.textContent=`
  .stage-help{line-height:1.55;color:#c4ceda}.stage-help h4{color:#fff;margin:16px 0 5px}.stage-help p{margin:0 0 12px}
  .stage-bands{display:grid;grid-template-columns:repeat(auto-fit,minmax(184px,1fr));gap:8px}
  .stage-bands div,.stage-line,.stage-charge{display:flex;justify-content:space-between;align-items:center;gap:9px;padding:10px;border-bottom:1px solid #334354}
  .stage-bands div{border-left:3px solid var(--tone);color:var(--tone);background:#1c2a39}
  .stage-charge{flex-wrap:wrap;background:#111c29;margin:6px 0}
  .stage-charge div{flex:1 1 180px;overflow-wrap:anywhere}.stage-charge small{display:block;margin:5px 0;color:#abc0d6}
  .stage-neg{color:#ff7588}.stage-pos{color:#37e2ac}.stage-charge button,.stage-form button{padding:7px 10px;border:1px solid #db4057;background:#872038;color:white;border-radius:4px;cursor:pointer}
  .stage-form{max-width:min(440px,90vw);background:#131f2b;color:white;border:1px solid #536578;padding:20px;border-radius:6px}
  .stage-form::backdrop{background:#000a}.stage-form small{display:block;line-height:1.45;margin-bottom:14px;color:#bacde0}.stage-form textarea,.stage-form input{box-sizing:border-box;width:100%;background:#0b151f;color:white;padding:8px;margin:10px 0}
  .stage-form button:first-of-type{background:#243344;border-color:#556574;margin-right:8px}
  .rating-badge[data-v3-band],.pass-ratings .pass-rating[data-v3-band],.stage-bands>div {
    color:var(--tone)!important;
    border-color:color-mix(in srgb,var(--tone) 56%,var(--metal))!important;
    background:linear-gradient(116deg,transparent 20%,rgba(255,255,255,var(--glint)) 40%,transparent 58%),
      linear-gradient(112deg,var(--shine),var(--metal) 78%)!important;
    font-variant-numeric:tabular-nums;
    box-shadow:inset 0 1px #ffffff17,inset 0 -1px #0003;
    text-shadow:0 1px 2px #0009;
  }
  .pass-ratings .pass-rating[data-v3-band]{--rating-color:var(--tone)!important;min-width:0}
  .pass-ratings .pass-rating[data-v3-band] .pass-rating-class{
    grid-column:1/-1;font-size:3cqw;letter-spacing:0;line-height:1.15;white-space:nowrap
  }
  .rating-badge[data-v3-band]{border-radius:4px;white-space:nowrap}
  .rating-badge[data-v3-band]:focus-visible{outline:2px solid white;outline-offset:3px}
  .stage-bands{grid-template-columns:repeat(2,minmax(0,1fr));gap:8px}
  .stage-bands>div{border:1px solid;border-left:3px solid var(--tone)!important;border-radius:6px;padding:12px 14px}
  .stage-bands>div span{font-weight:700}
  @media(max-width:510px){.stage-bands{grid-template-columns:1fr}}
  `,document.head.append(Se);let D;function de(){if(D)for(const e of document.querySelectorAll(':is(.rating-badge,.pass-rating)[class*="elo-"]:not([data-v3-band])')){const t=e.querySelector(".pass-rating-class"),a=e.closest(".membership-demo,[data-demo]");if(a&&!t)continue;const n=[...e.childNodes].find(b=>b.nodeType===3&&/C[1-6]\s+\d/.test(b.data)),r=t?e.querySelector("b")?.textContent.trim().match(/^\d{3,4}$/)?.[0]:n?.data.match(/C[1-6]\s+(\d+)/)?.[1]||e.textContent.trim().match(/^(?:ELO\s+(?:[^\d]+\s+)?)?(\d{3,5})\b/i)?.[1];if(!r){
  if(/^[-—–]$/.test(e.textContent.trim())){
    e.dataset.v3Band="unknown";
    e.style.setProperty("--tone","#adbaca");
    e.style.setProperty("--metal","#202b35");
    e.style.setProperty("--shine","#374857");
  }
  continue;
}const s=Number(r),l=Z.findLast(b=>s>=b[0])||Z[0],[,i,c]=l,_=e.closest("tr"),u=_?.dataset.pageRace?.replace(/^hist_/,"")||e.closest("dialog")?.querySelector("[data-result]")?.dataset.result.slice(5,69),d=e.dataset.driver||e.dataset.ratingDriver||_?.querySelector("[data-pilot]")?.dataset.pilot||(e.closest(".profile-identity,.profile-hero")?new URLSearchParams(location.search).get("id"):null),p=d||(!a&&t?new URLSearchParams(location.search).get("id"):null),g=u?D.then[u+":"+d]:D.now[p],f=g!=null&&g<3?o("Калибр. ","Cal. ")+g+"/3":o(i,c);e.dataset.v3Band=f;const m=g!=null&&g<3?[0,"","","#c1d1e7","#324763","#1c2639"]:l;for(const b of ce(m).split(";")){const[y,S]=b.split(":");e.style.setProperty(y,S)}if(t)e.closest(".racing-pass")?.style.setProperty("--rank-tone",m[3]);if(t&&(t.textContent=f),!n){e.title=f;continue}n.data=n.data.replace(/C[1-6]\s+\d+/,f+" "+s)}}let pe=!1,Ye=0;new MutationObserver(()=>{pe||(pe=!0,requestAnimationFrame(()=>{pe=!1,de()}))}).observe(document.documentElement,{childList:!0,subtree:!0});function xe(e){const t=Number(e.toFixed(2));return'<b class="'+(t<0?"stage-neg":t>0?"stage-pos":"")+'">'+(t>0?"+":"")+t.toFixed(2)+"</b>"}function Ke(e,t,a,n,r=null){const s=document.createElement("dialog");s.className="stage-form",s.innerHTML="<form><h3>"+o("Апелляция по SR","SR appeal")+"</h3><p>"+w(e.closest("article").querySelector("div").innerText)+"</p><p>"+o("Укажите таймкод и объясните, почему оспариваете списание. Участники получат 24 часа на ответ. Затем судья примет решение.","Include the timestamp and explain the appeal. Participants have 24 hours to reply before a judge can rule.")+"</p><label>"+o("Описание","Description")+'<textarea required maxlength="500" rows="4"></textarea></label><label>'+o("Ссылка на видео","Video URL")+'<input aria-describedby="video-guide" type="url" placeholder="https://" required maxlength="2048" pattern="https://.+" /></label><small id="video-guide">'+o("Откройте судьям просмотр по ссылке без запроса доступа. Покажите имена участников, номер круга и эпизод с нескольких секунд до контакта и до его последствий. ","Allow stewards to watch via the link without requesting access. Show participant names, lap number, the lead-up and aftermath.")+'</small><p role="alert"></p><button type="button">'+o("Отмена","Cancel")+'</button><button type="submit">'+o("Подать апелляцию","File appeal")+"</button></form>",s.querySelector("button").onclick=()=>s.close(),s.onclose=()=>s.remove(),s.querySelector("form").onsubmit=async l=>{l.preventDefault();const i=s.querySelector("input").value.trim(),c=s.querySelector("textarea").value.trim();if(!c)return s.querySelector("textarea").focus();const _=s.querySelector("[type=submit]");_.disabled=!0;try{const u="https://auth.asgracing.ru",d=await A(u+"/v1/me",{credentials:"include",cache:"no-store"}).then(f=>f.json());if(!d.authenticated||!d.linked||!d.csrf_token||d.driver?.public_id!==a){_.disabled=false;s.querySelector("[role=alert]").textContent=o("Войдите через Steam как участник этого эпизода.","Sign in as this driver via Steam.");return}const p=await A(u+"/v1/sport/appeals",{method:"POST",credentials:"include",headers:{"Content-Type":"application/json","X-CSRF-Token":d.csrf_token},body:JSON.stringify({race:t,pilot:a,item:n,kind:e.dataset.kind,description:c,videoUrl:i})});if(p.status===409){const why=await p.json().catch(()=>({}));if(why.error!=="appeal_window_closed"){s.querySelector("[role=alert]").textContent=why.error==="publication_unknown"?o("Дата первой публикации пока не подтверждена. Повторите позже.","First publication time is unavailable. Try again later."):o("Проверьте актуальность списания и статус дела.","Check the current deduction and case status.");_.disabled=false;return}s.querySelector("[role=alert]").textContent=o("Срок подачи апелляции истёк. На подачу даётся 7 суток с первой публикации.","The 7-day appeal window from first publication has closed.");return}if(!p.ok)throw Error();const g=await p.json();e.textContent=o("Принято №","Filed #")+g.id.slice(0,8),e.disabled=!0,s.close()
 if(/^[a-f0-9]{32}$/.test(g.id)){
  const note=document.createElement("p"),a=document.createElement("a")
  note.setAttribute("role","status")
  note.textContent=o("Апелляция сохранена. Ответы участников и решение появятся в деле. ","Appeal saved. Replies and the decision will appear in your case. ")
  a.href=(location.pathname.startsWith("/en/")?"/en":"")+"/moderation/?tab=sr&view=mine&srCase="+g.id
  a.textContent=o("Открыть моё дело","Open my case")
  a.style.color="#98dcff"
  note.append(a)
  e.closest("article").after(note)
 }
 }catch{s.querySelector("[role=alert]").textContent=o("Не удалось сохранить. Попробуйте ещё раз.","Failed to save. Please retry."),_.disabled=!1}},document.body.append(s),s.showModal()}function Ze(e,t){const a=Array.from(e.querySelectorAll("[data-contact-name]"));a.length&&A("/v3/api/race/"+encodeURIComponent(t),{credentials:"omit",signal:AbortSignal.timeout(8e3)}).then(n=>n.ok?n.json():null).then(n=>{if(!(!e.isConnected||!Array.isArray(n)))for(const r of a){const{contactName:s,contactCar:l}=r.dataset,i=n.find(c=>c.pilot===s&&String(c.car)===l);i?.driver&&(r.textContent=i.driver)}}).catch(()=>{})}function Qe(e,t){return"#"+w(e.raceNumber??"—")+" "+e.driverIds.map(n=>n===t?w(E(n)):'<span data-contact-car="'+w(e.carId)+'" data-contact-name="'+w(n)+'">'+w(E(n))+"</span>").join(" / ")}function et(e){e={...e,before:e.before??e.race.old_sr??e.race.safety_rating_before,after:e.after??e.race.new_sr??e.race.safety_rating_after};const t="stage-decision-"+ ++Ye,a=e.raceId.slice(5),n=e.race.public_id;return A("/v3/live/sr/"+encodeURIComponent(a)+"/"+encodeURIComponent(n)).then(async r=>{if(!r.ok)throw Error();const{pilot:s,leader:l,incidents:i,filed:c}=await r.json(),_=document.getElementById(t);if(!_)return;if(s.status==="belowMinimum"){_.innerHTML="<p>"+o("Пройдено меньше половины дистанции лидера. В этой гонке действует минимум 50%, поэтому SR не меняется.","Less than half the leader distance completed. This race requires 50%, so SR is unchanged.")+"</p>";return}const u=(m,b)=>'<div class="stage-line"><span>'+m+"</span>"+xe(b)+"</div>",d=s.contacts.reduce((m,b)=>m+(b.sr||0),0),p=["",o("Одиночный удар","Single impact"),o("Парный контакт","Pair contact"),o("Групповой контакт","Group contact")],g={Cutting:o("срезка","cutting"),PitSpeeding:o("скорость на пит-лейне","pit speeding"),None:""},f=[...s.contacts,...s.accPenalties].filter(m=>m.sr<0);_.innerHTML=u(o("Чистые круги","Valid laps")+" "+s.validLaps+" / "+l+o(" у лидера · красных "," leader laps · invalid ")+s.invalidLaps,s.cleanDrivingSr)+u(o("Бонус за дистанцию","Distance bonus"),s.contactAllowanceSr)+u(o("Контакты","Contacts"),d)+u(o("Штрафы ACC","ACC penalties"),s.accPenaltySr)+u(o("Сумма до ограничений и округления","Before limits and rounding"),s.cleanDrivingSr+s.contactAllowanceSr+d+s.accPenaltySr)+(s.appealAdjustment!=null?u(o("Решение по апелляции","Appeal adjustment"),s.appealAdjustment):"")+(Math.abs(s.delta-(e.after-e.before))>1e-5?u(o("До ограничения шкалой","Before rating limits"),s.delta):"")+u(o("Изменение SR","SR change")+(s.hourlyMultiplier>1&&s.delta>0?" ×"+s.hourlyMultiplier:""),e.after-e.before)+"<small>"+o("Эпизоды округлены до сотых. Итог рассчитан до округления отдельных эпизодов.","Episodes are rounded to hundredths. The total uses unrounded values.")+"</small><h4>"+o("Списания по эпизодам","Deductions by incident")+" · "+f.length+"</h4>"+f.map(m=>{const b=i.find(L=>L.incidentId===m.incidentId),y=b?.cars||[],S=y.find(L=>L.driverIds.includes(n))||y.find(L=>L.carId===e.race.car),I=y.length?y.map(L=>Qe(L,n)).join(" · "):w(E(n)),B=m.incidentId??m.penaltyId,T=b?(m.kind==="OneSide"?o("Односторонний контакт","One-sided contact"):p[b.kind])+" · "+R(b.raceElapsedMs):["ACC",w(m.type),w(g[m.reason]??m.reason)].filter(Boolean).join(" · ");return'<article class="stage-charge"><div><strong>'+o("Круг ","Lap ")+w(S?.lapNumber??m.lapNumber??"—")+" · "+T+"</strong><small>"+I+"</small></div>"+xe(m.sr)+(s.contacts.includes(m)&&m.incidentId!=null&&m.sr<0?'<button type="button" data-kind="contacts" data-dispute="'+w(B)+'">'+o("Апелляция","Appeal")+"</button>":"")+"</article>"}).join(""),Ze(_,a),window.asgSrReplay?.(_,a,n,f,i),window.asgSrOutcome?.(_,a,n),_.onclick=m=>{const b=m.target.closest("[data-dispute]");b&&Ke(b,a,n,b.dataset.dispute)}}).catch(()=>{const r=document.getElementById(t);r&&(r.textContent=o("Подробности расчёта недоступны","Breakdown unavailable"))}),"<h3>SRv5 1.3 · "+w(e.race.track)+" · "+G(e.before)+" → "+G(e.after)+'</h3><div id="'+t+'">'+o("Загрузка…","Loading…")+"</div>"}function tt(e,t=!1){if(!e.laps?.length||!t&&!e.best)return w(e.best_lap||"—");const a=[e.race_id,e.car,e.slot].join("-");ge.set(a,e);const n=t?o("Все круги и сектора","All laps and sectors"):o("Сектора лучшего круга","Best lap sectors");return'<button type="button" class="stand-lap" data-all="'+Number(t)+'" data-result="'+a+'" data-pilot="'+e.public_id+'" aria-label="'+n+'" aria-expanded="false">'+w(e.best_lap)+' <span aria-hidden="true">⌄</span></button>'}const at=e=>e>0?(e/1e3).toFixed(3):"—";function nt(e){const t=e.closest("tr");if(e.getAttribute("aria-expanded")==="true"){t.nextElementSibling?.classList.contains("stand-detail")&&t.nextElementSibling.remove(),e.setAttribute("aria-expanded","false");return}const a=ge.get(e.dataset.result);if(!a)return;const n=e.dataset.all==="1"?a.laps:[a.best],r=document.createElement("tr");r.className="stand-detail";const s=r.insertCell();s.colSpan=t.cells.length,s.innerHTML='<div class="stand-splits">'+n.map(l=>{const i=l[7]===1||l[7]===!0,c=l[7]===0||l[7]===!1,_=i&&l===a.best,u=c?o("Вне зачёта","Invalid"):i?_?o("Лучший","Best"):"":o("Нет данных","Unknown");return'<div data-validity="'+(c?"invalid":i?"valid":"unknown")+'" class="'+(_?"stand-fast":"")+'"><b>'+o("Круг ","Lap ")+l[2]+"</b><strong>"+R(l[3])+"</strong>"+[4,5,6].map(p=>"<span>S"+(p-3)+" <b>"+at(l[p])+"</b></span>").join("")+"<small>"+u+"</small></div>"}).join("")+"</div>",t.after(r),e.setAttribute("aria-expanded","true")}document.addEventListener("keydown",e=>{e.target.closest?.(".stand-lap")&&["Enter"," "].includes(e.key)&&e.stopPropagation()},!0),document.addEventListener("click",e=>{const t=e.target.closest?.(".stand-lap"),a=e.target.closest?.("a[href]");if(a?.protocol==="javascript:"){e.preventDefault(),e.stopImmediatePropagation();return}t&&(e.preventDefault(),e.stopImmediatePropagation(),nt(t))},!0);let Ce=Promise.resolve(),F=null;async function asgExperience(scope){
  const known=/^(drv_[a-f0-9]{12}|[a-f0-9]{64})$/.test(scope);
  let r=await A("/v3/live/experience"+(known?"/"+scope:""),{cache:"no-cache"});
  if(!r.ok&&known)r=await A("/v3/live/experience",{cache:"no-cache"});
  if(!r.ok)throw Error("Experience unavailable");
  const x=await r.json();
  return{now:x.now,then:{...D?.then,...x.then}};
}function st(e){const t=Ce.catch(()=>{}).then(async()=>{if(F===e)return;const[a,n]=await Promise.all([k("people"),A("/v3/live/experience",{cache:"no-cache"}).then(r=>{if(!r.ok)throw Error("Experience unavailable");return r.json()})]);te=ae=X=se=le=void 0,v=a,D=n,M=Promise.resolve(a),F=e,de()});return Ce=t,t}const ue=e=>async(...t)=>{await webCalendar();for(let a=0;a<4;a++){const n=(await k("revision")).version;if(!n)throw Error("Missing sport revision");const r=e===K||e===we||e===We;r?(v||(v={}),e===we&&F!==n&&(D=await asgExperience(e===we?t[0].slice(5):t[0]))):await st(n);try{const s=e===K?await K(t[0],t[1],F!==n,n):await e(...t);if((r||F===n)&&(await k("revision")).version===n)return s}catch(s){if((await k("revision")).version===n)throw F=null,s}}throw Error("Race results are being updated. Please retry.")};const rt=((t)=>{
  // Scenario frequency, not a calibrated ACC forecast. Each simulated weekend
  // carries its wet/dry state across session boundaries in game time.
  function forecastInput13(e){
    if(!e?.weather)return null
    const w=e.weather,s=e.session||{}
    const valid=n=>Number.isFinite(n)&&n>=0&&n<=1
    const rain=w.rain_level,cloud=w.cloud_level,change=w.weather_randomness
    const sessions=[
      ['P',s.practice_duration_minutes??e.practice_duration_minutes,s.practice_time_multiplier??s.time_multiplier],
      ['Q',s.qualifying_duration_minutes,s.time_multiplier],
      ['R',s.race_duration_minutes??e.race_duration_minutes,s.time_multiplier]
    ].filter(x=>x[1]>0)
    if(!valid(rain)||!valid(cloud)||!Number.isFinite(change)||change<0||!sessions.length||
       !sessions.every(([,mins,m])=>Number.isFinite(mins)&&Number.isFinite(m)&&m>=0)){
      return null
    }
    return [rain,cloud,change,sessions]
  }

  function weatherLink(e){
    if(!e?.weather)return ''
    const input=forecastInput13(e)
    if(!input){
      return '<small>'+t('Для симуляции не хватает настроек погоды или сессий.','Missing weather or session settings.')+'</small>'
    }
    const risk=raceRisk13(input)
    const summary=risk==null?'':' · '+t('Шанс дождя в гонке ','Race rain chance ')+forecastPercent13(risk)
    const data=encodeURIComponent(JSON.stringify(input))
    return `<details class="asg-sim13" data-sim13="${data}">
      <summary style="cursor:pointer;color:#84d6ff;padding:12px 0;font-weight:700">${t('Прогноз погоды','Weather forecast')}${summary}</summary>
      <div class="wx-body"></div>
    </details>`
  }

  // Keep every run so browsing the examples never changes the forecast.
  function simulateWeather13([rain,cloud,change,sessions],riskOnly=false){
    let seed=17041
    const rounds=1000
    const rand=()=>((seed=Math.imul(1664525,seed)+1013904223>>>0)/4294967296)
    const fraction=rain===0?0:change===0?1:rain
    const results=sessions.map(([code,mins,scale])=>{
      const size=Math.min(24,Math.ceil(mins/5))
      const refresh=1-Math.exp(-(mins*scale/size)*change/(120*(1+cloud)))
      return {code,mins,scale,refresh,wetRuns:0,counts:Array(size).fill(0),runs:[],wetMinutes:[]}
    })
    // Each run continues from practice through qualifying and the race.
    for(let i=0;i<rounds;i++){
      let wet=rand()<fraction
      for(const session of results){
        const {counts,refresh,mins}=session
        let steps=0
        let run=''
        for(let k=0;k<counts.length;k++){
          if(rand()<refresh)wet=rand()<fraction
          if(!riskOnly)run+=wet?'1':'0'
          if(wet){
            if(!riskOnly)counts[k]++
            steps++
          }
        }
        if(steps)session.wetRuns++
        if(riskOnly)continue
        session.runs.push(run)
        if(steps)session.wetMinutes.push(steps*mins/counts.length)
      }
    }
    // Conditional median of total wet time, including separate showers.
    for(const session of results){
      session.risk=session.wetRuns/rounds
      if(riskOnly)continue
      const times=session.wetMinutes.sort((a,b)=>a-b)
      const mid=Math.floor(times.length/2)
      session.median=times.length?(times[mid]+times[Math.floor((times.length-1)/2)])/2:0
    }
    return results
  }

  // Visual bands describe the probability of any rain, not its intensity.
  function forecastBand13(risk,cloud){
    if(risk>=0.70)return 'heavy-rain'
    if(risk>=0.25)return 'light-rain'
    return cloud>=0.65?'overcast':'dry'
  }

  // One deterministic forecast per distinct input, even after calendar rerenders.
  const raceScenes13=new Map()
  function raceRisk13(input){
    const key=JSON.stringify(input)
    if(!raceScenes13.has(key)){
      const race=simulateWeather13(input,true).find(s=>s.code==='R')
      if(raceScenes13.size>=128)raceScenes13.clear()
      raceScenes13.set(key,race?.risk??null)
    }
    return raceScenes13.get(key)
  }

  weatherLink.scene=event=>{
    const input=forecastInput13(event)
    const risk=input&&raceRisk13(input)
    return risk==null?null:forecastBand13(risk,input[1])
  }

  function forecastPercent13(n){
    return (100*n).toFixed(1).replace(/\.0$/,'').replace('.',t(',','.'))+'%'
  }

  function weatherIcon13(risk,cloud){
    const band=forecastBand13(risk,cloud)
    const sun=band==='dry'||(band==='light-rain'&&cloud<0.65)
    const cover=cloud>0.1||band!=='dry'
    return `<svg aria-hidden="true" width="56" height="48" viewBox="0 0 64 54" fill="none" stroke-linecap="round">
      ${sun?`<g transform="translate(${cover?'23 20':'32 26'})" stroke="#ffcb60" stroke-width="2.6">
        <circle r="9" fill="#ffc14a"/><path d="M0-14v-4 M0 14v4 M14 0h4 M-14 0h-4 M10-10l3-3 M-10 10l-3 3 M10 10l3 3 M-10-10l-3-3"/></g>`:''}
      ${cover?`<path fill="#c9dff1" d="M18 38a9 9 0 1 1 3-17 14 14 0 0 1 27 2 7.6 7.6 0 1 1 1 15Z"/>
        <path fill="#eff8ff" d="M18 38a9 9 0 0 1 0-18 11 11 0 0 1 20 6 6 6 0 0 1 0 12Z"/>`:''}
      ${band.endsWith('-rain')?`<path stroke="#66c5ff" stroke-width="3.2" d="M26 43l-3 6 M37 43l-3 6 M48 43l-3 6 ${band==='heavy-rain'?'M20 42l-3 6 M31 44l-3 6 M42 44l-3 6 M53 42l-3 6':''}"/>`:''}
    </svg>`
  }

  function renderForecast13(panel){
    const input=JSON.parse(decodeURIComponent(panel.dataset.sim13))
    const [rain,cloud]=input
    const sessions=simulateWeather13(input)
    const names={P:t('Практика','Practice'),Q:t('Квалификация','Qualifying'),R:t('Гонка','Race')}
    const minute=t('мин','min')
    const pct=forecastPercent13
    const body=panel.querySelector('.wx-body')
    body.innerHTML=`<style>
      .asg-sim13 .wx-body{background:linear-gradient(120deg,#182f48,#101e2c 75%);border:1px solid #405469;border-radius:9px;color:#eef7ff;font:inherit;font-size:14px;line-height:1.45;text-align:left;container-type:inline-size}
      .asg-sim13 .wx-tabs{display:grid;grid-auto-flow:column;grid-auto-columns:1fr;border-bottom:1px solid #395168}
      .asg-sim13 .wx-tabs button{background:none;color:#bfd1e2;cursor:pointer;border:0;padding:12px 3px;font:inherit;min-width:0;overflow-wrap:anywhere}
      .asg-sim13 .wx-tabs button[aria-pressed=true]{background:#70c9ff18;color:white;box-shadow:inset 0 -3px #70c9ff;font-weight:700}
      .asg-sim13 .wx-tabs button:hover{background:#70c9ff26}
      .asg-sim13 .wx-main{display:grid;grid-template-columns:1fr 1.25fr;align-items:center;gap:18px;padding:20px}
      .asg-sim13 .wx-info,.asg-sim13 .wx-foot{font-size:13px;color:#bed0df}
      .asg-sim13 .wx-risk{display:flex;align-items:center;gap:14px;margin:5px 0}
      .asg-sim13 .wx-risk strong{font-size:32px;color:#fff;line-height:1.2}
      .asg-sim13 .wx-risk svg{width:68px;height:60px}
      .asg-sim13 .wx-times{display:grid;grid-auto-flow:column;grid-auto-columns:1fr;background:#0a19287a;border-radius:8px;padding:13px 0}
      .asg-sim13 .wx-time{display:grid;justify-items:center;gap:4px;font-size:14px}
      .asg-sim13 .wx-time+.wx-time{border-left:1px solid #344b61}
      .asg-sim13 .wx-time svg{width:46px;height:39px}
      .asg-sim13 .wx-time b{display:flex;align-items:center;gap:6px;font-size:18px;color:#85d2ff}
      .asg-sim13 .wx-time b::before{content:"";width:8px;height:8px;border-radius:0 50% 50% 50%;transform:rotate(45deg);background:#74caff}
      .asg-sim13 .wx-all{display:grid;grid-template-columns:repeat(auto-fit,minmax(114px,1fr));gap:8px;margin:6px 0}
      .asg-sim13 .wx-all span{display:flex;justify-content:space-between;background:#0b1927;padding:6px 8px;border-radius:4px}
      .asg-sim13 .wx-all b{color:#85d2ff}
      .asg-sim13 .wx-foot{border-top:1px solid #395168;padding:12px 20px}
      .asg-sim13 .wx-foot summary{cursor:pointer;color:#92d5ff;padding:6px 0;font-weight:600}
      .asg-sim13 .wx-example{display:flex;align-items:center;gap:12px;flex-wrap:wrap;margin:6px 0;color:white}
      @container (max-width:620px){
        .asg-sim13 .wx-main{grid-template-columns:1fr;padding:14px;gap:12px}
        .asg-sim13 .wx-foot{padding:10px 14px}
        .asg-sim13 .wx-tabs button{font-size:12px}
        .asg-sim13 .wx-tabs span{display:block}
        .asg-sim13 .wx-time{font-size:12px}
      }
      @container (max-width:310px){
        .asg-sim13 .wx-tabs{grid-auto-flow:row}
        .asg-sim13 .wx-tabs span{display:inline}
        .asg-sim13 .wx-tabs button{padding:7px}
      }
    </style><div class="wx-tabs" role="group" aria-label="${t('Сессия и вероятность дождя','Session and rain chance')}">
      ${sessions.map(s=>`<button type="button">${names[s.code]} <span>${pct(s.risk)}</span></button>`).join('')}
    </div><div class="wx-view" aria-live="polite"></div>`
    const buttons=body.querySelectorAll('.wx-tabs button')
    const view=body.querySelector('.wx-view')
    let example=0

    // Group consecutive intervals, preserving gaps between showers.
    function showExample(session){
      const run=session.runs[example]
      const time=k=>Math.round(k*session.mins/run.length)
      const ranges=Array.from(run.matchAll(/1+/g),m=>time(m.index)+'–'+time(m.index+m[0].length))
      const text=ranges.length?t('Дождь','Rain')+' · '+ranges.join(', ')+' '+minute:t('Вся сессия без дождя','No rain throughout')
      view.querySelector('.wx-run').textContent='#'+(example+1)+' · '+text
    }

    function select(session){
      const {code,mins,scale,risk,counts,median,runs}=session
      buttons.forEach((button,i)=>button.setAttribute('aria-pressed',String(sessions[i]===session)))
      const duration=Math.round(median*10)/10
      const detail=risk===0?t('Во всех сценариях без дождя','No rain in any simulation'):
        median===mins&&session.wetMinutes.every(n=>n===mins)?(risk===1?t('Дождь всю сессию во всех сценариях','Rain throughout every simulation'):t('Если дождь идёт, то всю сессию','When it rains, it lasts the whole session')):
        t('Если пойдёт дождь — около ','If it rains, about ')+String(duration).replace('.',t(',','.'))+' '+minute+t(' в сумме',' in total')
      // Sample actual model intervals without inventing intermediate observations.
      const last=counts.length-1
      const points=last===0?[[0,t('Вся сессия','Full session')]]:[[0,t('Старт','Start')],[last,t('Финиш','Finish')]]
      if(last>1)points.splice(1,0,[Math.floor(counts.length/2),t('Середина','Midpoint')])
      const time=k=>Math.round(k*mins/counts.length)
      const interval=k=>time(k)+'–'+time(k+1)+' '+minute
      const cards=points.map(([k,label])=>{
        const chance=counts[k]/runs.length
        return `<div class="wx-time">${label}${weatherIcon13(chance,cloud)}<b>${pct(chance)}</b><span class="wx-info">${interval(k)}</span></div>`
      }).join('')
      view.innerHTML=`<div class="wx-main"><div>
        <div>${names[code]} · ${mins} ${minute} · ×${scale}</div>
        <div class="wx-risk">${weatherIcon13(risk,cloud)}<div><strong>${pct(risk)}</strong><div>${t('Шанс дождя за сессию','Chance of rain during session')}</div></div></div>
        <div class="wx-info">${detail}</div></div>
        <div class="wx-times" role="group" aria-label="${t('Вероятность дождя по времени','Rain chance by time')}">${cards}</div>
      </div><div class="wx-foot">
        ${t('Оценка ASG по 1 000 симуляций. В ACC погода может отличаться.','ASG estimate from 1,000 simulations. Weather in ACC may differ.')}
        ${counts.length>3?`<details><summary>${t('Вероятность дождя по минутам','Rain chance by interval')}</summary>
          <div class="wx-all">${counts.map((n,k)=>`<span>${interval(k)} <b>${pct(n/runs.length)}</b></span>`).join('')}</div>
        </details>`:''}
        <details><summary>${t('Пример сценария','Example scenario')}</summary>
          <div class="wx-example"><span class="wx-run"></span>
          ${runs.some(run=>run!==runs[0])?`<button type="button" class="button secondary" data-new-sim>${t('Другой пример','Another example')}</button>`:''}</div>
        </details>
        <details><summary>${t('Как читать прогноз','Reading the forecast')}</summary>
        ${t('Фон трассы отражает шанс дождя за гонку. От 25% показан лёгкий дождь, от 70% — сильный. Это шкала риска, а не прогноз интенсивности. ','Track art reflects the chance of rain during the race. Light rain starts at 25%, heavy rain at 70%. These are risk bands, not predicted intensity. ')}
        ${t('Параметр «Дождь» ','Rain setting ')}${pct(rain)}${t(' в настройках сервера — исходное значение для модели. Шанс за сессию показывает, в скольких сценариях дождь шёл хотя бы раз. Для каждого интервала указан шанс дождя только в эти минуты. Длительность — медиана суммарного времени с дождём среди сценариев с осадками.',' is an input. Session chance counts runs with rain at least once. Each interval shows the chance during those minutes only. Duration is the median total time with rain among rainy runs.')}
        </details></div>`
      showExample(session)
      const next=view.querySelector('[data-new-sim]')
      if(next)next.onclick=()=>{
        example=(example+1)%runs.length
        showExample(session)
      }
    }
    buttons.forEach((button,i)=>button.onclick=()=>select(sessions[i]))
    select(sessions.find(s=>s.code==='R')||sessions[0])
  }
  document.addEventListener('toggle',event=>{
    const panel=event.target
    if(panel.open&&panel.matches?.('[data-sim13]')&&!panel.querySelector('.wx-tabs')){
      renderForecast13(panel)
    }
  },true)

return weatherLink
})(o);const ot=async e=>{try{const t=await k("profile/"+e+"/summary");return{status:"current",rank:t.public_id===e?t.rank:null}}catch{return{status:"unavailable",rank:null}}};function it(e){const t=e.sectors;return Array.isArray(t)&&t.length===3&&t.every(a=>Number.isInteger(a)&&a>0)&&Math.abs(t.reduce((a,n)=>a+n,0)-e.best_lap_ms)<=2?'<small style="display:block;white-space:normal">'+t.map((a,n)=>"S"+(n+1)+" "+(a/1e3).toFixed(3)).join(" · ")+"</small>":""}let Re=new Map,me=0;function lt(e){const t=Re.get(e);if(!t)return"<span>—</span><span>—</span>";const a=Z.findLast(c=>t.elo>=c[0])||Z[0],n=D?.now?.[e]??t.starts,r=n!=null&&n<3,s=r?o("Кал. ","Cal. ")+n+"/3":o(a[1],a[2]),l=t.sr>=5?"A":t.sr>=2.5?"B":"C",i=ce(r?[0,"","","#c1d1e7","#324763","#1c2639"]:a);return"<span>"+(t.elo==null?"—":'<span class="rating-badge" data-v3-band="'+s+'" style="'+i+'">'+s+" "+Math.round(t.elo)+"</span>")+"</span><span>"+(t.sr==null?"—":'<span class="rating-badge sr sr-'+l.toLowerCase()+'">'+l+" "+G(t.sr)+"</span>")+"</span>"}function fe(){const e=document.querySelectorAll(".server-roster-table td .roster-rating-pair");e.length&&Date.now()>me&&(me=Date.now()+15e3,q().then(a=>{Re=new Map(a.safety.map(n=>[n.pilot,n])),fe()}).catch(()=>{me=Date.now()+3e3}));for(const a of e){const r=a.closest("tr").querySelector('a[href*="drv_"]')?.href.match(/drv_[a-f0-9]{12}/)?.[0]||a.querySelector("[data-driver]")?.dataset.driver||a.dataset.v3Pilot;r&&(a.dataset.v3Pilot=r);const s=lt(r);(a.dataset.mark!==s||a.querySelector("[data-rating]"))&&(a.dataset.mark=s,a.innerHTML=s)}for(const a of document.querySelectorAll(".control-navigation")){const n=new Set;for(const r of a.querySelectorAll('a[href*="/reports"]'))n.has(r.href)?r.remove():n.add(r.href)}const t=(a,n)=>{a&&a.textContent!==n&&(a.textContent=n)};for(const a of["VIP","PRO"]){const n=a.toLowerCase(),r="<strong>"+o("Резервный слот на сервере и красный ник в чате.","Reserved server slot and red chat name.")+"</strong> ",h=(s,i)=>{s&&s.dataset.perks!==i&&(s.innerHTML=i,s.dataset.perks=i)};for(const s of document.querySelectorAll(".membership-tier.tier-"+n+" > h3 + p:not([data-trial-status])"))h(s,r+(a==="VIP"?o("Приставка VIP, анимация профиля и всё из Supporter.","VIP tag, animated styling and all Supporter perks."):o("Приставка PRO, фоны, Racing Pass, «Мой паддок» и всё из VIP.","PRO tag, backgrounds, Racing Pass, My Paddock and all VIP perks.")));for(const s of document.querySelectorAll(".plan."+n+" ul")){for(const i of s.querySelectorAll("li.planned"))/резерв|красный ник|reserved|red chat/i.test(i.textContent)&&i.remove();if(!s.querySelector("[data-server-perks]")){const l=[o("Резервный слот на сервере","Reserved server slot"),o("Красный ник и приставка "+a+" в чате","Red name and "+a+" tag in chat")].map(i=>{const c=document.createElement("li"),d=document.createElement("strong");return c.dataset.serverPerks="",d.textContent=i,c.append(d),c});s.prepend(...l)}}}for(const a of document.querySelectorAll(".page-help"))/Счётчик включает всех активных подписчиков|counter includes all active subscribers/i.test(a.textContent)&&t(a,o("Учитываются активные оплаченные подписки. Пробный и ручной доступ в сумму не входят. Имена и аватары видны с согласия пилотов.","Only active paid subscriptions count. Trials and manual access are excluded. Drivers choose whether to show their name and avatar."))}const Ae=document.createElement("style");Ae.textContent=".server-roster-table col.roster-col-ratings{width:210px!important}.server-roster-table .roster-rating-pair{display:grid!important;grid-template-columns:124px 68px!important;gap:6px!important;align-items:center}.server-roster-table .roster-rating-pair .rating-badge{white-space:nowrap!important;animation:none!important;transition:none!important;min-width:0!important;font-size:11px!important}.server-roster-scroll .server-roster-table{min-width:1000px!important}",document.head.append(Ae);let he=!1;new MutationObserver(e=>{he||!e.some(t=>t.addedNodes.length)||(he=!0,requestAnimationFrame(()=>{he=!1,fe()}))}).observe(document.documentElement,{childList:!0,subtree:!0}),fe();function ct(e){const t={main:["monza","Monza Live Leaderboard"],sunset:["monza","Monza SR Gainer"],dedic:["spa","SPA Live Leaderboard"],3:["nurburgring","Nürburgring SA Gainer"],4:["nurburgring_24h","Nordschleife Live Leaderboard"],5:["spa","SPA SR Gainer"],6:["monza","Monza NIGHT"],7:["mount_panorama","Mount Panorama Live Leaderboard"],8:["barcelona","Barcelona Live Leaderboard"],9:["zolder","Zolder SR Gainer"],10:["monza","Monza Dynamic Weather"],11:["spa","SPA Dynamic Weather"],12:["red_bull_ring","Red Bull Ring Live Leaderboard"],13:["misano","Misano Live Leaderboard"],14:["imola","Imola SR Gainer"]}[e.instance?.replace(/^dedic-/,"")];return e.instance==="hourly"?({hourly:"ASG Racing 1H",endurance:"ASG Racing Endurance",championship:"ASG Racing Championship",monoclass:"ASG Racing Monoclass"}[webKind(e)]||"ASG Racing"):e.instance==="dedic-2"?"ASG Practice":t&&e.track===t[0]?t[1]:"ASG Racing"}function Me(e){const t=new Map;for(const a of e){const n=t.get(a.track)||{};n[a.session]=a,t.set(a.track,n)}return[...t.values()].map(group=>{const [r,...others]=Object.values(group).sort((a,b)=>a.ms-b.ms||a.stamp.localeCompare(b.stamp)||a.session.localeCompare(b.session));return{track:r.track,best_lap:R(r.ms),best_lap_ms:r.ms,best_lap_updated_at:N(r.stamp),best_lap_car_name:P[r.model],best_lap_car_model_id:r.model,best_lap_session_type:r.session,other_session:others.map(s=>s.session+" "+R(s.ms)).join(" · ")}})}async function dt(e,t){const ban15=accessBan15(e);const[a,n]=await Promise.all([k("profile/"+e+"/brief"),t.profileSummary(e).catch(()=>t.profile(e).catch(()=>null))]);if(a.public_id!==e)throw Error("Wrong driver");const r={...a,championship_rank:a.rank,elo_internal_rating:a.elo,favorite_car:P[a.favorite_model],leaderboard_rank:{rank:a.rank,status:"current"},best_laps_by_track:e===excludedPilot?[]:Me(a.records)};for(const s of["active_strikes","strikes","is_banned","global_banned","manually_banned","ban"]){const l=n?.[s]??n?.summary?.[s];l!=null&&(r[s]=l)}Object.assign(r,await ban15);return{...r,summary:r}}async function pt(e,t){if(t)try{return await dt(e,t)}catch{}const[{profile:a},n]=await Promise.all([window.stand.driver(e),t?.profile(e).catch(()=>null)]),r=d=>Date.parse(d.finished_at)>=Date.parse("2026-12-12T00:00:00+03:00"),s=d=>d.filter(r).sort((p,g)=>Date.parse(p.finished_at)-Date.parse(g.finished_at)),l=s(a.safety_history),i=s(a.elo_history),c=(await q()).safety.find(d=>d.pilot===e),_={safety_races:l.length,safety_total_laps:c?.total_laps,safety_total_invalid_laps:c?.total_invalid_laps,safety_total_incident_points:c?.total_incident_points,safety_total_counted_penalties:c?.total_counted_penalties},u={};for(const d of["active_strikes","strikes","is_banned","global_banned","manually_banned","ban"]){const p=n?.[d]??n?.summary?.[d];p!=null&&(u[d]=p)}Object.assign(u,await accessBan15(e));return{...a,..._,...u,summary:{...a.summary,..._,...u},safety_history:l,elo_history:i}}window.stand={modal5:pt,weatherLink:rt,sectors4:it,rank4:ot,eloGuide:Je,srGuide:Xe,lap:tt,safety:et,catalog:Ve,home:homeWithBans,hydrateWinner:je,ranking:rankingWithBans,splitRows:Oe,extendSeason:ie,seasons:Fe,december:ve,recent:async()=>(await q()).hourly.map(Y),tracks:async()=>(await q()).tracks.map(e=>({track:e,track_code:e})),archive:async e=>{if(e.track||e.kind||e.query||e.order==="asc")return ue(Ue)(e);const t=await q();if(Number(e.page||1)>1){const a=await k("page/archive/all/"+Number(e.page));return{...a,items:a.items.map(n=>({...Y(n),...z(n)})),archive_total:a.total_items,generated_at:N(t.latest[0].stamp)}}return{items:t.latest.map(a=>({...Y(a),...z(a)})),page:1,total_items:t.races,total_pages:Math.ceil(t.races/10),archive_total:t.races,generated_at:N(t.latest[0].stamp)}}};for(const[e,t]of Object.entries({entity:We,driver:K,race:we}))window.stand[e]=ue(t);document.currentScript?.hasAttribute("data-start-front")&&q().catch(()=>{})})();
