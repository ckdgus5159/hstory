const fs = require('node:fs');
const crypto = require('node:crypto');
const assert = require('node:assert/strict');
// Manual landmarks in 320px exports. Waist widths are approximate, particularly lights.
const poses = {
 wait: [15,204,296,76,'7755c8021fc152f72dc6de345ac362980e5bf60da0790aeb9be2b11a0f33ae0e'],
 shield: [16,207,296,77,'b64574de80ae04f239dfefdbc0ec688acb911da478c03f73221a070090987659'],
 bell: [10,206,302,76,'e8695fb75d209884575b4404e2310414b5d564c7087a8ad580c4cb82b33ec748'],
 lights: [26,210,302,70,'171dabca269eb40898495b20e48ec806936d3998a36fbf604620c23e236e803b']
};
for (const [name,[top,chin,sole,width,hash]] of Object.entries(poses)) {
 const file = fs.readFileSync('dist/presets/'+name+'.webp');
 assert.equal(crypto.createHash('sha256').update(file).digest('hex'),hash,name+' 변경 후 비율 재측정 필요');
 const scale=180/(sole-top), head=(chin-top)*scale, waist=width*scale;
 assert(head>=118 && head<=131 && waist>=42 && waist<=51,name+' 비율 확인 필요');
 console.log(name, (head/1.8).toFixed(1)+'%',waist.toFixed(1));
}
