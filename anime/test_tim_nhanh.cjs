// So khớp từ nhanh (coTu/khopTu/timCu/timNet/timVai) phải cho kết quả y hệt biểu thức gốc.
const fs=require('fs'),vm=require('vm'),path=require('path'),assert=require('assert');
const base=__dirname;
const files=['nguoi3d.js','mat.js','canh.js','phong.js','phongtro.js','nha.js','dien.js','vai.js','quanmi.js','do_vat.js','kho.js','canh_duhoc.js','canh_cotich.js','canh_cu.js','canh_them.js','cam_tay.js','khuon.js','cam_tay2.js','canh_khuon.js','hinh_do.js','dien_vien.js','may.js','ghep_vai.js','ve_them.js','ve_phang.js'];
const code=files.map(f=>fs.readFileSync(path.join(base,f),'utf8')).join('\n;\n');
const sb={console,performance,setTimeout,clearTimeout,document:{fonts:{load:()=>Promise.resolve()},createElement:()=>({getContext:()=>({}),toDataURL:()=>'',style:{}}),body:{append(){}}},navigator:{}};
vm.createContext(sb);
vm.runInContext(code+'\n;globalThis.__t={coTu,khopTu,khopVai,timCu,timNet,timVai,timNoi,timDo};',sb,{filename:'bundle.js'});
const t=sb.__t;
const esc=w=>w.replace(/[.*+?^${}()|[\]\\]/g,'\\$&');
const refCo=(s,w)=>new RegExp('(^|[^\\p{L}])'+esc(w)+'($|[^\\p{L}])','u').test(s);
const refSp=(s,w)=>new RegExp('(^|\\s)'+esc(w)+'($|\\s)').test(s);
const strs=['tôi đi làm về','đi làm','tôi đứng đó','phòng trọ, sáng','mẹ gọi điện','cô giáo cười','bàn cà phê','cây hoa','con mèo','bạn nam béo','đường phố','đèn lồng','ngoài trời','một người kể'];
const words=['đi','đứng','tôi','mẹ','gọi điện','cô giáo','bàn','cây','phòng trọ','con','bạn nam','đường phố','đèn','trời','người','a.b',''];
for(const s of strs)for(const w of words){
  if(w)assert.strictEqual(t.coTu(s,w),refCo(s,w),'coTu '+s+' | '+w);
  assert.strictEqual(t.khopTu(s,w),refSp(s,w),'khopTu '+s+' | '+w);
  assert.strictEqual(t.khopVai(s,w),refSp(s,w),'khopVai '+s+' | '+w);
}
assert.strictEqual(t.coTu('abc',''),false);
assert.strictEqual(t.timCu('gọi điện'),'gọi điện');
assert.strictEqual(t.timCu('không có gì'),null);
assert.strictEqual(t.timNet('bình thường'),'n');
assert.strictEqual(t.timNet('không có gì'),undefined);
assert.strictEqual(t.timVai('bạn nam'),'ban_nam');
assert.strictEqual(t.timNoi('phòng trọ').id,'phong_tro');
assert.strictEqual(t.timDo('cái bàn'),'ban');
console.log('OK: coTu/khopTu/timCu/timNet/timVai khớp biểu thức gốc');
