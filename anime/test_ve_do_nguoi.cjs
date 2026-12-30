const fs=require('fs'),vm=require('vm'),path=require('path'),assert=require('assert');
const base=path.join(__dirname);
// đúng bundle /am/all.js (25 tệp)
const files=['nguoi3d.js','mat.js','canh.js','phong.js','phongtro.js','nha.js','dien.js','vai.js','quanmi.js','do_vat.js','kho.js','canh_duhoc.js','canh_cotich.js','canh_cu.js','canh_them.js','cam_tay.js','khuon.js','cam_tay2.js','canh_khuon.js','hinh_do.js','dien_vien.js','may.js','ghep_vai.js','ve_them.js','ve_phang.js'];
const code=files.map(f=>fs.readFileSync(path.join(base,f),'utf8')).join('\n;\n');
const sandbox={console,setTimeout,document:{fonts:{load:()=>Promise.resolve()},createElement:()=>({getContext:()=>({}),toDataURL:()=>'',style:{}}),body:{append(){}}},navigator:{}};
vm.createContext(sandbox);
vm.runInContext(code+'\n;globalThis.__d=docKB;globalThis.__V=()=>VAI;globalThis.__T=()=>VAT;globalThis.__K=()=>KHO;globalThis.__m=veMau;',sandbox,{filename:'bundle.js'});
// kịch bản dùng 2 nhân vật + 3 đồ vật + 1 cảnh CHƯA TỒN tại, tất cả từ khối VẼ
const script=`TÊN: Tô phở đêm
KIỂU: một người kể
NHẠC: tram_lang
VAI: Tôi = nam đi làm thêm
NGƯỜI KỂ: Tôi

VẼ NGƯỜI: cô bán phở = cô hàng xóm, áo bà ba trắng, tạp dề #7a4a2c, tóc búi đen
VẼ NGƯỜI: chú bảo vệ = bảo vệ, sơ mi xanh dương, mũ kê pi xanh đậm, quần xanh đậm, đeo kính

VẼ ĐỒ: tô phở | khuôn: bát | màu: #f4f0e6 #e2564a
VẼ ĐỒ: hộp sữa | khuôn: hộp | màu: #ffffff #4fa3d8 | chữ: "SỮA"
VẼ ĐỒ: thẻ học sinh | khuôn: thẻ | màu: #4fa3d8 #ffd35a | chữ: "HỌC SINH"

VẼ CẢNH: góc bàn phở | trong nhà | đêm | sàn #a8683a gỗ đặt
đồ "tô phở" 120 380
đồ "hộp sữa" -80 420

CẢNH: góc bàn phở
KỂ: Buổi tối, tôi ngồi ăn tô phở nóng hổi ở góc bàn quen. | Tôi (bình thường, ngồi)
KỂ: Cô bán phở múc thêm nước lèo, nói: "Uống đi kẻo lạnh." | Cô bán phở (vui, mời)
KẾT: Tối nào cũng có một góc bàn chờ tôi quay lại.
`;
const kb=sandbox.__d(script);
const VAI=sandbox.__V(),VAT=sandbox.__T(),KHO=sandbox.__K();
assert.deepStrictEqual([...kb.bao],[],'docKB báo lỗi:\n'+kb.bao.join('\n'));
assert.deepStrictEqual([...kb.thieu],[],'docKB thiếu:\n'+JSON.stringify(kb.thieu));
const nguoi=kb.tuVe.filter(v=>v.loai==='nguoi'),do_=kb.tuVe.filter(v=>v.loai==='do'),canh=kb.tuVe.filter(v=>v.loai==='canh');
assert.strictEqual(nguoi.length,2,'phải tự tạo 2 nhân vật, thực tế: '+nguoi.length);
assert.strictEqual(do_.length,3,'phải tự tạo 3 đồ, thực tế: '+do_.length);
assert.strictEqual(canh.length,1,'phải tự tạo 1 cảnh, thực tế: '+canh.length);
for(const v of nguoi){const R=VAI[v.id];assert.ok(R&&R.tu,'nhân vật không nằm trong VAI: '+v.ten);assert.ok(R.ao&&R.toc_,'nhân vật thiếu áo/tóc: '+v.ten);}
{const bv=VAI[nguoi.find(v=>v.ten==='chú bảo vệ').id];assert.ok(bv.mu&&bv.mu.id==='kepi'&&!bv.nu,'bảo vệ phải đội mũ kê pi, là nam');
 const cbp=VAI[nguoi.find(v=>v.ten==='cô bán phở').id];assert.ok(cbp.tap&&!cbp.mu&&cbp.nu,'cô bán phở: có tạp dề, không đội mũ, là nữ');}
for(const v of do_){const D=VAT[v.id];assert.ok(D&&D.tu&&typeof D.ve==='function','đồ không nằm trong VAT hoặc thiếu ve: '+v.ten);}
const sc=KHO[canh[0].id];assert.ok(sc&&sc.tu&&sc.dung&&sc.anh,'cảnh không dựng được hình: '+canh[0].ten);
assert.ok(String(kb.vai['Cô bán phở']||'').startsWith('tu_'),'vai trong kịch bản phải trỏ vào nhân vật tự ghép: '+kb.vai['Cô bán phở']);
assert.strictEqual(kb.canh[0].id,canh[0].id,'cảnh trong kịch bản phải chính là cảnh tự vẽ');
// AI bận thì veMau tự ghép mẫu chung cho tên chưa có
assert.ok(/khuôn: cốc/.test(sandbox.__m({loai:'do',ten:'chiếc ly'})),'veMau đồ phải đoán được khuôn cốc');
assert.ok(/^VẼ NGƯỜI: /.test(sandbox.__m({loai:'nguoi',ten:'cô lao công'})),'veMau người phải trả về khối VẼ NGƯỜI');
console.log('OK: 2 nhân vật ('+nguoi.map(v=>v.ten+'→'+v.id).join(', ')+')');
console.log('    3 đồ ('+do_.map(v=>v.ten+'→'+v.id).join(', ')+')');
console.log('    1 cảnh '+canh[0].ten+'→'+canh[0].id+' (có đặt 2 đồ bên trong), docKB sạch lỗi, veMau dự phòng OK');