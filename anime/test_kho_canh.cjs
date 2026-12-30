const fs=require('fs'),vm=require('vm'),path=require('path'),assert=require('assert');
const base=path.join(__dirname);
// đúng bundle /am/all.js (25 tệp)
const files=['nguoi3d.js','mat.js','canh.js','phong.js','phongtro.js','nha.js','dien.js','vai.js','quanmi.js','do_vat.js','kho.js','canh_duhoc.js','canh_cotich.js','canh_cu.js','canh_them.js','cam_tay.js','khuon.js','cam_tay2.js','canh_khuon.js','hinh_do.js','dien_vien.js','may.js','ghep_vai.js','ve_them.js','ve_phang.js'];
const code=files.map(f=>fs.readFileSync(path.join(base,f),'utf8')).join('\n;\n');
const sandbox={console,setTimeout,document:{fonts:{load:()=>Promise.resolve()},createElement:()=>({getContext:()=>({}),toDataURL:()=>'',style:{}}),body:{append(){}}},navigator:{}};
vm.createContext(sandbox);
vm.runInContext(code+'\n;globalThis.__K=()=>KHO;globalThis.__t=()=>typeof hinhCanh;',sandbox,{filename:'bundle.js'});
const KHO=sandbox.__K();
// mọi cảnh trong kho phải vẽ được bằng hinhCanh: có dung hoặc luoi (anh là tuỳ chọn) + bundle có hinhCanh
assert.strictEqual(sandbox.__t(),'function','bundle thiếu hinhCanh');
const loai=[];
for(const [id,c] of Object.entries(KHO)){
 if(c.tu)continue;
 assert.ok(c.dung||c.luoi,'cảnh không render được bằng hinhCanh (thiếu dung+luoi): '+id+' — '+c.ten);
 loai.push(c.dung?'dung':c.luoi?'luoi':'?');
}
const web=path.join(__dirname,'..','web','src');
assert.ok(/K\.luoi\|\|K\.anh\|\|K\.dung/.test(fs.readFileSync(path.join(web,'anime_kho.html'),'utf8')),'trang Kho phải dùng hinhCanh cho cả cảnh chỉ có dung()');
// trang Kho vẽ cảnh ở worker nền, và bộ vẽ chỉ chạy sau khi màn hình tải tan hẳn
const worker=fs.readFileSync(path.join(base,'ve_kho_worker.js'),'utf8');
new vm.Script(worker,{filename:'ve_kho_worker.js'});
assert.ok(worker.includes("importScripts('/am/all.js')"),'worker phải nạp bộ vẽ');
const mh=fs.readFileSync(path.join(web,'man_hinh.html'),'utf8');
assert.ok(mh.includes('window.manHinhXong')&&mh.includes('xong()'),'man_hinh phải báo khi tan xong');
for(const f of ['anime.html','anime_kho.html']){
 const h=fs.readFileSync(path.join(web,f),'utf8');
 assert.ok(!h.includes('defer src=/am/all.js')&&h.includes("fetch('/am/all.js?v=2')")&&h.includes('window.manHinhXong'),f+' phải tải bộ vẽ sau màn hình tải');
}
console.log('OK:',Object.keys(KHO).filter(k=>!KHO[k].tu).length,'cảnh đều render được bằng hinhCanh ('+loai.filter(x=>x==='dung').length+' dung, '+loai.filter(x=>x==='luoi').length+' luoi)');
