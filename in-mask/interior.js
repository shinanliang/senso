(()=>{'use strict';
const icons={headphones:'<path d="M4 14v-3a8 8 0 0 1 16 0v3"/><rect x="3" y="12" width="4" height="8" rx="2"/><rect x="17" y="12" width="4" height="8" rx="2"/>',thermometer:'<path d="M9 14V5a3 3 0 0 1 6 0v9a5 5 0 1 1-6 0Z"/><path d="M12 8v10"/>',forehead:'<path d="M5 19v-7a7 7 0 0 1 14 0v7M5 10q7-4 14 0"/><path d="M8 7h8"/>',eye:'<path d="M2 12s4-6 10-6 10 6 10 6-4 6-10 6S2 12 2 12Z"/><circle cx="12" cy="12" r="2.5"/>',shield:'<path d="m12 2 8 3v6c0 5-8 11-8 11S4 16 4 11V5Z"/><path d="M12 5v13M12 5l5 2v4c0 3-5 7-5 7"/>',power:'<path d="M12 2v10M6 5a9 9 0 1 0 12 0"/>',cycle:'<path d="M20 7a9 9 0 0 0-15-2L2 8m0-5v5h5M4 17a9 9 0 0 0 15 2l3-3m0 5v-5h-5"/>',display:'<rect x="3" y="4" width="18" height="13" rx="4"/><path d="M8 21h8m-4-4v4"/>',play:'<path d="m8 5 11 7-11 7Z"/>',stop:'<rect x="6" y="6" width="12" height="12" rx="2"/>',restart:'<path d="M3 10a9 9 0 1 1 2 8M3 3v7h7"/>',bluetooth:'<path d="m7 7 10 10-5 4V3l5 4L7 17"/>',check:'<path d="m5 12 4 4L19 6"/>',back:'<path d="m10 5-7 7 7 7M3 12h18"/>',sun:'<circle cx="12" cy="12" r="4"/><path d="M12 2v2m0 16v2M2 12h2m16 0h2M5 5l1 1m12 12 1 1M5 19l1-1M18 6l1-1"/>',moon:'<path d="M20 14A9 9 0 0 1 10 3a9 9 0 1 0 10 11Z"/>'};
const svg=name=>`<svg viewBox="0 0 24 24" aria-hidden="true">${icons[name]||icons.display}</svg>`;
document.querySelectorAll('[data-icon]').forEach(n=>n.innerHTML=svg(n.dataset.icon));
const $=id=>document.getElementById(id),categories=['temperature','volume','shield'],names={temperature:'Temperature',volume:'Volume',shield:'Light shield'},modeNames={immersive:'Immersive · full-field calming scenery',dark:'Dark · no visual stimulation',passthrough:'Passthrough · surroundings with a calming window'};
function initialState(){return {mode:'immersive',category:'temperature',volume:30,forehead:26,eye:26,shield:80,awake:false,powered:false,phase:'ready',angle:0};}
let state=initialState();let hudTimer=null,messageTimer=null,holdTimer=null,clickTimer=null,held=false,dragged=false,dragY=null,dragTotal=0,startKeyDown=false;
function announce(text){$('announcement').textContent=text;}
function clearFeedback(){clearTimeout(hudTimer);clearTimeout(messageTimer);$('hud').classList.remove('visible');$('hud').setAttribute('aria-hidden','true');$('message').classList.remove('visible');}
function showHud(){if(!state.awake||!state.powered)return;clearFeedback();$('hud').classList.add('visible');$('hud').setAttribute('aria-hidden','false');hudTimer=setTimeout(()=>{$('hud').classList.remove('visible');$('hud').setAttribute('aria-hidden','true')},2200);}
function notice(text,icon='check'){announce(text);if(!state.awake||!state.powered)return;clearFeedback();$('message').innerHTML=svg(icon)+`<span>${text}</span>`;$('message').classList.add('visible');messageTimer=setTimeout(()=>$('message').classList.remove('visible'),1800);}
function render(){const view=$('viewport');view.dataset.mode=state.mode;view.dataset.awake=String(state.awake&&state.powered);view.dataset.playing=String(state.phase==='running'&&state.awake&&state.powered);view.style.setProperty('--ambient',String(1-state.shield*.003));$('volume').textContent=state.volume;$('forehead').textContent=state.forehead+'°C';$('eye').textContent=state.eye+'°C';$('shield').textContent=state.shield;$('selected-label').textContent=names[state.category];$('knob-icon').innerHTML=svg(state.category==='temperature'?'thermometer':state.category==='volume'?'headphones':'shield');$('knob-tick').style.setProperty('--angle',state.angle+'deg');$('device-state').textContent=state.powered?{ready:'Ready',running:'Break running',stopped:'Stopped'}[state.phase]:'Powered off';$('screen-state').textContent=state.powered?(state.awake?'Awake':'Asleep'):'Off';$('view-label').textContent=!state.powered?'Mask is off · hold Start for 1 second':modeNames[state.mode];document.querySelectorAll('.mode-tabs button').forEach(b=>{b.disabled=!state.powered;b.setAttribute('aria-pressed',String(state.powered&&b.dataset.mode===state.mode));});document.querySelectorAll('.hud-cell').forEach(c=>c.classList.toggle('selected',c.dataset.category===state.category));}
function setMode(mode){if(!Object.hasOwn(modeNames,mode)||!state.powered)return;state.awake=true;state.mode=mode;render();notice(mode==='dark'?'Dark mode':mode==='passthrough'?'Passthrough mode':'Immersive mode','display');}
function resetScene(){document.querySelectorAll('.scene').forEach(scene=>{if(typeof scene.getAnimations==='function')scene.getAnimations().forEach(a=>a.currentTime=0)});}
function startStop(){if(!state.powered){announce('Hold Start for 1 second to power on.');return;}state.phase=state.phase==='running'?'stopped':'running';render();if(state.phase==='running')resetScene();notice(state.phase==='running'?'Break started':'Break stopped',state.phase==='running'?'play':'stop');}
function powerOn(){if(state.powered)return;state.powered=true;state.awake=true;state.phase='ready';state.category='temperature';state.mode='immersive';clearFeedback();render();resetScene();notice('Mask ready','power');}
function beginStartHold(){held=false;clearTimeout(holdTimer);$('button1').classList.add('holding');holdTimer=setTimeout(()=>{held=true;$('button1').classList.remove('holding');clearTimeout(clickTimer);clickTimer=null;if(state.powered)requestAction('CMD_POWER_OFF',powerOff,'PWR_OFF');else requestAction('CMD_POWER_ON',powerOn,'PWR_ON');},1000);}
function endStartHold(){clearTimeout(holdTimer);$('button1').classList.remove('holding');}
function restart(){if(!state.powered)return;state.phase='running';state.awake=true;render();resetScene();notice('Break restarted','restart');}
function choose(){showHud();}
function switchCategory(){if(!state.powered)return;state.category=categories[(categories.indexOf(state.category)+1)%3];render();showHud();announce('Adjust '+names[state.category]);}
function turn(delta){if(!state.powered)return;delta=Math.sign(delta);if(!delta)return;state.angle+=delta*13;if(state.category==='temperature'){const lower=Math.min(state.forehead,state.eye),upper=Math.max(state.forehead,state.eye);if((delta>0&&upper<35)||(delta<0&&lower>20)){state.forehead+=delta;state.eye+=delta;}}else if(state.category==='volume')state.volume=Math.max(0,Math.min(100,state.volume+delta*5));else state.shield=Math.max(0,Math.min(100,state.shield+delta*5));render();showHud();announce(state.category==='temperature'?`Forehead ${state.forehead} degrees; eye area ${state.eye} degrees`:names[state.category]+' '+state[state.category]+' percent');}
function cycleMode(){if(!state.powered){announce('Mask is powered off. Hold Start for 1 second first.');return;}const modes=['immersive','dark','passthrough'];setMode(modes[(modes.indexOf(state.mode)+1)%modes.length]);}
function reset(){for(const timer of [hudTimer,messageTimer,clickTimer,holdTimer])clearTimeout(timer);clickTimer=null;held=false;dragged=false;dragY=null;startKeyDown=false;$('button1').classList.remove('holding');state=initialState();clearFeedback();render();announce('Hold Start for 1 second to power on.');}
function powerOff(){if(!state.powered)return;state.powered=false;state.awake=false;state.phase='ready';clearFeedback();render();announce('Mask powered off. Hold Start for 1 second to turn on.');}
function hardwareEvent(event){
  if(event==='PWR_ON')powerOn();
  else if(event==='PWR_OFF')powerOff();
  else if(event==='START'){if(state.phase!=='running')startStop()}
  else if(event==='STOP'){if(state.phase==='running')startStop()}
  else if(event==='RESTART')restart();
  else if(['MODE_T','MODE_V','MODE_L'].includes(event)){
    const next={MODE_T:'temperature',MODE_V:'volume',MODE_L:'shield'}[event];
    if(state.powered){state.category=next;render();showHud();announce('Adjust '+names[next]);}
  }
  else if(event.startsWith('DISPLAY_')){
    const mode=event.slice(8).toLowerCase();if(!Object.hasOwn(modeNames,mode))return false;setMode(mode);
  }
  else if(event==='TURN_CW'||event==='TURN_CCW'){
    if(!state.powered)return false;
    turn(event==='TURN_CW'?1:-1);
  }
  else if(event==='KNOB_PRESS')choose();
  else return false;
  return true;
}
function hardwareSnapshot(fields){
  if(fields.length!==11)return;
  state.powered=fields[1]==='ON';state.awake=state.powered;
  state.phase=({READY:'ready',RUNNING:'running',STOPPED:'stopped'})[fields[2]]||'ready';
  state.category=({T:'temperature',V:'volume',L:'shield'})[fields[3]]||'temperature';
  state.mode=fields[4].replace('DISPLAY_','').toLowerCase();
  if(!Object.hasOwn(modeNames,state.mode))state.mode='immersive';
  for(const [key,index] of [['forehead',5],['volume',6],['shield',7]]){
    const value=Number(fields[index]);if(Number.isFinite(value))state[key]=value;
  }
  state.eye=state.forehead;
  render();
}
function requestAction(command,fallback,event){
  if(!state.powered&&command!=='CMD_POWER_ON'){fallback();return;}
  const bridge=typeof window==='undefined'?null:window.StillMaskBridge;
  if(bridge?.connected){bridge.send(command).catch(console.warn);return;}
  fallback();
  if(bridge&&event)bridge.localEvent(typeof event==='function'?event():event);
}
function registerPowerTap(){
  if(held){held=false;return;}
  if(!state.powered)return;
  if(clickTimer!==null){
    clearTimeout(clickTimer);
    clickTimer=null;
    requestAction('CMD_RESTART',restart,'RESTART');
    return;
  }
  clickTimer=setTimeout(()=>{
    clickTimer=null;
    startButtonPress();
  },260);
}
function startButtonPress(){
  const event=()=>state.phase==='running'?'START':'STOP';
  requestAction('CMD_TOGGLE_RUN',startStop,event);
}
function knobAction(){
  const event='KNOB_PRESS';
  requestAction('CMD_KNOB_PRESS',choose,event);
}
if(typeof window!=='undefined')window.StillMaskController={dispatch:hardwareEvent,snapshot:hardwareSnapshot,getState:()=>state};
document.querySelectorAll('.mode-tabs button').forEach(b=>b.addEventListener('click',()=>requestAction('CMD_DISPLAY_'+b.dataset.mode.toUpperCase(),()=>setMode(b.dataset.mode),'DISPLAY_'+b.dataset.mode.toUpperCase())));
$('button1').addEventListener('pointerdown',beginStartHold);for(const event of ['pointerup','pointercancel','pointerleave'])$('button1').addEventListener(event,endStartHold);$('button1').addEventListener('click',registerPowerTap);$('button2').addEventListener('click',()=>requestAction('CMD_CYCLE_CATEGORY',switchCategory,()=>({temperature:'MODE_T',volume:'MODE_V',shield:'MODE_L'})[state.category]));$('button4').addEventListener('click',()=>requestAction('CMD_CYCLE_DISPLAY',cycleMode,()=> 'DISPLAY_'+state.mode.toUpperCase()));$('increase').addEventListener('click',()=>requestAction('CMD_TURN_CW',()=>turn(1),'TURN_CW'));$('decrease').addEventListener('click',()=>requestAction('CMD_TURN_CCW',()=>turn(-1),'TURN_CCW'));$('knob').addEventListener('click',()=>{if(dragged){dragged=false;return;}knobAction()});$('knob').addEventListener('wheel',e=>{e.preventDefault();requestAction(e.deltaY>0?'CMD_TURN_CW':'CMD_TURN_CCW',()=>turn(e.deltaY>0?1:-1),e.deltaY>0?'TURN_CW':'TURN_CCW')},{passive:false});$('knob').addEventListener('pointerdown',e=>{dragY=e.clientY;dragTotal=0;dragged=false;$('knob').setPointerCapture(e.pointerId)});$('knob').addEventListener('pointermove',e=>{if(dragY===null)return;const delta=e.clientY-dragY;dragTotal+=delta;dragY=e.clientY;if(Math.abs(dragTotal)>=8){dragged=true;requestAction(dragTotal>0?'CMD_TURN_CW':'CMD_TURN_CCW',()=>turn(dragTotal>0?1:-1),dragTotal>0?'TURN_CW':'TURN_CCW');dragTotal=0}});for(const event of ['pointerup','pointercancel'])$('knob').addEventListener(event,()=>{dragY=null});$('reset').addEventListener('click',()=>{reset();if(typeof window!=='undefined'&&window.StillMaskBridge?.connected)window.StillMaskBridge.send('CMD_STATUS').catch(console.warn)});
document.addEventListener('keydown',e=>{if(e.ctrlKey||e.metaKey||e.altKey)return;if(['ArrowLeft','ArrowRight','ArrowUp','ArrowDown'].includes(e.key))e.preventDefault();if(e.key==='1'||([' ','Enter'].includes(e.key)&&e.target?.id==='button1')){e.preventDefault();if(!e.repeat&&!startKeyDown){startKeyDown=true;beginStartHold();}}else if(e.key==='2')requestAction('CMD_CYCLE_CATEGORY',switchCategory,()=>({temperature:'MODE_T',volume:'MODE_V',shield:'MODE_L'})[state.category]);else if(e.key==='3')knobAction();else if(e.key==='4')requestAction('CMD_CYCLE_DISPLAY',cycleMode,()=> 'DISPLAY_'+state.mode.toUpperCase());else if(['ArrowRight','ArrowDown'].includes(e.key))requestAction('CMD_TURN_CW',()=>turn(1),'TURN_CW');else if(['ArrowLeft','ArrowUp'].includes(e.key))requestAction('CMD_TURN_CCW',()=>turn(-1),'TURN_CCW');else if(e.key.toLowerCase()==='r')requestAction('CMD_RESTART',restart,'RESTART');});
document.addEventListener('keyup',e=>{if((e.key==='1'||([' ','Enter'].includes(e.key)&&e.target?.id==='button1'))&&startKeyDown){e.preventDefault();startKeyDown=false;endStartHold();registerPowerTap();}});
render();announce('Hold Start for 1 second to power on.');
})();
