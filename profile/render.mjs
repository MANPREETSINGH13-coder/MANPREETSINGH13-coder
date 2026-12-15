import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import sharp from 'sharp';
import subsetFont from 'subset-font';
import * as simpleIcons from 'simple-icons';

const here = path.dirname(fileURLToPath(import.meta.url));
const root = path.resolve(here, '..');
const config = JSON.parse(await fs.readFile(path.join(here, 'config.json'), 'utf8'));
const outputDir = path.join(here, 'cards');
const fontPath = path.join(root, 'node_modules/@fontsource/jetbrains-mono/files/jetbrains-mono-latin-400-normal.woff2');
const font = await fs.readFile(fontPath);
const palette = {
  light: { card: '#FBF3EC', border: '#EAD3CC', text: '#1E0B0C', muted: '#7A5E5A', shades: ['#F1E2DD', '#F7C6BF', '#F08A80', '#E1141A', '#9A0B10'], accent: '#E1141A', grid: '#F1E2DD' },
  dark: { card: '#140A0B', border: '#2E1A1C', text: '#FBF3EC', muted: '#A98F8B', shades: ['#24100F', '#5A0D12', '#9A1218', '#E1141A', '#FF5A5E'], accent: '#FF5A5E', grid: '#24100F' }
};
const escape = (value = '') => String(value).replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;').replaceAll('"', '&quot;').replaceAll("'", '&apos;');
const rect = (x, y, w, h, fill, rx = 3, extra = '') => `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="${rx}" fill="${fill}" ${extra}/>`;
const text = (x, y, value, size = 18, fill = 'var(--ink)', extra = '') => `<text x="${x}" y="${y}" font-family="JetBrains Mono,monospace" font-size="${size}" fill="${fill}" ${extra}>${escape(value)}</text>`;
const themes = ['light', 'dark'];
const ascii = {
  A: ['01110','10001','10001','11111','10001','10001','10001'],
  E: ['11111','10000','10000','11110','10000','10000','11111'],
  M: ['10001','11011','10101','10101','10001','10001','10001'],
  N: ['10001','11001','10101','10011','10001','10001','10001'],
  P: ['11110','10001','10001','11110','10000','10000','10000'],
  R: ['11110','10001','10001','11110','10100','10010','10001'],
  T: ['11111','00100','00100','00100','00100','00100','00100']
};
const iconName = {
  JavaScript: 'siJavascript', HTML: 'siHtml5', CSS: 'siCss', 'Node.js': 'siNodedotjs', Express: 'siExpress',
  MongoDB: 'siMongodb', Java: 'siOpenjdk', 'Spring Boot': 'siSpringboot', MySQL: 'siMysql', TypeScript: 'siTypescript',
  'Next.js': 'siNextdotjs', Supabase: 'siSupabase', Python: 'siPython', OpenCV: 'siOpencv', MediaPipe: 'siMediapipe', Git: 'siGit'
};
const iconPath = (key) => simpleIcons[iconName[key]]?.path ?? 'M12 2 2 7v10l10 5 10-5V7L12 2Zm0 3.2L18.8 8 12 11.4 5.2 8 12 5.2Zm-7 5.1 6 3v6l-6-3v-6Zm8 9v-6l6-3v6l-6 3Z';
const wrapWords=(value,max)=>{const lines=[];let line='';for(const word of value.split(/\s+/)){if((line+' '+word).trim().length>max&&line){lines.push(line);line=word}else line=(line+' '+word).trim()}if(line)lines.push(line);return lines};

async function embedFont(characters) {
  const subset = await subsetFont(font, [...new Set(characters)].join(''), { targetFormat: 'woff2' });
  return subset.toString('base64');
}

