const fs=require('fs'),vm=require('vm'),path=require('path'),assert=require('assert');
const base=path.join(__dirname);
// đúng thứ tự <script> trong phim.html, thêm ve_phang như bundle /am/all.js
const files=['nguoi3d.js','mat.js','canh.js','phong.js','phongtro.js','nha.js','dien.js','vai.js','quanmi.js','do_vat.js','kho.js','canh_duhoc.js','canh_cotich.js','canh_cu.js','canh_them.js','cam_tay.js','khuon.js','cam_tay2.js','canh_khuon.js','hinh_do.js','dien_vien.js','may.js','ghep_vai.js','ve_them.js','ve_phang.js'];
const code=files.map(f=>fs.readFileSync(path.join(base,f),'utf8')).join('\n;\n');
const sandbox={console,setTimeout,clearTimeout,document:{fonts:{load:()=>Promise.resolve()},createElement:()=>({getContext:()=>({}),toDataURL:()=>'',style:{}}),body:{append(){}}},navigator:{}};
vm.createContext(sandbox);
vm.runInContext(code+'\n;globalThis.__docKB=docKB;',sandbox,{filename:'bundle.js'});
const file=process.argv[2]||path.join(__dirname,'..','KICH_BAN_NGUOI_SHIPPER.txt');
const kb=sandbox.__docKB(fs.readFileSync(file,'utf8'));
assert.strictEqual(kb.bao.length,0,'docKB báo lỗi/không nhận:\n'+kb.bao.join('\n'));
assert.strictEqual(kb.thieu.length,0,'còn thiếu cảnh/vật: '+kb.thieu.map(x=>x.ten).join(','));
assert.ok(kb.canh.every(c=>c.muc.length>0),'có cảnh trống');
const max=(kb.canh.flatMap(c=>c.muc)).reduce((a,m)=>Math.max(a,(m.nguoi||[]).length),0);
assert.ok(max<=3,'quá 3 người trong một khung: '+max);
console.log('OK:',path.basename(file),'| ke:',kb.ke,'| nhac:',(kb.nhac&&kb.nhac.id)||kb.nhac,'| so doan:',kb.doan.length,'| vai:',Object.keys(kb.vai).join(','));
