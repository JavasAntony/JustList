const editionPaths={artist:'/artist',album:'/album',decade:'/decade',genre:'/genre'};
let albumChoices=[];
function modeFromPath(){const path=location.pathname.split('?')[0].replace(/\/+$/,'')||'/artist';return Object.keys(editionPaths).find(k=>editionPaths[k]===path)||'artist'}
function updateEditionUI(){
 const mode=$('#editionMode').value;
 $('#queryBox').classList.toggle('hidden',mode==='decade'||mode==='genre');
 $('#decadeSelect').classList.toggle('hidden',mode!=='decade');
 $('#decadeCountry').classList.toggle('hidden',mode!=='decade');
 $('#searchSuggestions').classList.toggle('hidden',mode!=='artist'&&mode!=='album');
 $('#genrePicker').classList.toggle('hidden',mode!=='genre');
 $('#albumPicker').classList.toggle('hidden',mode!=='album');
 $('#artistInput').placeholder=mode==='album'?'Enter artist or band name':'Search an artist or band';
 $('#findBtn').textContent=mode==='album'?'⌕ SEARCH ARTIST ALBUMS':mode==='artist'?'⌕ FIND 20 SONGS':mode==='decade'?'⌕ FIND DECADE TRACKS':'⌕ FIND GENRE TRACKS';
}
function setMode(mode,updateUrl=true){
 if(!editionPaths[mode])mode='artist';
 const changed=$('#editionMode').value!==mode;$('#editionMode').value=mode;
 if(changed){songs=[];albumChoices=[];$('#albumSelect').innerHTML='<option value="">Search an artist first</option>';dragId=null;selectedSongId=null;$('#status').textContent='READY TO RANK';$('#boardArtist').textContent=mode.toUpperCase()+' EDITION';render()}
 updateEditionUI();if(updateUrl&&location.pathname!==editionPaths[mode])history.pushState({mode},'',editionPaths[mode]);
}
async function runAlbumFlow(){
 if(!albumChoices.length){
  const artist=$('#artistInput').value.trim();if(!artist){toast('Enter an artist or band name first.');return}
  const button=$('#findBtn');button.disabled=true;button.textContent='SEARCHING ALBUMS…';$('#status').textContent='SEARCHING ARTIST ALBUMS…';
  try{
   const r=await fetch('https://itunes.apple.com/search?'+new URLSearchParams({term:artist,entity:'musicArtist',limit:'20'}));
   if(!r.ok)throw new Error('Artist search failed');const data=await r.json();
   const found=(data.results||[]).filter(x=>x.artistId&&x.artistName);
   if(!found.length){toast('Artist not found. Try another spelling.');$('#status').textContent='ARTIST NOT FOUND';return}
   const chosen=found[0];
   const albumsResponse=await fetch('https://itunes.apple.com/lookup?'+new URLSearchParams({id:chosen.artistId,entity:'album',limit:'200'}));
   if(!albumsResponse.ok)throw new Error('Album lookup failed');const albumsData=await albumsResponse.json();
   albumChoices=(albumsData.results||[]).filter(x=>x.wrapperType==='collection'&&x.collectionId&&x.collectionName&&x.collectionType==='Album')
    .filter(x=>!/(live|karaoke|tribute|greatest hits|best of|compilation)/i.test(x.collectionName))
    .sort((x,y)=>(Date.parse(x.releaseDate)||0)-(Date.parse(y.releaseDate)||0));
   const unique=new Map();albumChoices.forEach(x=>{const k=normalizeTrackKey(x.collectionName);if(!unique.has(k))unique.set(k,x)});albumChoices=[...unique.values()];
   if(!albumChoices.length){toast('No studio albums found for this artist.');$('#status').textContent='NO ALBUMS FOUND';return}
   $('#albumSelect').innerHTML='<option value="">Select an album…</option>'+albumChoices.map(x=>'<option value="'+x.collectionId+'">'+esc(x.collectionName)+' ('+String(x.releaseDate||'').slice(0,4)+')</option>').join('');
   $('#status').textContent=albumChoices.length+' ALBUMS FOUND — SELECT ONE';
   $('#findBtn').textContent='⌕ LOAD SELECTED ALBUM';
  }catch(e){console.error(e);$('#status').textContent='ALBUM SEARCH FAILED';toast('Could not search albums. Check connection and try again.')}
  finally{button.disabled=false;if(!albumChoices.length)updateEditionUI();else button.textContent='⌕ LOAD SELECTED ALBUM'}
  return;
 }
 const id=$('#albumSelect').value;if(!id){toast('Choose an album first.');return}
 const album=albumChoices.find(x=>String(x.collectionId)===id);if(!album)return;
 const button=$('#findBtn');button.disabled=true;button.textContent='LOADING TRACKS…';$('#status').textContent='LOADING ALBUM TRACKS…';
 try{
  const r=await fetch('https://itunes.apple.com/lookup?'+new URLSearchParams({id,entity:'song',limit:'200'}));if(!r.ok)throw new Error('Track lookup failed');
  const data=await r.json();const tracks=(data.results||[]).filter(x=>x.wrapperType==='track'&&x.trackId&&x.trackName&&x.artworkUrl100&&!isUnwantedVersion(x));
  const unique=new Map();tracks.forEach(x=>{const k=normalizeTrackKey(x.trackName)+'::'+normalizeTrackKey(x.artistName);if(!unique.has(k))unique.set(k,x)});
  songs=[...unique.values()].map(x=>({id:String(x.trackId),name:x.trackName,artist:x.artistName||'',album:x.collectionName||album.collectionName,art:(x.artworkUrl100||album.artworkUrl100).replace(/100x100bb/,'600x600bb'),tier:null}));
  $('#boardArtist').textContent=album.collectionName.toUpperCase();$('#status').textContent=songs.length+' ALBUM TRACKS LOADED';render();
  if(!songs.length)toast('No tracks found for this album.');
 }catch(e){console.error(e);$('#status').textContent='ALBUM LOAD FAILED';toast('Could not load album tracks.')}
 finally{button.disabled=false;button.textContent='⌕ LOAD SELECTED ALBUM'}
}
function initJustList(){
 try{
  $('#editionMode').addEventListener('change',()=>setMode($('#editionMode').value));
  document.querySelectorAll('#searchSuggestions [data-query]').forEach(btn=>btn.addEventListener('click',()=>{$('#artistInput').value=btn.dataset.query;$('#artistInput').focus()}));
  $('#decadeCountry').addEventListener('change',()=>{songs=[];selectedSongId=null;render();$('#status').textContent='READY TO RANK'});
  $('#findBtn').addEventListener('click',()=>$('#editionMode').value==='album'?runAlbumFlow():runEditionSearch());
  $('#artistInput').addEventListener('keydown',e=>{if(e.key==='Enter')$('#editionMode').value==='album'?runAlbumFlow():runEditionSearch()});
  $('#clearSearch').addEventListener('click',()=>{$('#artistInput').value='';$('#artistInput').focus();if($('#editionMode').value==='album'){albumChoices=[];$('#albumSelect').innerHTML='<option value="">Search an artist first</option>';updateEditionUI()}});
  $('#decadeSelect').addEventListener('change',()=>{songs=[];selectedSongId=null;$('#status').textContent='READY TO RANK';render()});
  document.querySelectorAll('#genrePicker input').forEach(el=>el.addEventListener('change',()=>{songs=[];selectedSongId=null;$('#status').textContent='READY TO RANK';render()}));
  $('#shuffleBtn').addEventListener('click',()=>{const un=songs.filter(s=>s.tier===null);shuffle(un);songs=[...songs.filter(s=>s.tier!==null),...un];render()});
  $('#resetBtn').addEventListener('click',()=>{songs.forEach(s=>s.tier=null);shuffle(songs);render();toast('Ranking reset.')});
  $('#exportBtn').addEventListener('click',()=>exportPosterPNG());$('#shareBtn').addEventListener('click',()=>shareRankingText());
  $('#aboutBtn').addEventListener('click',()=>$('#modal').classList.add('open'));$('#closeModal').addEventListener('click',()=>$('#modal').classList.remove('open'));
  $('#modal').addEventListener('click',e=>{if(e.target.id==='modal')$('#modal').classList.remove('open')});
  window.addEventListener('popstate',()=>setMode(modeFromPath(),false));setMode(modeFromPath(),false);render();
 }catch(error){console.error('JustList initialization error:',error);const status=$('#status');if(status)status.textContent='APP ERROR — REFRESH PAGE';}
}
if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',initJustList);else initJustList();