// Vẽ ảnh cảnh cho Kho hình ở luồng nền (OffscreenCanvas) để trang không đơ khi tải/cuộn.
self.document={createElement(tag){
 if(tag==='canvas')return new OffscreenCanvas(1,1);
 throw new Error('worker không có thẻ '+tag);
}};
if(typeof ImageData==='undefined'){
 const _gc=new OffscreenCanvas(1,1).getContext('2d');
 self.ImageData=class{constructor(data,w,h){const im=_gc.createImageData(w,h);if(data&&data.length)im.data.set(data);return im;}};
}
// Một số trình duyệt chưa có Path2D trong worker: tự ghi lệnh rồi vẽ lại bằng canvas 2D.
if(typeof Path2D==='undefined'&&self.OffscreenCanvasRenderingContext2D){
 self.Path2D=class{
  constructor(){this.lenh=[]}
  moveTo(...a){this.lenh.push(['moveTo',a])}
  lineTo(...a){this.lenh.push(['lineTo',a])}
  bezierCurveTo(...a){this.lenh.push(['bezierCurveTo',a])}
  quadraticCurveTo(...a){this.lenh.push(['quadraticCurveTo',a])}
  closePath(){this.lenh.push(['closePath',[]])}
  ellipse(...a){this.lenh.push(['ellipse',a])}
  arc(...a){this.lenh.push(['arc',a])}
  rect(...a){this.lenh.push(['rect',a])}
  roundRect(...a){this.lenh.push(['roundRect',a])}
 };
 const P=self.OffscreenCanvasRenderingContext2D.prototype;
 for(const m of ['fill','stroke','clip']){
  const goc=P[m];
  P[m]=function(p,...rest){
   if(p&&p.lenh){this.beginPath();for(const [ten,a] of p.lenh)this[ten](...a);return goc.call(this,...rest)}
   return goc.apply(this,arguments);
  };
 }
}
importScripts('/am/all.js');
let fontSanSang=Promise.resolve();
try{const ff=new FontFace('T','url(/kc/chu.ttf)');fontSanSang=ff.load().then(f=>{if(self.fonts&&self.fonts.add)self.fonts.add(f)}).catch(()=>{});}catch{}
let hang=[],dangChay=0;
async function chay(){
 if(dangChay)return;dangChay=1;
 await fontSanSang;
 while(hang.length){
  const m=hang.shift();
  try{
   const c=hinhCanh(m.id,m.w,m.h,{gio:m.gio||''});
   try{delete _HP['c'+m.id+m.w+m.h+(m.gio||'')]}catch{}   // ảnh bitmap đã giữ ở trang chính, khỏi giữ thêm canvas trong worker
   const o=new OffscreenCanvas(m.w,m.h),g=o.getContext('2d');
   g.drawImage(c,0,0,m.w,m.h);
   const bmp=o.transferToImageBitmap();
   self.postMessage({k:m.k,rid:m.rid,bmp},[bmp]);
  }catch(e){self.postMessage({k:m.k,rid:m.rid,loi:String(e&&e.message||e)});}
  await new Promise(r=>setTimeout(r,0));
 }
 dangChay=0;
}
self.onmessage=e=>{
 const m=e.data;if(!m)return;
 if(m.xoa){hang=[];return}
 hang.push(m);chay();
};
