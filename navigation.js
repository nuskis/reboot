// Navigation is presentation only; never writes planner or account state.
// New modules register a real view and an access in Mi espacio, not another tab.
export function mountNavigation($,onView=()=>{}){
  const views=['today','space','plan','history','account','goals','food','shopping'];
  const menus=['add-menu','today-menu'];
  let current='today';
  function closeMenus(){
    for(const id of menus){$(id).hidden=true;$(id+'-toggle').setAttribute('aria-expanded','false')}
  }
  function show(view){
    if(!views.includes(view))return;
    current=view;closeMenus();
    for(const id of views)$('view-'+id).hidden=id!==view;
    const space=['space','history','account','goals','food','shopping'].includes(view);
    $('nav-today').setAttribute('aria-current',space?'false':'page');
    $('nav-space').setAttribute('aria-current',space?'page':'false');
    $('today-tools').hidden=view!=='today';
    onView(view);
    if(typeof window.scrollTo==='function')window.scrollTo(0,0);
  }
  for(const id of menus)$(id+'-toggle').onclick=()=>{
    const wasOpen=!$(id).hidden;closeMenus();
    $(id).hidden=wasOpen;$(id+'-toggle').setAttribute('aria-expanded',String(!wasOpen));
  };
  for(const [id,view] of [['nav-today','today'],['nav-space','space'],['show-plan','plan'],['show-history','history'],['show-account','account'],['show-goals','goals'],['goals-back','space'],['show-food','food'],['show-shopping','shopping'],['food-back','space'],['shopping-back','space'],['plan-back','today'],['history-back','space'],['account-back','space']])$(id).onclick=()=>show(view);
  show('today');
  return {show,closeMenus,current:()=>current};
}
