import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import sharp from 'sharp';

const here=path.dirname(fileURLToPath(import.meta.url));
const root=path.resolve(here,'..');
const cards=path.join(here,'cards');
let checked=0;
for(const theme of ['light','dark']){
  const files=(await fs.readdir(path.join(cards,theme))).filter((name)=>name.endsWith('.svg'));
  if(files.length!==16) throw new Error(`${theme}: expected 16 SVG cards, found ${files.length}`);
  for(const filename of files){
    const file=path.join(cards,theme,filename);
    const metadata=await sharp(file).metadata();
    if(metadata.format!=='svg'||!metadata.width||!metadata.height) throw new Error(`Invalid SVG: ${theme}/${filename}`);
    checked++;
  }
}
const readme=await fs.readFile(path.join(root,'README.md'),'utf8');
for(const name of ['header.svg','about.svg','stack.svg','stats.svg','languages.svg','streak.svg','projects-heading.svg','project-1.svg','project-2.svg','project-3.svg','project-4.svg','link-1.svg','link-2.svg','link-3.svg','link-4.svg','footer.svg']){
  if(!readme.includes(`profile/cards/light/${name}`)||!readme.includes(`profile/cards/dark/${name}`)) throw new Error(`README is missing a theme variant for ${name}`);
}
if((readme.match(/<img\b[^>]*\balt=/g)||[]).length<16) throw new Error('README images must include descriptive alt text.');
console.log(`Validated ${checked} SVGs, dark and light README sources, and image alt text.`);