async function shell(name, w, h, theme, body, characters) {
  const p = palette[theme];
  const embedded = await embedFont(characters);
  const css = `@font-face{font-family:JetBrains Mono;src:url(data:font/woff2;base64,${embedded}) format('woff2')}*{box-sizing:border-box}.bg{fill:${p.card}}.ink{fill:${p.text}}.muted{fill:${p.muted}}.accent{fill:${p.accent}}.border{stroke:${p.border}}.sq{transform-box:fill-box;transform-origin:center;animation:build 12s infinite both;animation-delay:var(--delay,0s)}@keyframes build{0%,8%{opacity:0;transform:scale(.45)}22%,84%{opacity:1;transform:scale(1)}96%,99%{opacity:0;transform:scale(.8)}100%{opacity:1;transform:scale(1)}}.sweep{animation:sweep 12s infinite;transform-origin:left}@keyframes sweep{0%,24%{transform:translateX(-160px);opacity:0}38%,62%{opacity:.7}75%,100%{transform:translateX(700px);opacity:0}}.flip{animation:flip 12s infinite;transform-box:fill-box;transform-origin:center}@keyframes flip{0%,12%{transform:rotateY(90deg);opacity:0}28%,82%{transform:rotateY(0);opacity:1}96%,100%{transform:rotateY(90deg);opacity:0}}@media(prefers-reduced-motion:reduce){.sq,.sweep,.flip{animation:none!important;opacity:1!important;transform:none!important}}`;
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}" role="img" aria-labelledby="title desc"><title id="title">${escape(name)}</title><desc id="desc">${escape(name)} profile card in ${theme} mode.</desc><style>${css}</style>${rect(0, 0, w, h, p.card, 20, `stroke="${p.border}" stroke-width="2"`)}${body}</svg>`;
}

function pixelText(value, x, y, size, p) {
  const cells = [];
  let cursor = x;
  [...value.toUpperCase()].forEach((char, index) => {
    const glyph = ascii[char];
    if (!glyph) { cursor += size * 3; return; }
    glyph.forEach((row, r) => [...row].forEach((on, c) => {
      if (on === '1') cells.push(rect(cursor + c * size, y + r * size, size - 2, size - 2, p.shades[(r + c + index) % p.shades.length], 2, `class="sq" style="--delay:${(index * 0.13 + r * 0.03 + c * 0.01)}s"`));
    }));
    cursor += size * 6;
  });
  return cells.join('');
}

async function avatarGrid(theme) {
  const p = palette[theme];
  const avatarPath = path.resolve(root, config.avatar);
  const { data, info } = await sharp(avatarPath).rotate().resize(40, 40, { fit: 'cover', position: 'attention' }).removeAlpha().raw().toBuffer({ resolveWithObject: true });
  const squares = [];
  const size = 7.1, gap = 1.05, originX = 54, originY = 54;
  for (let y = 0; y < info.height; y++) for (let x = 0; x < info.width; x++) {
    const at = (y * info.width + x) * info.channels;
    const r = data[at], g = data[at + 1], b = data[at + 2];
    const lum = 0.2126 * r + 0.7152 * g + 0.0722 * b;
    if (lum > 246) continue;
    const shade = Math.max(1, Math.min(4, Math.floor((255 - lum) / 52)));
    const delay = ((x + y * 40) % 48) * 0.025;
    squares.push(rect(originX + x * (size + gap), originY + y * (size + gap), size, size, p.shades[shade], 1.8, `class="sq" style="--delay:${delay}s"`));
  }
  return squares.join('');
}

function sampleData() {
  const end = new Date();
  const calendar = [];
  for (let i = 364; i >= 0; i--) {
    const date = new Date(end); date.setDate(date.getDate() - i);
    const n = (date.getDate() * 17 + date.getMonth() * 11) % 23;
    calendar.push({ date: date.toISOString().slice(0, 10), contributionCount: n > 15 ? n % 8 : 0 });
  }
  return { sample: true, commits: 42, pullRequests: 5, issues: 8, stars: 14, repositories: 14, followers: 5, totalContributions: 180, currentStreak: 3, longestStreak: 9, languages: [{name:'JavaScript',percent:43},{name:'TypeScript',percent:24},{name:'Java',percent:18},{name:'Python',percent:10},{name:'HTML',percent:5}], calendar };
}

