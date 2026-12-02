import { lineUrl } from './github.js';

export async function buildPage({ field, cells, settings, user, selectedRepos }) {
  const { w, h, out } = field;
  const ids = new Map();
  const lines = [];
  const id = source => {
    if (!ids.has(source)) {
      ids.set(source, lines.length);
      lines.push(source);
    }
    return ids.get(source);
  };
  const rows = [];
  const lum = [];
  const segs = [];
  for (let row = 0; row < h; row++) {
    let text = '';
    let light = '';
    const segments = [];
    for (let column = 0; column < w; column++) {
      const index = row * w + column;
      const cell = cells[index];
      text += cell.ch;
      light += Math.min(9, Math.floor(out[index] * 10));
      if (cell.seg && cell.ch !== ' ' && cell.seg.c0 === column) {
        segments.push([column, cell.seg.len, id(cell.src)]);
      }
    }
    rows.push(text);
    lum.push(light);
    segs.push(segments);
  }

  const repos = selectedRepos.map(repo => ({
    name: repo.name,
    description: repo.description || 'No description provided.',
    language: repo.language || '',
    url: repo.html_url,
  }));
  const data = {
    user, w, h, rows, lum, segs, fg: settings.fg, bg: settings.bg, fs: settings.fontSize,
    lines: lines.map(source => [
      source.text, source.repo, source.path, source.lang, lineUrl(source), source.line,
    ]),
    repos,
    languages: [...new Set(repos.map(repo => repo.language).filter(Boolean))],
  };
  const json = JSON.stringify(data).replace(/</g, '\\u003c');
  return PAGE.replace('__DATA__', () => json);
}

