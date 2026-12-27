// Read-only, synchronous planning scope. Never survives a state change.
const scopes=new WeakMap();
export function planningScope(s,fn){
 if(scopes.has(s))return fn();
 const scope={memo:new Map(),catalog:new Map(),routine:new Map(),id:new Map()};
 for(const h of s.history)for(const [map,key] of [[scope.catalog,h.catalogKey],[scope.routine,h.routineKey],[scope.id,h.id]]){
   if(key==null)continue;if(!map.has(key))map.set(key,[]);map.get(key).push(h);
 }
 scopes.set(s,scope);try{return fn()}finally{scopes.delete(s)}
}
export function memo(s,key,fn){
 const m=scopes.get(s)?.memo;if(!m)return fn();
 if(!m.has(key))m.set(key,fn());return m.get(key);
}
export const catalogHistory=(s,k)=>scopes.has(s)?scopes.get(s).catalog.get(k)??[]:s.history.filter(h=>h.catalogKey===k);
export const routineHistory=(s,k)=>scopes.has(s)?scopes.get(s).routine.get(k)??[]:s.history.filter(h=>h.routineKey===k);
export const matchingHistory=(s,t)=>t.catalogKey?catalogHistory(s,t.catalogKey):scopes.has(s)?scopes.get(s).id.get(t.id)??[]:s.history.filter(h=>h.id===t.id);
