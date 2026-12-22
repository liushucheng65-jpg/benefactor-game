'use strict';
// 分享消息只取游戏名、介绍和可公开的房间码。不读取座位、玩家资料或当前网址中的附加参数。
const sharing=(()=>{
  const home='https://enren.gamexliu.top/';
  const intro='异灵术遇上恩人就爆！再翻一张，还是停牌保分？2–6 人联机，打开网页就能玩。';
  function available(){
    return !!(webMode&&room&&(game?game.phase!=='over':room.players.length<6)&&/^\d{6}$/.test(room.code));
  }
  function message(invite){
    const code=invite&&available()?room.code:'';
    const url=code?location.origin+location.pathname+'?room='+code:home;
    const title='《恩人来了！》炉石主播翻牌桌游';
    const note=game?'来观战，房间码 '+code+'。打开链接点「观战」，无需昵称。':'来我这桌，房间码 '+code+'。点链接自动填码。';
    const text=title+'\n'+intro+(code?'\n'+note:'');
    return {code,url,data:{title,text,url},copy:text+'\n'+url};
  }
  function native(data){
    try{return typeof navigator.share==='function'&&(!navigator.canShare||navigator.canShare(data))}
    catch{return false}
  }
  function poster(img,link,code){
    const cover=window.gameMedia?.poster;
    if(!cover)return;
    const set=(src,ext)=>{
      img.src=link.href=src;
      link.download='恩人来了'+(code?'-房间'+code:'-游戏介绍')+'.'+ext;
      img.hidden=link.hidden=false;
    };
    if(!code){set(cover,'jpg');return}
    const art=new Image(),watch=!!game;
    art.onload=()=>{
      if(!img.isConnected)return;
      const c=document.createElement('canvas');c.width=1200;c.height=788;
      const g=c.getContext('2d');
      g.drawImage(art,0,0);g.fillStyle='#ffcf7a';g.fillRect(0,630,1200,158);
      g.fillStyle='#0c3532';g.font='bold 46px "Microsoft YaHei", sans-serif';
      g.textBaseline='middle';g.fillText(watch?'扫码进大厅，填码点「观战」':'扫码进大厅，输入房间码',74,705,580);
      g.font='bold 94px Arial';g.fillText(code,708,712);
      set(c.toDataURL('image/png'),'png');
    };
    art.src=cover;
  }
  function show(invite=available()&&!game){
    const {code,url,data,copy}=message(invite);
    const canSend=native(data);
    const tabs=available()?'<div class="shareTabs"><button type="button" aria-pressed="'+!!code+'" data-mode-choice="room">'+(game?'邀请观战':'邀请进房')+'</button>'+
      '<button type="button" aria-pressed="'+!code+'" data-mode-choice="game">分享游戏</button></div>':'';
    openDialog(code?(game?'邀请观战':'邀请好友'):'分享游戏',tabs+
      '<img class="sharePoster" alt="恩人来了！2–6 人联机翻牌，扫码进大厅'+(code?'，房间码 '+code:'')+'" hidden>'+
      '<div class="shareCopy"></div><textarea readonly aria-label="手动复制内容" hidden></textarea>'+
      '<div class="sendRow">'+(canSend?'<button class="primary" data-send="native">系统分享</button>':'')+
        '<button class="'+(canSend?'secondary':'primary')+'" data-send="message">'+(code?'复制邀请':'复制介绍和链接')+'</button></div>'+
      '<div class="shareLinks"><button data-send="url">仅复制链接</button><a hidden>保存海报</a></div>'+
      '<p role="status" class="shareHint"></p>',false,'shareSheet');
    const find=q=>modal.querySelector(q),hint=find('.shareHint'),field=find('textarea');
    modal.dataset.shareCode=code;
    find('.shareCopy').textContent=copy;
    const target=code?'邀请':'介绍和链接';
    hint.textContent=(canSend?'可从系统菜单选择应用，也可':'')+'复制'+target+'，粘贴到微信群或 QQ 群。'+
      (window.gameMedia?.poster?'手机可长按海报保存。':'');
    poster(find('.sharePoster'),find('a'),code);
    for(const tab of modal.querySelectorAll('[data-mode-choice]')){
      tab.onclick=()=>show(tab.dataset.modeChoice==='room');
    }
    for(const button of modal.querySelectorAll('[data-send]')){
      button.onclick=async()=>{
        if(code&&(!available()||room.code!==code)){show(false);return}
        field.hidden=true;
        const op=button.dataset.send;
        if(op==='native'){
          try{await navigator.share(data)}
          catch(err){
            if(err.name!=='AbortError')hint.textContent='系统分享不可用，请复制'+target+'后粘贴到群聊。';
          }
          return;
        }
        const value=op==='url'?url:copy;
        try{
          await navigator.clipboard.writeText(value);
          hint.textContent='已复制'+(op==='url'?'链接':target)+'，去微信或 QQ 粘贴给朋友吧。';
        }catch{
          field.value=value;field.hidden=false;field.focus();field.select();
          field.setSelectionRange(0,value.length);
          hint.textContent='请长按选中内容复制，电脑上可按 Ctrl+C。';
        }
      };
    }
  }
  function refresh(){
    if(modal.open&&modal.classList.contains('shareSheet')&&modal.dataset.shareCode&&!available())show(false);
  }
  $('shareGame').onclick=()=>show();
  return {refresh};
})();
