'use strict';

const profile = '0000024c6c636d73044000006d6e74725247422058595a2007ea000c000c0005002b0001616373704150504c0000000000000000000000000000000000000000000000000000f6d6000100000000d32d6c636d7300000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000b64657363000001080000003663707274000001400000004c777470740000018c0000001463686164000001a00000002c7258595a000001cc000000146258595a000001e0000000146758595a000001f4000000147254524300000208000000206754524300000208000000206254524300000208000000206368726d00000228000000246d6c756300000000000000010000000c656e55530000001a0000001c00730052004700420020006200750069006c0074002d0069006e00006d6c756300000000000000010000000c656e5553000000300000001c004e006f00200063006f0070007900720069006700680074002c002000750073006500200066007200650065006c007958595a20000000000000f6d6000100000000d32d736633320000000000010c42000005defffff325000007930000fd90fffffba1fffffda2000003dc0000c06e58595a200000000000006fa0000038f50000039058595a20000000000000249f00000f840000b6c358595a2000000000000062970000b787000018d9706172610000000000030000000266660000f2a700000d59000013d000000a5b6368726d00000000000300000000a3d70000547b00004ccd0000999a0000266600000f5c';

function pdfFor({width,length,hex,unit,scale}) {
  const point = mm => (mm * 72 / 25.4 / unit / scale).toFixed(7);
  const w = point(width), h = point(length);
  const size = '0 0 ' + w + ' ' + h;
  const rgb = hex.match(/../g).map(channel=>(parseInt(channel,16)/255).toFixed(8)).join(' ');
  const paint = '/CS0 cs\n' + rgb + ' scn\n' + size + ' re f\n';
  const objects = [
    '<< /Type /Catalog /Pages 2 0 R >>',
    '<< /Type /Pages /Kids [3 0 R] /Count 1 >>',
    '<< /Type /Page /Parent 2 0 R /MediaBox [' + size + '] /UserUnit ' + unit +
      ' /Resources << /ColorSpace << /CS0 [/ICCBased 5 0 R] >> >> /Contents 4 0 R >>',
    '<< /Length ' + paint.length + ' >>\nstream\n' + paint + 'endstream',
    '<< /N 3 /Alternate /DeviceRGB /Filter /ASCIIHexDecode /Length ' + (profile.length+1) +
      ' >>\nstream\n' + profile + '>\nendstream'
  ];
  let body = '%PDF-1.6\n';
  const offsets = objects.map((object,i)=>{
    const offset = body.length;
    body += (i+1) + ' 0 obj\n' + object + '\nendobj\n';
    return offset;
  });
  const xref = body.length;
  body += 'xref\n0 ' + (objects.length+1) + '\n0000000000 65535 f \n';
  for (const offset of offsets) body += String(offset).padStart(10,'0') + ' 00000 n \n';
  return body + 'trailer\n<< /Size 6 /Root 1 0 R >>\nstartxref\n' + xref + '\n%%EOF\n';
}

module.exports = { pdfFor };
