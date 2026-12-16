const fs=require("fs");
const env=fs.readFileSync("C:/Users/kentt/Desktop/claude/news/the-boardroom-brief/.env.local","utf8");
const KEY=/^PEXELS_API_KEY=(.*)$/m.exec(env)[1].trim();
const slots={
 a_dos:["kuala lumpur train station","kuala lumpur skyline","kuala lumpur metro"],
 a_donts:["kuala lumpur traffic","kuala lumpur motorbikes","kuala lumpur rain street"],
 b_dos:["sydney ferry","sydney opera house","sydney train station"],
 b_donts:["sydney traffic","sydney street cars","sydney harbour bridge traffic"],
};
(async()=>{
 const used=new Set(), picks={};
 for(const [slot,terms] of Object.entries(slots)){
  picks[slot]=[];
  for(const term of terms){
   if(picks[slot].length>=2)break;
   const r=await fetch(`https://api.pexels.com/videos/search?query=${encodeURIComponent(term)}&orientation=portrait&per_page=15`,{headers:{Authorization:KEY}});
   const j=await r.json();
   for(const v of j.videos||[]){
    if(used.has(v.id)||v.duration<5)continue;
    const f=(v.video_files||[]).filter(x=>x.height>=1280&&x.width<x.height).sort((a,b)=>a.height-b.height)[0];
    if(!f)continue;
    used.add(v.id);
    const file=`broll/${slot}_${picks[slot].length}.mp4`;
    fs.writeFileSync(file,Buffer.from(await (await fetch(f.link)).arrayBuffer()));
    picks[slot].push({file,term,url:v.url,dur:v.duration,w:f.width,h:f.height});
    break;
   }
  }
 }
 fs.writeFileSync("picks.json",JSON.stringify(picks,null,1));
 for(const [s,a] of Object.entries(picks))for(const p of a)console.log(s,p.term,p.dur,p.url);
})();
