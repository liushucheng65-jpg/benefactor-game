'use strict';
const {spawn}=require('node:child_process'),fs=require('node:fs');
const {once}=require('node:events');
const {canvas,init}=require('./stage.cjs'),{draw}=require('./scenes.cjs');
const {createCanvas}=require('@napi-rs/canvas');
const dir='tmp/trailer/',target='release/恩人来了-B站宣传片.mp4';
async function movie(){
  const fps=30;
  const ff=spawn(process.env.FFMPEG||'ffmpeg',['-y','-hide_banner','-loglevel','error',
    '-f','rawvideo','-pix_fmt','rgba','-video_size','1920x1080','-framerate',String(fps),'-i','pipe:0',
    '-i',dir+'mix.wav','-vf','scale=out_color_matrix=bt709:out_range=tv,format=yuv420p',
    '-c:v','libx264','-preset','veryfast','-crf','16','-threads','8','-g','60','-colorspace','bt709','-color_primaries','bt709','-color_trc','bt709',
    '-c:a','aac','-b:a','256k','-ar','48000','-movflags','+faststart','-metadata','title=恩人来了！',dir+'final.mp4'],
    {stdio:['pipe','ignore','inherit'],windowsHide:true});
  const result=once(ff,'exit');
  for(let i=0;i<72*fps;i++){
    draw(i/fps);
    if(!ff.stdin.write(canvas.data()))await once(ff.stdin,'drain');
    if(i%180===0)console.log('已输出',i/fps,'秒',new Date().toISOString());
  }
  ff.stdin.end();
  const [code]=await result;if(code!==0)throw Error('ffmpeg '+code);
  fs.copyFileSync(dir+'final.mp4',target);
  console.log('完成',target,fs.statSync(target).size);
}
(async()=>{
  await init();
  if(process.argv.includes('--preview')){
    const times=[.51,1.53,2.44,4.94,10.99,15.4,18.7,21.2,23,25.5,26.46,30.4,33.45,34.28,36.51,40.67,44.78,48.24,50.58,52.78,54.82,58.5,61.49,63.4,65.84,69.53];
    for(let j=0;j<times.length;j+=12){
      const sheet=createCanvas(1536,Math.ceil(Math.min(times.length-j,12)/3)*288),c=sheet.getContext('2d');
      for(let i=0;i<12&&j+i<times.length;i++){
        draw(times[j+i]);
        c.drawImage(canvas,i%3*512,Math.floor(i/3)*288,512,288);
      }
      sheet.savePng(dir+'check'+Math.floor(j/12)+'.png');
    }
  }else await movie()
})().catch(e=>{console.error(e);process.exit(1)});