function streaks(calendar) {
  let current = 0, longest = 0, run = 0;
  for (const day of calendar) { run = day.contributionCount ? run + 1 : 0; longest = Math.max(longest, run); }
  for (const day of [...calendar].reverse()) { if (day.contributionCount) current++; else break; }
  return { current, longest };
}

async function renderHeader(theme) {
  const p = palette[theme];
  const face = await avatarGrid(theme);
  const letters = pixelText(config.shortName, 505, 100, 10.5, p);
  const body = `${text(505, 68, 'GITHUB PROFILE / 01', 13, p.accent)}${rect(46,46,342,342,p.grid,14,`stroke="${p.border}" stroke-width="2"`)}${face}${letters}${rect(492,92,540,110,'transparent',8,`stroke="${p.border}" stroke-width="1"`)}<defs><clipPath id="name-clip"><rect x="492" y="92" width="540" height="110" rx="8"/></clipPath><linearGradient id="shine"><stop stop-color="${p.accent}" stop-opacity="0"/><stop offset=".5" stop-color="${p.accent}" stop-opacity=".5"/><stop offset="1" stop-color="${p.accent}" stop-opacity="0"/></linearGradient></defs><rect class="sweep" x="505" y="100" width="110" height="78" fill="url(#shine)" clip-path="url(#name-clip)"/>${text(505,255,config.role,24,p.text)}${text(505,296,config.location,17,p.muted)}${text(505,348,'BUILDING USEFUL THINGS FOR THE WEB',12,p.accent)}`;
  return shell('Manpreet Singh profile header', 1280, 420, theme, body, config.shortName + config.role + config.location + 'GITHUB PROFILE BUILDING USEFUL THINGS FOR THE WEB');
}

async function renderAbout(theme) {
  const p = palette[theme];
  const rows = config.about.map((line, i) => {
    const y = 120 + i * 42;
    const hash = Buffer.from(line).toString('hex').slice(0, 7);
    return `${rect(67,y-18,12,12,p.shades[Math.min(i+1,4)],2,`class="sq" style="--delay:${i*0.2}s"`)}${i===0?text(48,y-22,'HEAD -> main',9,p.accent):''}${text(98,y,'*',18,p.accent)}${text(132,y,hash,12,p.muted)}${text(250,y,line,16,p.text)}`;
  }).join('');
  const branch = `<path d="M73 92 V${120 + (config.about.length-1)*42}" fill="none" stroke="${p.accent}" stroke-width="3" stroke-dasharray="6 7"/>`;
  return shell('About Manpreet',1280,320,theme,`${text(48,52,'02 / GIT LOG',13,p.accent)}${text(48,82,'What I am building',22,p.text)}${branch}${rows}`,config.about.join('')+'GIT LOG What I am building HEAD main');
}

async function renderStack(theme) {
  const p = palette[theme];
  const cells = config.stack.map((name,i) => {
    const col=i%8,row=Math.floor(i/8),x=48+col*148,y=94+row*91;
    const pathData=iconPath(name);
    return `${rect(x,y,132,74,p.grid,9,`class="flip" style="--delay:${i*.08}s" stroke="${p.border}"`)}<svg x="${x+15}" y="${y+16}" width="30" height="30" viewBox="0 0 24 24" aria-hidden="true"><path d="${pathData}" fill="${p.accent}"/></svg>${text(x+53,y+43,name,12,p.text)}`;
  }).join('');
  return shell('Technology stack',1280,290,theme,`${text(48,52,'03 / STACK',13,p.accent)}${text(48,78,'Tools I use',21,p.text)}${cells}`,config.stack.join('')+'STACK Tools I use');
}

