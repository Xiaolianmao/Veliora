const fs=require('node:fs'),assert=require('node:assert/strict'),vm=require('node:vm'),cp=require('node:child_process');
for(const file of fs.readdirSync('js').filter(x=>x.endsWith('.js')))cp.execFileSync(process.execPath,['--check','js/'+file]);
const tv=fs.readFileSync('js/tv-remote.js','utf8'), html=fs.readFileSync('index.html','utf8'),mobile=fs.readFileSync('mobile-config.html','utf8');
for(const h of ['index.html','mobile-config.html','player.html']){const src=fs.readFileSync(h,'utf8');for(const m of src.matchAll(/<script\b[^>]*>([\s\S]*?)<\/script>/gi)){if(m[1].trim())new vm.Script(m[1]);}}
const extract=(a,b)=>tv.slice(tv.indexOf(a),tv.indexOf(b,tv.indexOf(a)));
const context=vm.createContext({localStorage:{getItem:()=> 'false'}});
vm.runInContext(extract('function parseLiveList(text)','function renderLiveChannels()')+'\n'+extract('function applyYellowFilter(list)','// 复用主项目 searchByAPIAndKeyWord'),context);
const list=vm.runInContext('parseLiveList('+JSON.stringify('#EXTM3U\n#EXTINF:-1 group-title="央视",CCTV-1\nhttps://example.com/cctv.m3u8\n湖南卫视,https://example.com/hn.m3u8\n#EXTINF:-1,坏地址\nfile:///tmp/a')+')',context);
assert.equal(list.length,2);assert.equal(list[0].name,'CCTV-1');assert.equal(vm.runInContext('liveCategory({name:"CCTV-1",group:""})',context),'央视');assert.equal(vm.runInContext('liveCategory({name:"湖南卫视",group:""})',context),'卫视');
assert.equal(vm.runInContext('applyYellowFilter([{vod_id:1,vod_name:"范明明直播"},{vod_id:2,vod_name:"电影"}]).length',context),1);
assert.match(html,/data-nav="live"/);assert.match(html,/>光屿</);assert.match(tv,/heroInfo'\)\.onclick = \(\) => showMovieInfo/);assert.doesNotMatch(tv,/chipBtn\('添加自定义源'/);assert.match(mobile,/id="batchAdd"/);assert.match(mobile,/id="liveTab"/);assert.match(tv,/if \(horizontal && \(overlap <= 0/);
console.log('PASS: JS syntax, inline scripts, M3U parsing, CCTV and satellite grouping, promotional item filter, branding, live route, mobile batch input, information button, directional constraints.');
assert.match(html, /class="tv-logo"><img src="image\/logo\.png"[^>]*><span>光屿<\/span>/);
const css=fs.readFileSync('css/tv.css','utf8');assert.match(css,/\.tv-logo img\s*\{\s*display:\s*block/);assert.ok(fs.statSync('image/logo.png').size>0);console.log('PASS: original logo image is visible next to Chinese brand name');