const PAGE = `<!doctype html>
<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>CODE INK — Developer portfolio</title><style>
:root{color-scheme:dark;--bg:#0a0a0a;--fg:#ece8df;--dim:#a09b91;--line:#393831}
*{box-sizing:border-box}body{margin:0;background:var(--bg);color:var(--fg);font:14px ui-monospace,Menlo,Consolas,monospace}
header{max-width:1450px;margin:auto;padding:4rem 1.5rem 1.5rem}header small,.eyebrow,.step{color:var(--dim);letter-spacing:.13em;text-transform:uppercase}
h1{font-size:clamp(2rem,6vw,4.5rem);font-weight:400;letter-spacing:-.06em;margin:.6rem 0}header p{color:var(--dim)}
.work{max-width:1450px;margin:auto;padding:0 1.5rem}.art{position:relative}canvas{display:block;width:100%;height:auto;cursor:crosshair;touch-action:pan-y}
#hl{position:absolute;outline:1px solid var(--fg);background:#ece8df2b;pointer-events:none;display:none}
#detail{max-width:1450px;margin:1.5rem auto 3rem;padding:0 1.5rem;min-height:5rem;display:grid;gap:.45rem;color:var(--dim)}
#detail code{color:var(--fg);font-size:1rem;overflow-wrap:anywhere}a{color:var(--fg);text-underline-offset:3px}
.projects{max-width:1450px;margin:0 auto;padding:2rem 1.5rem 4rem;border-top:1px solid var(--line)}
.projects h2{font-size:1.5rem;font-weight:400}.languages{color:var(--dim)}
.repos{display:grid;grid-template-columns:repeat(auto-fit,minmax(230px,1fr));gap:1rem;margin-top:1.5rem}
article{border-top:1px solid var(--line);padding:1rem 0}article p{color:var(--dim);line-height:1.6}article small{color:var(--dim)}
footer{padding:1.5rem;color:#777;border-top:1px solid var(--line)}
:focus-visible{outline:2px solid var(--fg);outline-offset:4px}
@media(max-width:600px){header{padding-top:2.5rem}.work,#detail,.projects{padding-left:1rem;padding-right:1rem}}
</style></head><body>
<header><small>CODE INK / DEVELOPER PORTFOLIO</small><h1 id="title"></h1><p id="subtitle"></p></header>
<main><div class="work"><div class="art"><canvas id="portrait" tabindex="0" role="group" aria-label="Interactive code portrait. Use arrow keys to explore source lines."></canvas><div id="hl"></div></div></div>
<section id="detail" aria-live="polite"><span>Click, tap, or focus the portrait and use arrow keys to explore its source.</span></section>
<section class="projects"><div class="step">SELECTED WORK</div><h2>Projects behind the portrait</h2><p class="languages" id="languages"></p><div class="repos" id="repos"></div></section></main>
<footer>Created with CODE INK</footer><script id="data" type="application/json">__DATA__</script>
<script>
var D=JSON.parse(document.getElementById('data').textContent),$=function(id){return document.getElementById(id)};
$('title').textContent=(D.user||'Developer')+' — Code Ink';
$('subtitle').textContent=D.lines.length+' source lines · '+D.repos.length+' selected repositories';
$('languages').textContent=D.languages.join(' · ')||'Technologies from selected repositories';
D.repos.forEach(function(repo){var article=document.createElement('article'),a=document.createElement('a'),p=document.createElement('p'),small=document.createElement('small');a.textContent=repo.name+' ↗';a.href=repo.url;a.target='_blank';a.rel='noopener noreferrer';p.textContent=repo.description;small.textContent=repo.language;article.append(a,p,small);$('repos').appendChild(article)});
var canvas=$('portrait'),cellWidth=D.fs*.6,cellHeight=cellWidth/.55,dpr=Math.min(2,devicePixelRatio||1);
canvas.width=D.w*cellWidth*dpr;canvas.height=D.h*cellHeight*dpr;canvas.style.aspectRatio=(D.w*cellWidth)+'/'+(D.h*cellHeight);
var ctx=canvas.getContext('2d');ctx.scale(dpr,dpr);ctx.fillStyle=D.bg;ctx.fillRect(0,0,D.w*cellWidth,D.h*cellHeight);ctx.fillStyle=D.fg;ctx.textBaseline='middle';
for(var row=0;row<D.h;row++)for(var col=0;col<D.w;col++){var brightness=D.lum[row][col]/9,char=D.rows[row][col];if(brightness<.07||char===' ')continue;ctx.globalAlpha=.1+.9*brightness*brightness;ctx.font=(brightness>.75?700:400)+' '+D.fs+'px ui-monospace,Menlo,Consolas,monospace';ctx.fillText(char,col*cellWidth,(row+.5)*cellHeight)}
var regions=[];D.segs.forEach(function(row,rowIndex){row.forEach(function(seg){regions.push({row:rowIndex,seg:seg})})});
var active=0;function inspect(hit){if(!hit)return;active=regions.findIndex(function(region){return region.row===hit.row&&region.seg===hit.seg});var region=hit.seg,source=D.lines[region[2]],box=$('hl'),detail=$('detail');box.style.cssText='display:block;left:'+region[0]/D.w*100+'%;top:'+hit.row/D.h*100+'%;width:'+region[1]/D.w*100+'%;height:'+100/D.h+'%';detail.replaceChildren();var code=document.createElement('code'),meta=document.createElement('span');code.textContent=source[0];meta.textContent=source[1]+' · '+source[2]+' · '+source[3]+' · line '+source[5];detail.append(code,meta);if(source[4]){var link=document.createElement('a');link.textContent='Open source on GitHub ↗';link.href=source[4];link.target='_blank';link.rel='noopener noreferrer';detail.appendChild(link)}}
canvas.addEventListener('click',function(event){var box=canvas.getBoundingClientRect(),col=Math.floor((event.clientX-box.left)/box.width*D.w),row=Math.floor((event.clientY-box.top)/box.height*D.h),hit=null;(D.segs[row]||[]).forEach(function(seg){if(col>=seg[0]&&col<seg[0]+seg[1])hit={row:row,seg:seg}});if(hit)inspect(hit)});
canvas.addEventListener('keydown',function(event){if(!regions.length)return;if(['ArrowRight','ArrowDown','ArrowLeft','ArrowUp','Enter',' '].indexOf(event.key)<0)return;event.preventDefault();if(event.key==='ArrowRight'||event.key==='ArrowDown')active=(active+1)%regions.length;else if(event.key==='ArrowLeft'||event.key==='ArrowUp')active=(active-1+regions.length)%regions.length;inspect(regions[active])});
</script></body></html>`;