async function renderStats(theme,data) {
  const p=palette[theme], values=[['COMMITS',data.commits],['PULL REQUESTS',data.pullRequests],['ISSUES',data.issues],['STARS',data.stars],['REPOS',data.repositories]];
  const bars=values.map(([label,value],i)=>{const x=46+i*116,h=28+Math.log(Number(value)+1)*18,y=246-h;let blocks='';const n=Math.max(1,Math.ceil(h/18));for(let j=0;j<n;j++) blocks+=rect(x+20,y+h-(j+1)*17,44,14,p.shades[Math.min(1+Math.floor(j/n*4),4)],2,`class="sq" style="--delay:${i*.12+j*.05}s"`);return `${text(x,y-12,String(value),19,p.text,'text-anchor="middle"')}${blocks}${text(x+42,266,label,9,p.muted,'text-anchor="middle"')}`}).join('');
  const badge=data.sample?`${rect(490,28,96,24,p.grid,12)}${text(538,45,'SAMPLE DATA',9,p.accent,'text-anchor="middle"')}`:'';
  return shell('GitHub activity statistics',630,300,theme,`${text(32,44,'04 / ACTIVITY',12,p.accent)}${text(32,75,'Real numbers, no guesswork',18,p.text)}${badge}${rect(30,94,570,1,p.border,0)}${bars}`, 'ACTIVITY Real numbers no guesswork '+values.map(v=>v[0]).join(' SAMPLE DATA'));
}

async function renderLanguages(theme,data) {
  const p=palette[theme], source=(data.languages?.length?data.languages:sampleData().languages).slice(0,5).map(item=>({...item}));
  const other=Math.max(0,100-source.reduce((sum,item)=>sum+Number(item.percent),0));
  if(other>0.5) source.push({name:'Other',percent:other});
  const total=source.reduce((a,b)=>a+Number(b.percent),0)||1;
  let counts=source.map(item=>Math.floor(Number(item.percent)/total*100));
  for(let i=0;counts.reduce((a,b)=>a+b,0)<100;i++) counts[i%counts.length]++;
  let squares='',index=0;
  counts.forEach((count,lang)=>{for(let i=0;i<count;i++,index++){const x=34+(index%10)*22,y=101+Math.floor(index/10)*22;squares+=rect(x,y,17,17,p.shades[Math.min(2+lang%3,4)],3,`class="sq" style="--delay:${index*.012}s"`)}});
  const labels=source.map((l,i)=>`${rect(34,340+i*25,10,10,p.shades[Math.min(2+i%3,4)],2)}${text(52,350+i*25,l.name,11,p.text)}${text(585,350+i*25,`${Math.round(Number(l.percent))}%`,11,p.muted,'text-anchor="end"')}`).join('');
  const badge=data.sample?`${rect(490,28,96,24,p.grid,12)}${text(538,45,'SAMPLE DATA',9,p.accent,'text-anchor="middle"')}`:'';
  return shell('Programming language distribution',630,490,theme,`${text(32,44,'05 / LANGUAGES',12,p.accent)}${text(32,75,'Language mix',18,p.text)}${badge}${squares}${labels}`, 'LANGUAGES Programming language distribution Language mix '+source.map(x=>x.name).join(' SAMPLE DATA'));
}

