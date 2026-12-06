(()=>{'use strict';
const $=id=>document.getElementById(id);
const controller=window.StillMaskController;
const soundFiles={
  PWR_ON:'开机-短促版.wav',PWR_OFF:'关机-短促版.wav',
  START:'开始-轻柔提示音.wav',STOP:'暂停-轻柔提示音.wav',RESTART:'开始-轻柔提示音.wav',
  MODE_T:'温度模式-柔暖慢入-1.6秒.wav',
  MODE_V:'音量调节模式-轻柔三音-加0.1秒静音.wav',
  MODE_L:'光线模式-柔光和音-1.3秒.wav',
  UP:'上行提示音-轻柔版.wav',DOWN:'下行提示音-轻柔版.wav',
  DISPLAY_IMMERSIVE:'屏幕开启提示音-舒缓版.wav',
  DISPLAY_DARK:'屏幕开启提示音-舒缓版.wav',
  DISPLAY_PASSTHROUGH:'屏幕开启提示音-舒缓版.wav',
  KNOB_PRESS:'屏幕开启提示音-舒缓版.wav'
};
let port=null,reader=null,readTask=null,closing=false,queue=Promise.resolve();
let audioContext=null,playing=null;
const cached=new Map();
function cueFor(event,state){
  if(event==='TURN_CW')return state.powered?'UP':null;
  if(event==='TURN_CCW')return state.powered?'DOWN':null;
  return event;
}
function load(name){
  if(!cached.has(name))cached.set(name,fetch('./sounds/' + encodeURIComponent(name))
    .then(r=>{if(!r.ok)throw Error('Sound not found: '+name);return r.arrayBuffer()})
    .then(data=>audioContext.decodeAudioData(data)));
  return cached.get(name);
}
function unlockSound(){
  if(!window.AudioContext&&!window.webkitAudioContext)return;
  if(!audioContext)audioContext=new (window.AudioContext||window.webkitAudioContext)();
  audioContext.resume().catch(console.warn);
  for(const name of new Set(Object.values(soundFiles)))load(name).catch(console.warn);
}
async function play(event){
  const key=cueFor(event,controller.getState());
  const name=soundFiles[key];
  if(!name||!audioContext)return;
  try{
    const buffer=await load(name);
    if(playing){try{playing.stop()}catch(_){}}
    playing=audioContext.createBufferSource();
    playing.buffer=buffer;playing.connect(audioContext.destination);playing.start();
  }catch(error){console.warn(error);$('serial-status').textContent='Audio unavailable: '+name;}
}
function report(event,source){
  const cue=cueFor(event,controller.getState());
  if(!cue)return;
  $('serial-event').textContent=source+': '+event+' → '+cue;
  play(event);
}
function receive(line){
  const event=line.trim();
  if(!event)return;
  if(event.startsWith('STATE|'))controller.snapshot(event.split('|'));
  else if(controller.dispatch(event))report(event,'Arduino');
}
async function read(portToRead){
  const decoder=new TextDecoder();let pending='';
  try{
    while(portToRead.readable&&!closing){
      reader=portToRead.readable.getReader();
      try{
        for(;;){
          const {value,done}=await reader.read();if(done)break;
          pending+=decoder.decode(value,{stream:true});
          const lines=pending.split(/\r?\n/);pending=lines.pop().slice(-256);
          for(const line of lines)receive(line);
        }
      }finally{reader.releaseLock();reader=null;}
      break;
    }
  }catch(error){if(!closing)$('serial-status').textContent='RedBoard disconnected: '+error.message;}
  finally{
    if(!closing&&port===portToRead){
      try{await portToRead.close()}catch(_){}
      port=null;$('serial-connect').textContent='Connect RedBoard';
    }
  }
}
function send(command){
  queue=queue.catch(()=>{}).then(async()=>{
    if(!port?.writable)throw Error('RedBoard is not connected');
    const writer=port.writable.getWriter();
    try{await writer.write(new TextEncoder().encode(command+'\n'))}
    finally{writer.releaseLock()}
  });
  return queue.catch(error=>{$('serial-status').textContent='Send failed: '+error.message;throw error});
}
async function disconnect(){
  if(!port)return;
  closing=true;
  if(reader)await reader.cancel().catch(()=>{});
  if(readTask)await readTask.catch(()=>{});
  await queue.catch(()=>{});
  await port.close().catch(()=>{});
  port=null;closing=false;
  $('serial-connect').textContent='Connect RedBoard';
  $('serial-status').textContent='Demo mode · physical buttons disconnected';
}
async function connect(){
  if(port){await disconnect();return}
  if(!('serial' in navigator)){
    $('serial-status').textContent='Open this page in desktop Chrome or Edge to use USB serial.';
    return;
  }
  unlockSound(); // Called from the click, before the serial permission prompt.
  try{
    const selected=await navigator.serial.requestPort();
    await selected.open({baudRate:9600});
    port=selected;closing=false;readTask=read(selected);
    $('serial-connect').textContent='Disconnect';
    $('serial-status').textContent='RedBoard connected · 9600 baud';
    setTimeout(()=>{if(port===selected)send('CMD_STATUS').catch(()=>{})},1800);
  }catch(error){if(error.name!=='NotFoundError')$('serial-status').textContent='Connection failed: '+error.message}
}
window.StillMaskBridge={
  get connected(){return !!port},
  send,
  localEvent(event){unlockSound();report(event,'UI demo')}
};
document.addEventListener('pointerdown',unlockSound,{once:true});
document.addEventListener('keydown',unlockSound,{once:true});
$('serial-connect').addEventListener('click',connect);
})();
