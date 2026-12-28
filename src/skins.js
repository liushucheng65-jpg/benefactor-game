(()=>{
  const picker=document.getElementById('skins'), trigger=document.getElementById('skin');
  const choices=Array.from(picker.querySelectorAll('button')), key='enren.skin';
  function select(value){
    const active=choices.find(button=>button.dataset.skin===value)||choices[0];
    document.documentElement.dataset.skin=active.dataset.skin;
    for(const button of choices)button.setAttribute('aria-pressed',String(button===active));
    trigger.title='切换皮肤 · '+active.textContent;
  }
  let saved;
  try{saved=localStorage.getItem(key)}catch{}
  select(saved);
  for(const button of choices)button.onclick=()=>{
    select(button.dataset.skin);
    try{localStorage.setItem(key,button.dataset.skin)}catch{}
    picker.hidePopover();
  };
  function position(){
    if(!picker.matches(':popover-open'))return;
    const rect=trigger.getBoundingClientRect();
    picker.style.left=Math.max(6,Math.min(innerWidth-picker.offsetWidth-6,rect.right-picker.offsetWidth))+'px';
    picker.style.top=Math.max(6,Math.min(innerHeight-picker.offsetHeight-6,rect.bottom+6))+'px';
  }
  picker.addEventListener('toggle',position);
  window.addEventListener('resize',position);
})();
