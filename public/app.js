const $ = (id) => document.getElementById(id);
let allNews = [];
let currentFilter = "전체";
const fallback = {
  date: new Date().toISOString().slice(0,10),
  generatedAt: null,
  executiveSummary: "아직 자동 생성된 브리핑이 없습니다. GitHub 저장소의 Actions에서 'Daily Economic Briefing' 작업을 수동 실행해 첫 브리핑을 생성하세요.",
  keyThemes: ["국내 경제", "글로벌 시장", "금융·산업"],
  marketPulse: [],
  topStories: [],
  marketImpact: [],
  news: []
};
function safeText(value=""){return String(value ?? "");}
function formatDate(date){if(!date)return "날짜 정보 없음";const d=new Date(date+"T00:00:00+09:00");return new Intl.DateTimeFormat("ko-KR",{dateStyle:"full",timeZone:"Asia/Seoul"}).format(d);}
function safeLink(url){try{const u=new URL(url);return ["https:","http:"].includes(u.protocol)?u.href:"#";}catch{return "#";}}
function el(tag,cls,text){const n=document.createElement(tag);if(cls)n.className=cls;if(text!==undefined)n.textContent=safeText(text);return n;}
function render(data){
  $("brief-date").textContent=formatDate(data.date);
  $("updated-label").textContent=data.generatedAt?`마지막 업데이트 ${new Date(data.generatedAt).toLocaleString("ko-KR",{timeZone:"Asia/Seoul"})}`:"초기 설정 필요";
  $("executive-summary").textContent=data.executiveSummary||"오늘의 종합 요약이 아직 없습니다.";
  $("key-themes").replaceChildren(...(data.keyThemes||[]).map(x=>el("span","theme",x)));
  const pulse=$("market-pulse");pulse.replaceChildren();
  (data.marketPulse||[]).forEach(item=>{const row=el("div","pulse");row.append(el("span","",item.name),el("b","",item.value||"수치 미제공"));pulse.append(row);});
  if(!pulse.children.length)pulse.append(el("div","pulse","공개 피드에서 검증 가능한 시장 수치가 수집되지 않았습니다."));
  $("story-count").textContent=`${(data.topStories||[]).length}개 선정`;
  const stories=$("top-stories");stories.replaceChildren();
  (data.topStories||[]).forEach((s,i)=>{
    const card=el("article","story"),meta=el("div","story-meta");
    meta.append(el("span","tag",`${i+1}. ${s.category||"경제"}`),el("span","",s.source||"출처"));
    card.append(meta,el("h3","",s.title),el("p","",s.summary));
    if(s.whyItMatters)card.append(el("div","why",`왜 중요한가 · ${s.whyItMatters}`));
    const a=el("a","");a.href=safeLink(s.url);a.target="_blank";a.rel="noopener noreferrer";a.textContent="원문 보기 ↗";card.append(a);stories.append(card);
  });
  if(!stories.children.length)stories.append(el("div","empty","아직 선정된 뉴스가 없습니다."));
  const impacts=$("market-impact");impacts.replaceChildren();
  (data.marketImpact||[]).forEach(x=>{const c=el("article","impact");c.append(el("h3","",x.area),el("p","",x.analysis));impacts.append(c);});
  allNews=data.news||[];renderMore();
}
function renderMore(){
 const list=$("more-news");list.replaceChildren();
 const rows=allNews.filter(x=>currentFilter==="전체"||x.category===currentFilter).slice(0,30);
 rows.forEach(x=>{const card=el("article","more-item");card.append(el("div","tag",`${x.category||"경제"} · ${x.source||"뉴스"}`),el("h3","",x.title),el("p","",x.summary||"제공된 별도 요약이 없습니다."));
 const a=el("a","");a.href=safeLink(x.url);a.target="_blank";a.rel="noopener noreferrer";a.textContent="기사 원문 ↗";card.append(a);list.append(card);});
 if(!rows.length)list.append(el("div","empty","해당 분류의 뉴스가 없습니다."));
}
$("filters").addEventListener("click",e=>{const b=e.target.closest("[data-filter]");if(!b)return;currentFilter=b.dataset.filter;document.querySelectorAll(".filter").forEach(x=>x.classList.toggle("active",x===b));renderMore();});
async function init(){
 try{
  const r=await fetch(`data/latest.json?v=${Date.now()}`,{cache:"no-store"});
  if(!r.ok)throw new Error("브리핑 데이터 파일을 찾을 수 없습니다.");
  const data=await r.json();render(data);
  if(!data.generatedAt){$("error").textContent="배포 설정이 완료되었습니다. GitHub Actions에서 Daily Economic Briefing을 실행해 첫 뉴스를 생성하세요.";$("error").classList.remove("hidden");}
 }catch(err){render(fallback);$("error").textContent=`데이터를 불러오지 못했습니다: ${err.message}`;$("error").classList.remove("hidden");}
}
init();
