// Navigation is presentation only; never writes planner or account state.
// New modules register a real view and an access in Mi espacio, not another tab.
export function mountNavigation($,onView=()=>{}){
  const views=['today','space','plan','history','account','goals','food','shopping','economy'];
  const menus=['add-menu','today-menu'];
  let current='today';
  const tabs=['plan','pending','done'];
  function selectTab(name,focus=false){
    for(const tab of tabs){
      const selected=tab===name,b=$('tab-'+tab);
      b.setAttribute('aria-selected',String(selected));b.tabIndex=selected?0:-1;
      $('panel-'+tab).hidden=!selected;
    }
    if(focus)$('tab-'+name).focus();
  }
  for(const [i,tab] of tabs.entries()){
    const b=$('tab-'+tab);b.onclick=()=>selectTab(tab);
    b.onkeydown=e=>{
      const next=e.key==='ArrowRight'?(i+1)%3:e.key==='ArrowLeft'?(i+2)%3:e.key==='Home'?0:e.key==='End'?2:-1;
      if(next!==-1){e.preventDefault();selectTab(tabs[next],true);}
    };
  }
  function closeMenus(){
    for(const id of menus){$(id).hidden=true;$(id+'-toggle').setAttribute('aria-expanded','false')}
  }
  function show(view){
    if(!views.includes(view))return;
    const leaving=document.activeElement?.closest?.('section[id^=view-]');
    current=view;closeMenus();
    for(const id of views)$('view-'+id).hidden=id!==view;
    const space=['space','history','account','goals','food','shopping','economy'].includes(view);
    $('nav-today').setAttribute('aria-current',space?'false':'page');
    $('nav-space').setAttribute('aria-current',space?'page':'false');
    $('today-tools').hidden=view!=='today';
    onView(view);
    if(leaving?.hidden){const heading=$('view-'+view).querySelector('h1,h2');if(heading){heading.tabIndex=-1;heading.focus({preventScroll:true});}}
    if(typeof window.scrollTo==='function')window.scrollTo(0,0);
  }
  for(const id of menus)$(id+'-toggle').onclick=()=>{
    const wasOpen=!$(id).hidden;closeMenus();
    $(id).hidden=wasOpen;$(id+'-toggle').setAttribute('aria-expanded',String(!wasOpen));
  };
  for(const [id,view] of [['nav-today','today'],['nav-space','space'],['show-plan','plan'],['show-history','history'],['plan-history','history'],['show-account','account'],['show-goals','goals'],['show-economy','economy'],['economy-back','space'],['goals-back','space'],['show-food','food'],['show-shopping','shopping'],['food-back','space'],['shopping-back','space'],['plan-back','today'],['history-back','space'],['account-back','space']])$(id).onclick=()=>show(view);
  show('today');
  return {show,closeMenus,current:()=>current};
}
