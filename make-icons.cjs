// Regenerate the supplied app icons with Node and @napi-rs/canvas.
const {createCanvas}=require('@napi-rs/canvas');
const fs=require('node:fs');
fs.mkdirSync('dist/icons',{recursive:true});
function draw(size,maskable){
 const canvas=createCanvas(size,size),c=canvas.getContext('2d');
 c.scale(size/512,size/512);
 const ink='#201e1b',paper='#fff1d1',gold='#e7ac55',green='#4d8059',bg='#181715';
 function box(x,y,w,h,r,fill){
  c.beginPath();c.roundRect(x,y,w,h,r);c.fillStyle=fill;c.fill()
 }
 function stroke(points,width,color){
  c.beginPath();for(const [x,y] of points)c.lineTo(x,y);
  c.lineWidth=width;c.strokeStyle=color;c.lineCap='round';c.lineJoin='round';c.stroke()
 }
 box(0,0,512,512,maskable?0:108,bg);
 if(!maskable){
  c.strokeStyle='#484239';c.lineWidth=5;c.stroke()
 }
 // All the ledger artwork, including the check, fits inside the Android safe circle.
 if(maskable){c.translate(256,256);c.scale(.78,.78);c.translate(-256,-256)}
 box(96,96,311,342,42,gold);
 box(102,92,303,326,39,ink);
 box(96,86,303,321,37,paper);
 box(96,86,48,321,[37,0,0,37],'#e7ac55');
 for(const x of [165,248,331]){
  box(x-21,59,42,80,21,ink);
  box(x-11,67,22,60,11,'#f7d698')
 }
 // Rupee sign drawn as paths so the output is independent of installed fonts.
 stroke([[202,180],[313,180]],22,ink);
 stroke([[202,224],[313,224]],19,ink);
 c.beginPath();c.moveTo(230,180);c.bezierCurveTo(307,180,307,268,230,268);
 c.lineTo(205,268);c.lineTo(275,339);c.strokeStyle=ink;c.lineWidth=23;c.stroke();
 box(274,270,182,182,91,bg);
 box(286,282,158,158,79,green);
 stroke([[325,361],[352,389],[406,332]],21,'#fff9e9');
 fs.writeFileSync('dist/icons/'+(maskable?'maskable':'icon')+'-'+size+'.png',canvas.toBuffer('image/png'))
}
draw(192,false);draw(512,false);draw(512,true)