async function renderStreak(theme,data) {
  const p=palette[theme],days=data.calendar??[];let squares='';
  const end=new Date();const calendar=days.length?days:Array.from({length:365},(_,i)=>{const d=new Date(end);d.setDate(d.getDate()-364+i);return {date:d.toISOString().slice(0,10),contributionCount:0}});
  for(let i=0;i<calendar.length;i++){const day=calendar[i],date=new Date(`${day.date}T00:00:00Z`),week=Math.floor(i/7),weekday=date.getUTCDay(),x=46+week*14,y=95+weekday*23;const count=Number(day.contributionCount);const shade=count?Math.min(1+Math.floor(Math.log(count+1)),4):0;squares+=rect(x,y,10,17,p.shades[shade],2,`class="sq" style="--delay:${(i%60)*.01}s"`)}
  const streak=data.sample?{current:data.currentStreak,longest:data.longestStreak}:streaks(calendar);
  const badge=data.sample?`${rect(1080,28,96,24,p.grid,12)}${text(1128,45,'SAMPLE DATA',9,p.accent,'text-anchor="middle"')}`:'';
  const stats=`${text(845,120,'LAST 365 DAYS',12,p.accent)}${text(845,166,String(data.totalContributions??0),34,p.text)}${text(845,190,'contributions',12,p.muted)}${text(845,238,`${streak.current} days`,21,p.text)}${text(845,258,'current streak',11,p.muted)}${text(1030,238,`${streak.longest} days`,21,p.text)}${text(1030,258,'longest streak',11,p.muted)}`;
  return shell('Contribution streak calendar',1280,300,theme,`${text(46,48,'06 / CONTRIBUTION STREAK',13,p.accent)}${badge}${squares}${stats}`, 'CONTRIBUTION STREAK CALENDAR LAST 365 DAYS contributions current streak longest streak SAMPLE DATA');
}

async function renderProjectHeading(theme) {
  const p=palette[theme];
  return shell('Selected projects',1280,110,theme,`${text(46,42,'07 / SELECTED WORK',12,p.accent)}${text(46,78,'Projects built for real people',25,p.text)}${text(745,72,'FOUR REPOSITORIES · OPEN SOURCE',12,p.muted)}`,'SELECTED WORK Projects built for real people FOUR REPOSITORIES OPEN SOURCE');
}

async function renderProject(theme,project,index) {
  const p=palette[theme];
  const languageColors={JavaScript:'#F1C40F',TypeScript:'#3178C6',Java:'#E76F00',HTML:'#E34F26',Python:'#3776AB'};
  const tags=project.tags.map((tag,i)=>`${rect(32+i*125,222,112,24,p.grid,12,`stroke="${p.border}"`)}${text(88+i*125,238,tag,9,p.muted,'text-anchor="middle"')}`).join('');
  const logo=iconPath(project.language);
  const description=wrapWords(project.description,67).map((line,i)=>text(32,140+i*17,line,11,p.muted)).join('');
  return shell(project.name,630,270,theme,`${text(32,40,`0${index+1} / PROJECT`,11,p.accent)}${rect(32,64,44,44,p.grid,9)}<svg x="42" y="74" width="24" height="24" viewBox="0 0 24 24" aria-hidden="true"><path d="${logo}" fill="${languageColors[project.language]??p.accent}"/></svg>${text(92,92,project.name,18,p.text)}${description}${rect(32,186,9,9,languageColors[project.language]??p.accent,5)}${text(48,195,project.language,11,p.muted)}${tags}${text(560,252,'VIEW REPOSITORY ↗',9,p.accent,'text-anchor="end"')}`,project.name+project.description+project.language+project.tags.join('')+'VIEW REPOSITORY');
}

async function renderLink(theme,link,index) {
  const p=palette[theme],w=286,h=78;
  let icon='';
  if(link.icon==='email') icon=`<path d="M3 5h18v14H3zM3 6l9 7 9-7" fill="none" stroke="${p.accent}" stroke-width="2"/>`;
  else if(link.icon==='community') icon=`<circle cx="12" cy="8" r="3" fill="none" stroke="${p.accent}" stroke-width="2"/><path d="M5 20c0-4 3-6 7-6s7 2 7 6" fill="none" stroke="${p.accent}" stroke-width="2"/>`;
  else if(link.icon==='linkedin') icon=`<text x="12" y="17" text-anchor="middle" font-family="JetBrains Mono,monospace" font-size="13" font-weight="700" fill="${p.accent}">in</text>`;
  else icon=`<path d="${(link.icon==='github'?simpleIcons.siGithub:simpleIcons[iconName[link.name]])?.path??iconPath(link.name)}" fill="${p.accent}"/>`;
  const svgIcon=`<svg x="27" y="24" width="28" height="28" viewBox="0 0 24 24" aria-hidden="true">${icon}</svg>`;
  return shell(`${link.name} profile link`,w,h,theme,`${rect(1,1,w-2,h-2,p.card,12,`stroke="${p.border}" stroke-width="2"`)}${svgIcon}${text(72,48,link.name.toUpperCase(),14,p.text)}${text(255,48,'↗',14,p.accent,'text-anchor="end"')}`,link.name+' profile link');
}

