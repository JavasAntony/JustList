function normalizeTrackKey(value){
 return String(value||'').toLowerCase()
  .normalize('NFKD').replace(/[\\u0300-\\u036f]/g,'')
  .replace(/\\([^)]*\\)|\\[[^\\]]*\\]/g,' ')
  .replace(/\\b(feat|featuring|ft)\\.?\\b.*$/i,'')
  .replace(/[^a-z0-9]+/g,' ').trim().replace(/\\s+/g,' ');
}
function isUnwantedVersion(track){
 const title=String(track.trackName||'').toLowerCase();
 const album=String(track.collectionName||'').toLowerCase();
 const badVersion=/(^|[\\s([{-])(live|in concert|concert|karaoke|tribute|cover version|instrumental|demo version|rehearsal|radio edit|remix|sped up|slowed|8d audio|commentary|bonus track)([\\s)\\]}-]|$)/i;
 return badVersion.test(title)||/\\b(live|in concert|karaoke|tribute album)\\b/i.test(album);
}
async function searchTracks(){
 const mode=$('#editionMode').value;
 const term=mode==='decade'?$('#decadeSelect').value:mode==='genre'?[...document.querySelectorAll('#genrePicker input:checked')].map(x=>x.value).join(' '):$('#artistInput').value.trim();
 if(!term){toast(mode==='album'?'Enter an album title first.':'Enter a search term first.');return []}
 const country=mode==='decade'?$('#decadeCountry').value:'global';
 const params=new URLSearchParams({term,entity:'song',limit:'200'});
 if(country!=='global')params.set('country',country);
 if(mode==='album')params.set('attribute','albumTerm');
 if(mode==='artist')params.set('attribute','artistTerm');
 $('#status').textContent='SEARCHING…';
 const button=$('#findBtn');button.disabled=true;button.textContent='SEARCHING…';
 try{
  const response=await fetch('https://itunes.apple.com/search?'+params.toString());
  if(!response.ok)throw new Error('iTunes search returned '+response.status);
  const data=await response.json();
  let results=(data.results||[]).filter(x=>x.trackId&&x.trackName&&x.artworkUrl100&&!isUnwantedVersion(x));
  if(mode==='decade'){const year=Number(term);results=results.filter(x=>{const date=Date.parse(x.releaseDate||'');return Number.isFinite(date)&&new Date(date).getUTCFullYear()>=year&&new Date(date).getUTCFullYear()<year+10})}
  if(mode==='album'){const q=term.toLowerCase();results=results.filter(x=>(x.collectionName||'').toLowerCase().includes(q)||q.includes((x.collectionName||'').toLowerCase()))}
  // Collapse duplicate recordings across compilation/deluxe/reissue albums.
  const unique=new Map();
  for(const x of results){
   const key=normalizeTrackKey(x.trackName)+'::'+normalizeTrackKey(x.artistName);
   const previous=unique.get(key);
   if(!previous||((x.collectionName||'').length<(previous.collectionName||'').length))unique.set(key,x);
  }
  const cleaned=[...unique.values()];
  const list=shuffle(cleaned.slice(0,20)).map(x=>({id:String(x.trackId),name:x.trackName,artist:x.artistName||'',album:x.collectionName||'',art:x.artworkUrl100.replace(/100x100bb/,'600x600bb'),tier:null}));
  $('#status').textContent=list.length?list.length+' TRACKS FOUND · '+(results.length-list.length)+' DUPLICATES/VERSIONS REMOVED':'NO TRACKS FOUND';
  if(!list.length)toast('No matching tracks found. Try a broader search.');
  return list;
 }catch(error){console.error('JustList search error:',error);$('#status').textContent='SEARCH FAILED';toast('Search failed. Check connection and try again.');return []}
 finally{button.disabled=false;updateEditionUI()}
}
async function runEditionSearch(){
 const button=$('#findBtn');if(button.disabled)return;
 const next=await searchTracks();
 if(!next.length)return;
 songs=next;selectedSongId=null;dragId=null;
 const mode=$('#editionMode').value;
 const heading=mode==='decade'?$('#decadeSelect').value+'s':mode==='genre'?[...document.querySelectorAll('#genrePicker input:checked')].map(x=>x.parentElement.textContent.trim()).join(' / '):$('#artistInput').value.trim();
 $('#boardArtist').textContent=(heading||$('#editionMode').selectedOptions[0].text).toUpperCase();
 render();
}