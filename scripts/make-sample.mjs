// Tạo file dữ liệu mẫu (hoàn toàn giả lập, giống chế độ "Xem dữ liệu mẫu") để chụp màn hình hoặc kiểm thử giao diện.
// node scripts/make-sample.mjs <file ra.json>
import { writeFileSync } from 'node:fs';
import { makeDemoData } from '../src/lib/demo.js';

const out = process.argv[2] || 'sample-data.json';
const d = makeDemoData();
delete d.meta.demo; // file mẫu nhập vào app như dữ liệu thường
writeFileSync(out, JSON.stringify(d, null, 2));
console.log('Đã tạo', out);