async function renderFooter(theme) {
  const p=palette[theme];let blocks='';
  for(let i=0;i<38;i++) blocks+=rect(444+i*10,54,7,14,p.shades[1+i%4],2,`class="sq" style="--delay:${i*.025}s"`);
  return shell('Profile README build status',1280,120,theme,`${text(46,43,'08 / DEPLOY',11,p.accent)}${text(46,78,'git push origin main',16,p.text)}${blocks}${text(850,78,'Everything up-to-date',15,p.muted)}`,'DEPLOY git push origin main Everything up-to-date');
}

const dataPath=path.join(here,'data','github.json');
let data;
try { data=JSON.parse(await fs.readFile(dataPath,'utf8')); }
catch { data=sampleData(); }
if (!data || data.sample) data={...sampleData(),...data,sample:true};
await fs.mkdir(outputDir,{recursive:true});
const allCards=[];
for(const theme of themes){
  const dir=path.join(outputDir,theme);await fs.mkdir(dir,{recursive:true});
  const cards=[
    ['header.svg',await renderHeader(theme)],['about.svg',await renderAbout(theme)],['stack.svg',await renderStack(theme)],
    ['stats.svg',await renderStats(theme,data)],['languages.svg',await renderLanguages(theme,data)],['streak.svg',await renderStreak(theme,data)],
    ['projects-heading.svg',await renderProjectHeading(theme)],
    ...await Promise.all(config.projects.map(async(project,index)=>[`project-${index+1}.svg`,await renderProject(theme,project,index)])),
    ...await Promise.all(config.links.map(async(link,index)=>[`link-${index+1}.svg`,await renderLink(theme,link,index)])),
    ['footer.svg',await renderFooter(theme)]
  ];
  for(const [filename,content] of cards) await fs.writeFile(path.join(dir,filename),content);
  allCards.push(...cards.map(([filename])=>filename));
}

