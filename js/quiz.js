const q = s => document.querySelector(s);
const normalize = value => String(value || "").toLowerCase().normalize("NFKD").replace(/[\u0300-\u036f]/g, "").replace(/[^a-z0-9]+/g, " ").trim();
const CACHE_PREFIX = "justlist:v2:band:";
const TRACK_PREFIX = "justlist:v2:tracks:";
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
  if(trackData){tracks=trackData;}
  else{
   setStatus("LOADING TRACKS AND ALBUMS…");
   const params=new URLSearchParams({term:data.name,entity:"song",limit:"200"});
   const response=await fetch("https://itunes.apple.com/search?"+params);
   if(!response.ok)throw new Error("Could not load song data.");
   const payload=await response.json();
   const unique=new Map();
   (payload.results||[]).filter(item=>item.trackId&&item.trackName&&item.collectionName).forEach(item=>{
    const key=normalize(item.trackName)+"::"+normalize(item.artistName);
    if(!unique.has(key))unique.set(key,{id:item.trackId,name:item.trackName,album:item.collectionName,artist:item.artistName||data.name,art:(item.artworkUrl100||"").replace(/100x100bb/,"600x600bb"),preview:item.previewUrl||""});
   });
   tracks=[...unique.values()];cacheWrite(trackCacheKey(data.name),tracks);
  }
  albums=[...new Map(tracks.map(t=>[normalize(t.album),{name:t.album,art:t.art}])).values()];
  q("#bandPreview").classList.remove("hidden");q("#bandName").textContent=data.name;q("#bandMeta").textContent=(data.country?data.country+" · ":"")+"MusicBrainz verified · "+tracks.length+" tracks indexed";
  q("#memberCount").textContent=(data.members||[]).length;
  q("#startQuizBtn").disabled=tracks.length<4;q("#startQuizBtn").textContent=tracks.length>=4?"START "+(selectedMode==="casual"?"CASUAL":"TRUE FAN")+" TEST ↗":"NOT ENOUGH TRACK DATA";
  if(!data.members?.length)setStatus("TRACKS READY. MUSICBRAINZ HAS NO MEMBER RELATIONSHIPS FOR THIS BAND.");
  else setStatus("READY — BAND DATA CACHED. "+data.members.length+" MEMBERS FOUND.");
 }catch(error){console.error(error);setStatus(error.message||"COULD NOT LOAD BAND.");}
 finally{button.disabled=false;button.textContent="LOAD BAND ↗"}
}
function optionsFrom(correct,pool){const candidates=shuffle(pool.filter(x=>x&&x!==correct));return shuffle([correct,...candidates.slice(0,3)])}
function makeQuestions(){
 const list=[];const memberNames=(bandData.members||[]).map(m=>m.name);const count=selectedMode==="casual"?10:15;
 const songPool=shuffle(tracks.filter(t=>t.preview));
 const albumPool=shuffle(albums.filter(a=>a.name));
 const memberPool=shuffle(memberNames);
 const decoyPool=decoys.filter(name=>!memberNames.some(m=>normalize(m)===normalize(name)));
 let songIndex=0,albumIndex=0,memberIndex=0;
 while(list.length<count){
  const type=selectedMode==="casual"?["song","album","song","member"][list.length%4]:["song","album","member","song","album"][list.length%5];
  if(type==="song"&&songPool.length){
   const track=songPool[songIndex++%songPool.length];const distractors=optionsFrom(track.name,tracks.map(t=>t.name));
   if(distractors.length>=2)list.push({type:"song",prompt:"Listen to the preview. Which song is this?",track,correct:track.name,options:distractors});
  }else if(type==="album"&&albumPool.length){
   const album=albumPool[albumIndex++%albumPool.length];const opts=optionsFrom(album.name,albums.map(a=>a.name));
   if(opts.length>=2)list.push({type:"album",prompt:"Which album does this artwork belong to?",album,correct:album.name,options:opts});
  }else if(type==="member"&&memberPool.length&&decoyPool.length){
   const member=memberPool[memberIndex++%memberPool.length];const opts=shuffle([member,...shuffle(decoyPool).slice(0,3)]);
   list.push({type:"member",prompt:"Which person is listed in this band's MusicBrainz member data?",correct:member,options:opts});
  }else if(songPool.length){
   const track=songPool[songIndex++%songPool.length];list.push({type:"song",prompt:"Which song is this?",track,correct:track.name,options:optionsFrom(track.name,tracks.map(t=>t.name))});
  }else if(albumPool.length){
   const album=albumPool[albumIndex++%albumPool.length];list.push({type:"album",prompt:"Which album does this artwork belong to?",album,correct:album.name,options:optionsFrom(album.name,albums.map(a=>a.name))});
  }else break;
  if(list.length>count+4)break;
 }
 return shuffle(list).slice(0,count);
}
function startQuiz(){
 questions=makeQuestions();if(questions.length<5){setStatus("NOT ENOUGH VERIFIED DATA TO BUILD A TEST.");return}
 questionIndex=0;score=0;answered=false;q("#setup").classList.add("hidden");q("#resultStage").classList.add("hidden");q("#quizStage").classList.remove("hidden");q("#quizBandTitle").textContent=bandData.name;q("#quizModeLabel").textContent=selectedMode==="casual"?"CASUAL MODE":"TRUE FAN MODE";q("#questionTotal").textContent="/ "+questions.length;renderQuestion();
}
function renderQuestion(){
 const item=questions[questionIndex];answered=false;q("#questionNumber").textContent=String(questionIndex+1).padStart(2,"0");q("#progressFill").style.width=(questionIndex/questions.length*100)+"%";q("#questionType").textContent=item.type==="song"?"GUESS THE SONG":item.type==="album"?"GUESS THE ALBUM":"GUESS THE MEMBER";q("#questionPrompt").textContent=item.prompt;
 const media=q("#questionMedia");media.innerHTML="";
 if(item.type==="song"){const audio=document.createElement("audio");audio.controls=true;audio.preload="none";audio.src=item.track.preview;media.append(audio);const hint=document.createElement("span");hint.className="media-hint";hint.textContent="30-SECOND PREVIEW · APPLE ITUNES";media.append(hint);}
 if(item.type==="album"&&item.album.art){const img=document.createElement("img");img.src=item.album.art;img.alt="Album artwork";media.append(img);}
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
q("#loadBandBtn").addEventListener("click",loadBand);
q("#bandInput").addEventListener("keydown",event=>{if(event.key==="Enter")loadBand()});
document.querySelectorAll("[data-band]").forEach(button=>button.addEventListener("click",()=>{q("#bandInput").value=button.dataset.band;loadBand()}));
document.querySelectorAll("[data-mode]").forEach(button=>button.addEventListener("click",()=>{selectedMode=button.dataset.mode;document.querySelectorAll("[data-mode]").forEach(x=>x.classList.toggle("active",x===button));q("#startQuizBtn").textContent=bandData?"START "+(selectedMode==="casual"?"CASUAL":"TRUE FAN")+" TEST ↗":"LOAD A BAND FIRST ↗"}));
q("#startQuizBtn").addEventListener("click",startQuiz);
q("#nextQuestionBtn").addEventListener("click",()=>{questionIndex++;if(questionIndex>=questions.length)finishQuiz();else renderQuestion()});
q("#shareResultBtn").addEventListener("click",shareResult);
q("#retryBtn").addEventListener("click",()=>{q("#resultStage").classList.add("hidden");q("#setup").classList.remove("hidden");startQuiz()});
