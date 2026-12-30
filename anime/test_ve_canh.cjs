const fs=require('fs'),vm=require('vm'),path=require('path'),assert=require('assert');
const base=path.join(__dirname);
const files=['nguoi3d.js','mat.js','canh.js','phong.js','phongtro.js','nha.js','dien.js','vai.js','quanmi.js','do_vat.js','kho.js','canh_duhoc.js','canh_cotich.js','canh_cu.js','canh_them.js','cam_tay.js','khuon.js','cam_tay2.js','canh_khuon.js','hinh_do.js','dien_vien.js','may.js','ghep_vai.js','ve_them.js','ve_phang.js'];
const code=files.map(f=>fs.readFileSync(path.join(base,f),'utf8')).join('\n;\n');
const sandbox={console,setTimeout,document:{fonts:{load:()=>Promise.resolve()},createElement:()=>({getContext:()=>({}),toDataURL:()=>'',style:{}}),body:{append(){}}},navigator:{}};
vm.createContext(sandbox);
vm.runInContext(code+'\n;globalThis.__d=docKB;globalThis.__K=()=>KHO;',sandbox,{filename:'bundle.js'});
// kịch bản dùng cảnh CHƯA TỒN tại, tự yêu cầu máy vẽ bằng khối VẼ CẢNH
const script=`TÊN: Thử vẽ cảnh
KIỂU: một người kể
NHẠC: tram_lang
VAI: Tôi = nam đi làm thêm
NGƯỜI KỂ: Tôi

VẼ CẢNH: ngõ nhỏ | ngoài trời | đêm | sàn #9a9a98 gạch
sau: cây, ghế đá
bên: bụi cây, cột đèn

CẢNH: ngõ nhỏ
KỂ: Tôi đi ngang con ngõ tối, chỉ có ánh đèn đường. | Tôi (buồn, đi)
KẾT: Xong.
`;
const khoTruoc=Object.keys(sandbox.__K()).length;
const kb=sandbox.__d(script);
const KHO=sandbox.__K();
const tu=Object.entries(KHO).filter(([,c])=>c.tu);
assert.strictEqual(tu.length,1,'phải tạo đúng 1 cảnh tự vẽ, thực tế: '+tu.length);
assert.deepStrictEqual([...kb.bao],[],'docKB báo lỗi:\n'+kb.bao.join('\n'));
assert.strictEqual(kb.canh[0].id,tu[0][0],'cảnh trong kịch bản phải chính là cảnh tự vẽ');
assert.ok(KHO[tu[0][0]].dung&&KHO[tu[0][0]].anh,'cảnh tự vẽ phải dựng được hình (anh+dung)');
console.log('OK: kịch bản tự tạo cảnh "',KHO[tu[0][0]].ten,'" (id '+tu[0][0]+') — '+khoTruoc+' cảnh có sẵn -> '+Object.keys(KHO).length+', docKB sạch lỗi, cảnh dựng được hình bằng hinhCanh');
