const editionPaths={artist:'/artist',album:'/album',decade:'/decade',genre:'/genre'};
function modeFromPath(){const path=location.pathname.split('?')[0].replace(/\/+$/,'')||'/artist';return Object.keys(editionPaths).find(k=>editionPaths[k]===path)||'artist'}
function updateEditionUI(){
 const mode=$('#editionMode').value;
 $('#queryBox').classList.toggle('hidden',mode==='decade'||mode==='genre');
 $('#decadeSelect').classList.toggle('hidden',mode!=='decade');
 $('#genrePicker').classList.toggle('hidden',mode!=='genre');
 $('#artistInput').placeholder=mode==='album'?'Search album title': 'Search an artist or band';
 $('#findBtn').textContent=mode==='album'?'⌕ FIND ALBUM TRACKS':mode==='artist'?'⌕ FIND 20 SONGS':mode==='decade'?'⌕ FIND DECADE TRACKS':'⌕ FIND GENRE TRACKS';
}
function setMode(mode,updateUrl=true){
 if(!editionPaths[mode])mode='artist';
 const changed=$('#editionMode').value!==mode;
 $('#editionMode').value=mode;
 if(changed){songs=[];dragId=null;selectedSongId=null;$('#status').textContent='READY TO RANK';$('#boardArtist').textContent=mode.toUpperCase()+' EDITION';render()}
 updateEditionUI();
 if(updateUrl&&location.pathname!==editionPaths[mode])history.pushState({mode},'',editionPaths[mode]);
}
function initJustList(){
 try{
  $('#editionMode').addEventListener('change',()=>setMode($('#editionMode').value));
  $('#findBtn').addEventListener('click',()=>runEditionSearch());
  $('#artistInput').addEventListener('keydown',e=>{if(e.key==='Enter')runEditionSearch()});
  $('#clearSearch').addEventListener('click',()=>{$('#artistInput').value='';$('#artistInput').focus()});
  $('#decadeSelect').addEventListener('change',()=>{songs=[];selectedSongId=null;$('#status').textContent='READY TO RANK';render()});
  document.querySelectorAll('#genrePicker input').forEach(el=>el.addEventListener('change',()=>{songs=[];selectedSongId=null;$('#status').textContent='READY TO RANK';render()}));
  $('#shuffleBtn').addEventListener('click',()=>{const un=songs.filter(s=>s.tier===null);shuffle(un);songs=[...songs.filter(s=>s.tier!==null),...un];render()});
  $('#resetBtn').addEventListener('click',()=>{songs.forEach(s=>s.tier=null);shuffle(songs);render();toast('Ranking reset.')});
  $('#exportBtn').addEventListener('click',()=>exportPosterPNG());
  $('#shareBtn').addEventListener('click',()=>shareRankingText());
  $('#aboutBtn').addEventListener('click',()=>$('#modal').classList.add('open'));
  $('#closeModal').addEventListener('click',()=>$('#modal').classList.remove('open'));
  $('#modal').addEventListener('click',e=>{if(e.target.id==='modal')$('#modal').classList.remove('open')});
  window.addEventListener('popstate',()=>setMode(modeFromPath(),false));
  setMode(modeFromPath(),false);render();
 }catch(error){console.error('JustList initialization error:',error);const status=$('#status');if(status)status.textContent='APP ERROR — REFRESH PAGE';}
}
if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',initJustList);else initJustList();