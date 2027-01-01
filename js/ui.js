let selectedSongId=null;
let pointerDrag=null;
let pointerDnDInstalled=false;
function assignSong(id,tier){const song=songs.find(s=>s.id===id);if(!song)return;song.tier=tier;selectedSongId=null;render()}
function clearDropTargets(){document.querySelectorAll('.drop-target').forEach(x=>x.classList.remove('drop-target'))}
function installPointerDnD(){
 if(pointerDnDInstalled)return;pointerDnDInstalled=true;
 document.addEventListener('pointermove',e=>{
  if(!pointerDrag)return;e.preventDefault();
  pointerDrag.ghost.style.left=(e.clientX-pointerDrag.dx)+'px';pointerDrag.ghost.style.top=(e.clientY-pointerDrag.dy)+'px';
  clearDropTargets();const target=document.elementFromPoint(e.clientX,e.clientY)?.closest('.tier-items, #songPool');if(target)target.classList.add('drop-target');
 },{passive:false});
 const finish=e=>{
  if(!pointerDrag)return;const drag=pointerDrag;pointerDrag=null;
  const target=document.elementFromPoint(e.clientX,e.clientY)?.closest('.tier-items, #songPool');
  drag.ghost.remove();clearDropTargets();document.body.classList.remove('dragging-song');
  if(target){const tier=target.id==='songPool'?null:Number(target.dataset.tier);assignSong(drag.id,tier)}
 };
 document.addEventListener('pointerup',finish);
 document.addEventListener('pointercancel',()=>{if(pointerDrag){pointerDrag.ghost.remove();pointerDrag=null;clearDropTargets();document.body.classList.remove('dragging-song')}});
}
function buildTiers(){
 const root=$('#tiers');root.innerHTML='';
 tierNames.forEach((name,i)=>{
  const row=document.createElement('div');row.className='tier';row.style.cssText='display:grid;grid-template-columns:118px minmax(0,1fr);min-height:108px;border:1.5px solid #171717;border-top:0;background:#f4f1e9;color:#111';
  row.innerHTML='<div class="tier-label" data-index="'+i+'" style="display:flex;align-items:center;justify-content:center;background:'+posterTierColors[i]+';border-right:1.5px solid #171717;font:900 60px/1 Barlow Condensed, sans-serif;color:'+(i===4?'white':'#080808')+'">'+esc(name)+'</div><div class="tier-items" data-tier="'+i+'" style="display:flex;align-content:flex-start;align-items:flex-start;gap:9px;flex-wrap:wrap;padding:9px;min-height:106px"></div>';
  const label=row.querySelector('.tier-label');label.addEventListener('click',()=>{const v=prompt('Rename tier',tierNames[i]);if(v&&v.trim()){tierNames[i]=v.trim().slice(0,8);render()}});
  root.appendChild(row);
 });
}
function card(s){
 const d=document.createElement('div');d.className='song-card';d.draggable=false;d.dataset.songId=s.id;d.innerHTML='<img draggable="false" src="'+esc(s.art)+'" alt=""><div>'+esc(s.name)+'</div>';
 d.addEventListener('pointerdown',e=>{
  if(e.pointerType==='mouse'&&e.button!==0)return;
  if(e.target.closest('button,a'))return;
  e.preventDefault();installPointerDnD();
  const rect=d.getBoundingClientRect();const ghost=d.cloneNode(true);ghost.classList.add('drag-ghost');ghost.style.width=rect.width+'px';ghost.style.left=rect.left+'px';ghost.style.top=rect.top+'px';document.body.appendChild(ghost);
  pointerDrag={id:s.id,ghost,dx:e.clientX-rect.left,dy:e.clientY-rect.top,startX:e.clientX,startY:e.clientY};
  document.body.classList.add('dragging-song');
 });
 return d;
}
function render(){
 buildTiers();const pool=$('#songPool');pool.innerHTML='';
 songs.forEach(s=>{const target=s.tier===null?pool:$('[data-tier="'+s.tier+'"]');if(target)target.appendChild(card(s))});
 $('#poolCount').textContent='('+songs.filter(s=>s.tier===null).length+' songs)';
 if(!songs.length)pool.innerHTML='<div class="pool-empty">Choose an edition and find tracks to load them here.</div>';
}