const picture=(name,alt,width='100%')=>`<picture><source media="(prefers-color-scheme: dark)" srcset="profile/cards/dark/${name}"><img src="profile/cards/light/${name}" alt="${alt}" width="${width}"></picture>`;
const paired=(left,right,leftAlt,rightAlt)=>`<p align="center">${picture(left,leftAlt,'49%')} ${picture(right,rightAlt,'49%')}</p>`;
const projectCards=config.projects.map((project,i)=>`<a href="${project.url}" aria-label="Open ${escape(project.name)} repository">${picture(`project-${i+1}.svg`,`${project.name}: ${project.description}`,'49%')}</a>`).join('\n');
const linkCards=config.links.map((link,i)=>`<a href="${link.url}" aria-label="${escape(link.name)}">${picture(`link-${i+1}.svg`,`${link.name} link`,'23%')}</a>`).join(' ');
const readme=`<!-- Generated by profile/render.mjs. Edit profile/config.json to personalize. -->\n${picture('header.svg','Manpreet Singh, Computer Science student and Web Developer in Lucknow, India')}\n\n${picture('about.svg','About Manpreet Singh, shown as a git log')}\n\n${picture('stack.svg','Sixteen technologies in Manpreet Singh’s stack')}\n\n${paired('stats.svg','languages.svg','GitHub commits, pull requests, issues, stars and repositories','Programming language distribution') }\n\n${picture('streak.svg','Contribution calendar, total contributions and streaks')}\n\n${picture('projects-heading.svg','Selected projects')}\n\n${projectCards}\n\n${linkCards}\n\n${picture('footer.svg','git push origin main — Everything up-to-date')}\n`;
await fs.writeFile(path.join(root,'README.md'),readme);
const previewImgs=[['header.svg','Profile header'],['about.svg','About'],['stack.svg','Stack'],['stats.svg','Stats'],['languages.svg','Languages'],['streak.svg','Streak'],['projects-heading.svg','Projects heading'],...config.projects.map((p,i)=>[`project-${i+1}.svg`,p.name]),...config.links.map((l,i)=>[`link-${i+1}.svg`,l.name]),['footer.svg','Footer']];
const preview=`<!doctype html><html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>GitHub profile cards preview</title><style>body{margin:0;background:#eee;color:#241315;font:14px system-ui}.bar{position:sticky;top:0;background:#fff;padding:12px 3vw;display:flex;justify-content:space-between;z-index:1;border-bottom:1px solid #ddd}.bar button{padding:8px 12px;border-radius:8px;border:1px solid #bbb;background:white;cursor:pointer}.wrap{max-width:1280px;margin:24px auto;padding:0 16px}.row{display:flex;gap:1%;align-items:flex-start;margin:12px 0}.row img{height:auto;max-width:100%}.wide img{width:100%}.half{width:49.5%}.links{display:flex;gap:1%;flex-wrap:wrap}.links img{width:100%;height:auto}.links a{width:24%}.card{margin:14px 0}.theme-dark{background:#10090a;color:#f8efeb}.theme-dark .bar{background:#170d0e;color:#f8efeb;border-color:#382224}.theme-dark button{background:#241315;color:#f8efeb;border-color:#523035}</style><header class="bar"><span>Manpreet Singh · README preview · ${data.sample?'sample metrics':'live GitHub metrics'}</span><button id="toggle">Switch to light</button></header><main class="wrap">${previewImgs.map(([file,label],index)=>{const img=(n)=>`<picture data-file="${n}"><source media="not all" srcset="profile/cards/dark/${n}"><img src="profile/cards/light/${n}" alt="${escape(label)}"></picture>`;if(file==='stats.svg')return `<div class="row"><a class="half">${img('stats.svg')}</a><a class="half">${img('languages.svg')}</a></div>`;if(file==='languages.svg')return '';if(file.startsWith('link-'))return index===previewImgs.findIndex(x=>x[0].startsWith('link-'))?`<div class="links">${config.links.map((_,i)=>`<a>${img(`link-${i+1}.svg`)}</a>`).join('')}</div>`:'';if(file.startsWith('project-'))return index===previewImgs.findIndex(x=>x[0].startsWith('project-'))?`<div class="row">${config.projects.map((_,i)=>`<a class="half">${img(`project-${i+1}.svg`)}</a>`).join('')}</div>`:'';return `<div class="card wide">${img(file)}</div>`}).join('')}</main><script>const b=document.body,btn=document.querySelector('#toggle');btn.onclick=()=>{const dark=b.classList.toggle('theme-dark');btn.textContent=dark?'Switch to light':'Switch to dark';document.querySelectorAll('picture[data-file]').forEach(pic=>{const file=pic.dataset.file,img=pic.querySelector('img'),source=pic.querySelector('source');source.media=dark?'all':'not all';img.src='profile/cards/'+(dark?'dark':'light')+'/'+file})}</script></html>`;
await fs.writeFile(path.join(root,'preview.html'),preview);
console.log(`Rendered ${themes.length} themes with ${allCards.length / themes.length} SVG cards. Data: ${data.sample?'clearly labeled sample':'live GitHub'}.`);
