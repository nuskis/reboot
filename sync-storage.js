// The current state and session retain their existing localStorage keys.
// Large recovery material lives in IndexedDB, committed before it is used.
export const META='reboot:sync:v1', BACKUPS='reboot:backups:v1', CONFIRMED='reboot:confirmed:v1';
export const ARCHIVE_KEYS=[META,CONFIRMED,BACKUPS];
const DB='reboot-recovery-v1',STORE='snapshots';
const storageError=()=>Error('No se pueden guardar las copias de recuperación de Reboot. No borres datos; vuelve a intentarlo o descarga una copia.');
export function createArchive(legacy,idb=globalThis.indexedDB){
  let opening;
  function open(){
    if(!idb)return Promise.reject(storageError());
    if(!opening)opening=new Promise((resolve,reject)=>{
      const req=idb.open(DB,1);
      req.onupgradeneeded=()=>req.result.createObjectStore(STORE);
      req.onsuccess=()=>{const db=req.result;db.onversionchange=()=>{db.close();opening=null};resolve(db)};
      req.onerror=()=>reject(storageError());
      req.onblocked=()=>reject(storageError());
    }).catch(e=>{opening=null;throw e});
    return opening;
  }
  async function transaction(mode,work){
    const db=await open();
    return new Promise((resolve,reject)=>{
      const tx=db.transaction(STORE,mode),store=tx.objectStore(STORE);
      let result,failure;
      tx.oncomplete=()=>resolve(result);
      tx.onabort=()=>reject(failure??storageError());
      tx.onerror=()=>{}; // abort is authoritative, not individual request success
      const fail=e=>{if(failure)return;failure=e;try{tx.abort()}catch{reject(e)}};
      try{work(store,value=>{result=value},fail)}catch(e){fail(e)}
    });
  }
  async function prepare(){
    const entries=ARCHIVE_KEYS.map(key=>[key,legacy.getItem(key)]).filter(([,raw])=>raw!==null);
    if(!entries.length)return;
    // Do not guess which version is newer if an old tab wrote after migration.
    // Leave both stores untouched on mismatch; both are included in export.
    await transaction('readwrite',(store,done,fail)=>{
      for(const [key,raw] of entries){
        const req=store.get(key);
        req.onsuccess=()=>{
          try{
            if(req.result!==undefined&&req.result!==raw){fail(Error('Hay copias de recuperación de una versión anterior. Cierra las pestañas antiguas y descarga una copia; no se ha sobrescrito ningún dato.'));return;}
            if(req.result===undefined)store.put(raw,key);
          }catch(e){fail(storageError())}
        };
      }
    });
    // IndexedDB transaction completed, not merely a successful put request.
    // A changed legacy value is never deleted.
    for(const [key,raw] of entries)if(legacy.getItem(key)===raw)legacy.removeItem(key);
  }
  const check=key=>{if(!ARCHIVE_KEYS.includes(key))throw Error('Clave de recuperación no reconocida')};
  const readRaw=key=>{check(key);return transaction('readonly',(store,done)=>{const req=store.get(key);req.onsuccess=()=>done(req.result??null)})};
  return {prepare,readRaw,
    async getItem(key){await prepare();return readRaw(key)},
    async setItem(key,raw){check(key);await prepare();await transaction('readwrite',store=>store.put(raw,key))},
    async removeItem(key){check(key);await prepare();await transaction('readwrite',store=>store.delete(key))},
    async updateItem(key,update){check(key);await prepare();await transaction('readwrite',(store,done,fail)=>{const req=store.get(key);req.onsuccess=()=>{try{const prior=req.result??null,next=update(prior);if(next!==prior)store.put(next,key)}catch(e){fail(e)}}})}
  };
}
