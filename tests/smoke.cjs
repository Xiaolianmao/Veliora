const fs=require('node:fs'),assert=require('node:assert/strict'),vm=require('node:vm'),cp=require('node:child_process');
for(const file of fs.readdirSync('js').filter(x=>x.endsWith('.js')))cp.execFileSync(process.execPath,['--check','js/'+file]);
const tv=fs.readFileSync('js/tv-remote.js','utf8'), html=fs.readFileSync('index.html','utf8'),mobile=fs.readFileSync('mobile-config.html','utf8');
for(const h of ['index.html','mobile-config.html','player.html']){const src=fs.readFileSync(h,'utf8');for(const m of src.matchAll(/<script\b[^>]*>([\s\S]*?)<\/script>/gi)){if(m[1].trim())new vm.Script(m[1]);}}
const extract=(a,b)=>tv.slice(tv.indexOf(a),tv.indexOf(b,tv.indexOf(a)));
const context=vm.createContext({localStorage:{getItem:()=> 'false'}});
vm.runInContext(extract('function parseLiveList(text, baseUrl)','function renderLiveChannels()')+'\n'+extract('function applyYellowFilter(list)','// 复用主项目 searchByAPIAndKeyWord'),context);
const list=vm.runInContext('parseLiveList('+JSON.stringify('#EXTM3U\n#EXTINF:-1 group-title="央视",CCTV-1\nhttps://example.com/cctv.m3u8\n湖南卫视,https://example.com/hn.m3u8\n#EXTINF:-1,坏地址\nfile:///tmp/a')+')',context);
assert.equal(list.length,2);assert.equal(list[0].name,'CCTV-1');assert.equal(vm.runInContext('liveCategory({name:"CCTV-1",group:""})',context),'央视');assert.equal(vm.runInContext('liveCategory({name:"湖南卫视",group:""})',context),'卫视');
assert.equal(vm.runInContext('applyYellowFilter([{vod_id:1,vod_name:"范明明直播"},{vod_id:2,vod_name:"电影"}]).length',context),1);
assert.match(html,/data-nav="live"/);assert.match(html,/alt="光屿"/);assert.match(tv,/heroInfo'\)\.onclick = \(\) => showMovieInfo/);assert.doesNotMatch(tv,/chipBtn\('添加自定义源'/);assert.match(mobile,/id="batchAdd"/);assert.match(mobile,/id="liveTab"/);assert.match(tv,/if \(horizontal && \(overlap <= 0/);
console.log('PASS: JS syntax, inline scripts, M3U parsing, CCTV and satellite grouping, promotional item filter, branding, live route, mobile batch input, information button, directional constraints.');
assert.match(html, /class="tv-logo"><img src="image\/logo\.png"[^>]*><img class="tv-wordmark" src="image\/guangyu-wordmark\.svg" alt="光屿">/);
const css=fs.readFileSync('css/tv.css','utf8');assert.match(css,/\.tv-logo img\s*\{\s*display:\s*block/);assert.ok(fs.statSync('image/logo.png').size>0);console.log('PASS: original logo image is visible next to Chinese brand name');

assert.equal(vm.runInContext('liveCategory({name:"BBC News",group:""})',context),'海外');assert.equal(vm.runInContext('liveCategory({name:"凤凰中文",group:"港澳台"})',context),'海外');assert.equal(vm.runInContext('parseLiveList('+JSON.stringify('#EXTM3U\n#EXTINF:-1 tvg-logo="https://example.com/logo.png",BBC News\nhttps://example.com/live.m3u8')+')[0].logo',context),'https://example.com/logo.png');assert.match(html,/id="liveSourceChips"/);assert.match(html,/id="lanSourceChips"/);assert.match(tv,/显示更多频道/);console.log('PASS: overseas grouping, channel logo, separate source settings, progressive channel display');

assert.equal(vm.runInContext('liveCategory({name:"厦门综合",group:""})',context),'地方台');assert.equal(vm.runInContext('liveCategory({name:"TVB翡翠台",group:""})',context),'海外');assert.match(mobile,/drafts\[kind\]=batch.value/);assert.doesNotMatch(tv,/chipBtn\('添加直播源'/);assert.doesNotMatch(tv,/chipBtn\('添加点播源'/);assert.doesNotMatch(tv,/filters.appendChild\(chipBtn\('局域网配置'/);

assert.equal(vm.runInContext('logoName("ＢＢＣ News HD")',context),'bbcnews');
assert.equal(vm.runInContext('parseLiveList('+JSON.stringify('海外,#genre#\nBBC News,https://example.com/bbc.m3u8')+')[0].group',context),'海外');
assert.match(tv,/originalCategories/);console.log('PASS: TXT group parsing, normalized logo names, metadata category refresh');

assert.match(html,/id="srcActions"/);assert.match(html,/id="srcChips" hidden/);assert.ok(html.indexOf('id="liveSourceChips"')<html.indexOf('id="customChips"'));assert.ok(html.indexOf('id="customChips"')<html.indexOf('id="lanSourceChips"'));assert.match(tv,/chipBtn\('选择采集源'/);assert.doesNotMatch(tv.slice(tv.indexOf('function renderCustomChips'),tv.indexOf('function renderLiveSourceChips')),/删除源/);console.log('PASS: settings hierarchy and source-only rows');

assert.match(tv,/homeRecommendationsV2/);assert.match(tv,/i\+=4/);assert.match(tv,/generation===homeLoadGeneration/);assert.match(tv,/requestAnimationFrame\(\(\)=>setTimeout\(\(\)=>loadHome/);console.log('PASS: staged home rendering, cache and deferred startup');

assert.match(tv,/livePlaylistCacheV2/);assert.match(tv,/boundedMap\(sources,4/);assert.match(tv,/completed\+\+;schedulePublish\(\)/);console.log('PASS: cached and progressive live source loading');

assert.match(tv,/liveLimit=32/);assert.match(tv,/setTimeout\(publish,180\)/);console.log('PASS: bounded live card rendering');

assert.match(html,/id="discSort"/);assert.match(html,/id="discSummary"/);assert.match(tv,/focusGroup/);assert.match(tv,/aria-pressed/);console.log('PASS: structured discover filters');

assert.match(html,/class="disc-topline"/);assert.equal((html.match(/id="discSort"/g)||[]).length,1);console.log('PASS: wide TV filter grouping');

assert.match(html,/id="liveFilterPanel"/);assert.match(html,/id="discFilters" class="tv-filter-panel"/);console.log('PASS: shared TV filter layout');


assert.match(tv,/kb-clear/);assert.match(tv,/kb-search/);assert.match(tv,/kb-mode/);assert.match(fs.readFileSync('css/tv.css','utf8'),/#viewSearch #keyboard\{width:100%;max-width:none/);console.log('PASS: full-width search keyboard');

assert.match(tv,/const discoverCache=new Map/);assert.match(tv,/if \(!active\(\)\) return/);console.log('PASS: nonblocking discover and request generation');

assert.doesNotMatch(html,/id="discTags"/);assert.doesNotMatch(tv,/getElementById\('discTags'\)/);assert.match(tv,/const tagsParam = d\.form;/);console.log('PASS: discover without custom tag controls');

assert.match(tv,/mobile-config\.html\?mode=web/);assert.match(fs.readFileSync('mobile-config.html','utf8'),/localStorage\.setItem\("customAPIs"/);console.log('PASS: browser source manager routing');

assert.match(tv,/function canFocus\(el\)/);assert.match(tv,/if\(!?e\.repeat|if \(!e\.repeat/);assert.match(tv,/current!==entryFocus/);console.log('PASS: remote focus scope and repeat protection');

assert.doesNotMatch(tv,/\.slice\(0,10\)/);assert.doesNotMatch(fs.readFileSync('mobile-config.html','utf8'),/function limit\(/);assert.doesNotMatch(fs.readFileSync('android/app/src/main/java/org/veliora/television/LocalConfigServer.kt','utf8'),/sources\.length\(\) > 60|liveCount > 10/);console.log('PASS: no fixed source count caps');

assert.match(tv,/function goBack\(\) \{\s*if \(state.view === 'detail'\) \{ if \(!popView\(\)\) showView\('home'\); return; \}\s*confirmExit\(\)/);assert.match(html,/guangyu-wordmark\.svg/);console.log("PASS: detail back navigation and brand wordmark");

assert.doesNotMatch(fs.readFileSync('js/api.js','utf8'),/CUSTOM_API_CONFIG\.maxSources/);
assert.match(tv,/Date\.now\(\)-liveUpdatedAt<900000/);
assert.match(fs.readFileSync('android/app/build.gradle.kts','utf8'),/signingConfig = signingConfigs\.getByName\("release"\)/);
console.log('PASS: permanent signing policy, unlimited sources and live cache expiry');

assert.match(tv,/map\(\(c,index\)=>\(\{c,index\}\)\)/);
assert.match(tv,/failures===sources.length/);

assert.match(fs.readFileSync('js/api.js','utf8'),/function sourceQuery/);
assert.match(fs.readFileSync('js/search.js','utf8'),/finally \{ clearTimeout\(pageTimeoutId\); \}/);

assert.match(fs.readFileSync('js/api.js','utf8'),/function sourceTimeoutSignal/);

assert.match(tv,/publishedRevision===revision/);
assert.match(tv,/revision\+\+/);

assert.match(tv,/pending.size<2/);
assert.match(tv,/await draw\(HOME_ROWS\[i\],items\|\|\[\]\)/);

const playerText=fs.readFileSync('js/player.js','utf8');
const releaseCode=playerText.slice(playerText.indexOf('function releaseWebPlayback()'),playerText.indexOf("window.addEventListener('pagehide'"));
const releaseContext=vm.createContext({clearInterval:()=>{}});
vm.runInContext('let count=0,progressSaveInterval=1,currentHls={destroy(){count++}},art={destroy(){count++}};'+releaseCode+';releaseWebPlayback();releaseWebPlayback();',releaseContext);
assert.equal(vm.runInContext('count',releaseContext),2);
assert.equal(vm.runInContext('art===null&&currentHls===null&&progressSaveInterval===null',releaseContext),true);

assert.match(tv,/params\.set\('customDetail',custom\.detail\)/);

const episodeContext=vm.createContext({});
vm.runInContext(apiTextForEpisodes(),episodeContext);
function apiTextForEpisodes(){const s=fs.readFileSync('js/api.js','utf8');return s.slice(0,s.indexOf('function sourceTimeoutSignal'));}
assert.equal(vm.runInContext('extractSourceEpisodes("第一集$https://example.com/a.m3u8?token=$abc")[0]',episodeContext),'https://example.com/a.m3u8?token=$abc');
assert.equal(vm.runInContext('extractSourceEpisodes(null).length',episodeContext),0);

assert.match(tv,/await readLivePlaylist\(s.url\)/);assert.match(tv,/列表为空或格式不支持/);

assert.equal(vm.runInContext('parseLiveList('+JSON.stringify('#EXTM3U\r#extinf:-1 tvg-name="BBC",BBC, News\rhttps://example.com/a')+')[0].name',context),'BBC, News');
assert.equal(vm.runInContext('parseLiveList('+JSON.stringify('地方，#genre#\n厦门，https://example.com/a')+')[0].group',context),'地方');
assert.equal(vm.runInContext('parseLiveList('+JSON.stringify('#EXTM3U\n#EXT-X-TARGETDURATION:6\n#EXTINF:6,\nhttps://example.com/a.ts')+').length',context),0);

assert.match(tv,/const base = PROXY \+ encodeURIComponent\(url\)/);assert.match(tv,/fetchProxyText\(url,10000,true\)/);
