const q = s => document.querySelector(s);
const normalize = value => String(value || "").toLowerCase().normalize("NFKD").replace(/[\u0300-\u036f]/g, "").replace(/[^a-z0-9]+/g, " ").trim();
const CACHE_PREFIX = "justlist:v2:band:";
const TRACK_PREFIX = "justlist:v3:tracks:";
let selectedMode = "casual", bandData = null, tracks = [], albums = [], questions = [], questionIndex = 0, score = 0, answered = false, currentBest = 0;
const decoys = ["Alex Turner","Hayley Williams","Dave Grohl","Billie Joe Armstrong","Chester Bennington","Gerard Way","Tom DeLonge","Amy Lee","Brandon Flowers","Thom Yorke","Patrick Stump","Serj Tankian","Damon Albarn","Liam Gallagher","Avril Lavigne","Corey Taylor"];
function shuffle(items){const copy=[...items];for(let i=copy.length-1;i>0;i--){const j=Math.floor(Math.random()*(i+1));[copy[i],copy[j]]=[copy[j],copy[i]]}return copy}
function setStatus(message){q("#setupStatus").textContent=message}
function cacheRead(key){try{return JSON.parse(localStorage.getItem(key)||"null")}catch{return null}}
function cacheWrite(key,value){try{localStorage.setItem(key,JSON.stringify(value))}catch{}}
function bandCacheKey(name){return CACHE_PREFIX+normalize(name)}
function trackCacheKey(name){return TRACK_PREFIX+normalize(name)}
async function loadBand(){
 const name=q("#bandInput").value.trim();if(!name){setStatus("ENTER A BAND NAME FIRST.");return}
 const button=q("#loadBandBtn");button.disabled=true;button.textContent="LOADING…";setStatus("CHECKING LOCAL CACHE…");
 try{
  let data=cacheRead(bandCacheKey(name));
  if(data){setStatus("MEMBER DATA LOADED FROM CACHE.");}
  else{
   setStatus("FETCHING VERIFIED BAND DATA…");
   const response=await fetch("/api/band?artist="+encodeURIComponent(name));
   const payload=await response.json();if(!response.ok)throw new Error(payload.error||"Band not found.");
   data=payload;cacheWrite(bandCacheKey(name),data);setStatus("BAND DATA SAVED TO LOCAL CACHE.");
  }
  bandData=data;
  let trackData=cacheRead(trackCacheKey(data.name));
  // Never trust an old empty/partial cache: it can leave the start button disabled forever.
  if(Array.isArray(trackData) && trackData.filter(t=>t && t.name && t.album).length>=4){
   tracks=trackData.filter(t=>t && t.name && t.album);
  }else{
   setStatus("LOADING TRACKS AND ALBUMS…");
   const response=await fetch("/api/catalog?artist="+encodeURIComponent(data.name),{cache:"no-store"});
   const payload=await response.json();
   if(!response.ok)throw new Error(payload.error||"Could not load song catalog.");
   const wanted=normalize(data.name);
   tracks=(Array.isArray(payload.tracks)?payload.tracks:[]).filter(t=>{
    const artist=normalize(t.artist);
    return t && t.name && t.album && (artist===wanted || artist.includes(wanted));
   });
   cacheWrite(trackCacheKey(data.name),tracks);
  }
  albums=[...new Map(tracks.filter(t=>t.album && t.art).map(t=>[normalize(t.album),{name:t.album,art:t.art}])).values()]);
  q("#bandPreview").classList.remove("hidden");q("#bandName").textContent=data.name;q("#bandMeta").textContent=(data.country?data.country+" · ":"")+(data.source==="fallback"?"Band metadata unavailable · ":"MusicBrainz verified · ")+tracks.length+" tracks indexed";
  q("#memberCount").textContent=(data.members||[]).length;
  q("#startQuizBtn").disabled=tracks.length<4;q("#startQuizBtn").textContent=tracks.length>=4?"START "+(selectedMode==="casual"?"CASUAL":"TRUE FAN")+" TEST ↗":"NOT ENOUGH TRACK DATA";
  if(!data.members?.length)setStatus(tracks.length>=4?"READY — SONG AND ALBUM QUIZ AVAILABLE. MEMBER DATA UNAVAILABLE.":"NOT ENOUGH SONG DATA FOUND. TRY ANOTHER BAND.");
  else setStatus("READY — BAND DATA CACHED. "+data.members.length+" MEMBERS FOUND.");
 }catch(error){console.error(error);setStatus(error.message||"COULD NOT LOAD BAND.");}
 finally{button.disabled=false;button.textContent="LOAD BAND ↗"}
}
function optionsFrom(correct,pool){
 const unique=[...new Set(pool.filter(x=>x&&x!==correct))];
 return shuffle([correct,...shuffle(unique).slice(0,3)]);
}
function makeQuestions(){
 const pool=[];
 const memberNames=[...new Set((bandData.members||[]).map(m=>m.name).filter(Boolean))];
 const casualTracks=tracks.slice(0,Math.min(40,tracks.length));
 const deepTracks=tracks.slice(Math.floor(tracks.length*0.35));
 const chosenTracks=selectedMode==="casual"?casualTracks:deepTracks;
 const songPool=shuffle(chosenTracks.filter(t=>t.preview&&t.name));
 const songNames=[...new Set(tracks.map(t=>t.name).filter(Boolean))];
 songPool.forEach(track=>{
  const options=optionsFrom(track.name,songNames);
  if(options.length>=2)pool.push({type:"song",prompt:"Listen to the preview. Which song is this?",track,correct:track.name,options});
  if(selectedMode==="true"&&track.album){
   const trackOptions=optionsFrom(track.name,songNames);
   if(trackOptions.length>=2)pool.push({type:"tracklist",prompt:'Which song appears on "'+track.album+'"?',track,correct:track.name,options:trackOptions});
  }
 });
 const albumPool=selectedMode==="casual"?albums.slice(0,Math.min(12,albums.length)):albums;
 const albumNames=[...new Set(albums.map(a=>a.name).filter(Boolean))];
 shuffle(albumPool.filter(a=>a.name)).forEach(album=>{
  const options=optionsFrom(album.name,albumNames);
  if(options.length>=2)pool.push({type:"album",prompt:"Which album does this artwork belong to?",album,correct:album.name,options});
 });
 if(memberNames.length){
  const decoyPool=shuffle(decoys.filter(name=>!memberNames.some(member=>normalize(member)===normalize(name))));
  shuffle(memberNames).forEach(member=>{
   const options=shuffle([member,...decoyPool.slice(0,3)]);
   if(options.length>=2)pool.push({type:"member",prompt:"Which person is listed in this band's MusicBrainz member data?",correct:member,options});
  });
 }
 const count=selectedMode==="casual"?10:15;
 if(!pool.length)return [];
 const mixed=shuffle(pool);
 return Array.from({length:count},(_,i)=>mixed[i%mixed.length]);
}
function startQuiz(){
 questions=makeQuestions();if(questions.length<5){setStatus("NOT ENOUGH VERIFIED DATA TO BUILD A TEST.");return}
 questionIndex=0;score=0;answered=false;q("#setup").classList.add("hidden");q("#resultStage").classList.add("hidden");q("#quizStage").classList.remove("hidden");q("#quizBandTitle").textContent=bandData.name;q("#quizModeLabel").textContent=selectedMode==="casual"?"CASUAL MODE":"TRUE FAN MODE";q("#questionTotal").textContent="/ "+questions.length;renderQuestion();
}
function renderQuestion(){
 const item=questions[questionIndex];answered=false;q("#questionNumber").textContent=String(questionIndex+1).padStart(2,"0");q("#progressFill").style.width=(questionIndex/questions.length*100)+"%";q("#questionType").textContent=item.type==="song"?"GUESS THE SONG":item.type==="tracklist"?"TRACKLIST QUIZ":item.type==="album"?"GUESS THE ALBUM":"GUESS THE MEMBER";q("#questionPrompt").textContent=item.prompt;
 const media=q("#questionMedia");media.innerHTML="";
 if(item.type==="song"){const audio=document.createElement("audio");audio.controls=true;audio.preload="none";audio.src=item.track.preview;media.append(audio);const hint=document.createElement("span");hint.className="media-hint";hint.textContent="30-SECOND PREVIEW · APPLE ITUNES";media.append(hint);}
 if(item.type==="album"&&item.album.art){const img=document.createElement("img");img.src=item.album.art;img.alt="Album artwork";media.append(img);}\n if(item.type==="tracklist"&&item.track.art){const img=document.createElement("img");img.src=item.track.art;img.alt="Album artwork";media.append(img);}
 const options=q("#answerOptions");options.innerHTML="";item.options.forEach(answer=>{const button=document.createElement("button");button.className="answer-option";button.textContent=answer;button.addEventListener("click",()=>chooseAnswer(button,answer));options.append(button)});
 q("#answerFeedback").textContent="";q("#answerFeedback").className="answer-feedback";q("#nextQuestionBtn").disabled=true;q("#nextQuestionBtn").textContent=questionIndex===questions.length-1?"SEE MY RESULT ↗":"NEXT QUESTION ↗";
}
function chooseAnswer(button,answer){
 if(answered)return;answered=true;const item=questions[questionIndex];const correct=answer===item.correct;if(correct)score++;
 [...q("#answerOptions").children].forEach(option=>{option.disabled=true;if(option.textContent===item.correct)option.classList.add("correct");else if(option===button&&!correct)option.classList.add("wrong")});
 const feedback=q("#answerFeedback");feedback.textContent=correct?"CORRECT — NICE ONE.":"NOT QUITE. ANSWER: "+item.correct;feedback.classList.add(correct?"good":"bad");q("#nextQuestionBtn").disabled=false;
}
function finishQuiz(){
 q("#quizStage").classList.add("hidden");q("#resultStage").classList.remove("hidden");const total=questions.length;const points=Math.round(score/total*100);const rank=points>=95?"ULTIMATE FAN":points>=85?"HARDCORE FAN":points>=70?"DEDICATED FAN":points>=50?"FAN":points>=30?"LISTENER":"CASUAL LISTENER";
 const bestKey="justlist:v2:best:"+normalize(bandData.name)+":"+selectedMode;const previous=Number(localStorage.getItem(bestKey)||0);currentBest=Math.max(previous,points);localStorage.setItem(bestKey,String(currentBest));
 q("#resultBand").textContent=bandData.name.toUpperCase();q("#resultScore").innerHTML=points+'<span>/100</span>';q("#resultRank").textContent=rank;q("#resultDescription").textContent=points>=85?"You know this band inside out.":points>=60?"Solid knowledge. There is still more to discover.":"A good start. Time to explore the discography.";q("#correctCount").textContent=score+"/"+total;q("#resultMode").textContent=selectedMode==="casual"?"CASUAL":"TRUE FAN";q("#bestScore").textContent=currentBest+"/100";q("#shareBand").textContent=bandData.name.toUpperCase();q("#shareRank").textContent=rank;q("#shareScore").textContent=points+"/100";q("#progressFill").style.width="100%";
}
async function shareResult(){
 const text="KNOW YOUR BAND — "+bandData.name+"\n"+q("#resultRank").textContent+" · "+q("#shareScore").textContent+" · "+q("#resultMode").textContent+" MODE\nJUSTLIST V2";
 if(navigator.share){try{await navigator.share({title:"My Know Your Band result",text})}catch{}}
 else{try{await navigator.clipboard.writeText(text);q("#shareResultBtn").textContent="RESULT COPIED ✓"}catch{q("#shareResultBtn").textContent="SHARE UNAVAILABLE"}}
}
async function exportResult(){
 if(!window.html2canvas){q("#exportResultBtn").textContent="EXPORT UNAVAILABLE";return}
 try{const canvas=await html2canvas(q("#shareCard"),{backgroundColor:"#111",scale:2});const link=document.createElement("a");link.download="justlist-know-your-band.png";link.href=canvas.toDataURL("image/png");link.click();q("#exportResultBtn").textContent="PNG EXPORTED ✓"}catch(error){console.error(error);q("#exportResultBtn").textContent="EXPORT FAILED"}
}
q("#loadBandBtn").addEventListener("click",loadBand);
q("#bandInput").addEventListener("keydown",event=>{if(event.key==="Enter")loadBand()});
document.querySelectorAll("[data-band]").forEach(button=>button.addEventListener("click",()=>{q("#bandInput").value=button.dataset.band;loadBand()}));
document.querySelectorAll("[data-mode]").forEach(button=>button.addEventListener("click",()=>{selectedMode=button.dataset.mode;document.querySelectorAll("[data-mode]").forEach(x=>x.classList.toggle("active",x===button));q("#startQuizBtn").textContent=bandData?"START "+(selectedMode==="casual"?"CASUAL":"TRUE FAN")+" TEST ↗":"LOAD A BAND FIRST ↗"}));
q("#startQuizBtn").addEventListener("click",startQuiz);
q("#nextQuestionBtn").addEventListener("click",()=>{questionIndex++;if(questionIndex>=questions.length)finishQuiz();else renderQuestion()});
q("#shareResultBtn").addEventListener("click",shareResult);
q("#exportResultBtn").addEventListener("click",exportResult);
q("#retryBtn").addEventListener("click",()=>{q("#resultStage").classList.add("hidden");q("#setup").classList.remove("hidden");startQuiz()});
