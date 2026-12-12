```javascript
import Parser from "rss-parser";
import { GoogleGenAI } from "@google/genai";
import fs from "node:fs/promises";
import path from "node:path";

const parser = new Parser({
  timeout: 20000,
  headers: { "User-Agent": "MorningEconomyBot/1.0" }
});

if (!process.env.GEMINI_API_KEY) {
  throw new Error("GEMINI_API_KEY is not configured.");
}

const ai = new GoogleGenAI({
  apiKey: process.env.GEMINI_API_KEY
});

const MODEL = process.env.GEMINI_MODEL || "gemini-2.5-flash";
const ROOT = process.cwd();

const FEEDS = [
  {source:"Google News · 한국 경제",category:"국내",url:"https://news.google.com/rss/search?q=한국+경제+수출+물가+고용&hl=ko&gl=KR&ceid=KR:ko"},
  {source:"Google News · 한국 금융",category:"금융",url:"https://news.google.com/rss/search?q=한국+증시+금리+환율+금융시장&hl=ko&gl=KR&ceid=KR:ko"},
  {source:"Google News · 글로벌 경제",category:"글로벌",url:"https://news.google.com/rss/search?q=global+economy+markets+inflation+central+bank&hl=en-US&gl=US&ceid=US:en"},
  {source:"Google News · 미국 시장",category:"금융",url:"https://news.google.com/rss/search?q=US+stock+market+Federal+Reserve+Treasury&hl=en-US&gl=US&ceid=US:en"},
  {source:"Google News · 중국·아시아",category:"글로벌",url:"https://news.google.com/rss/search?q=China+Asia+economy+trade+markets&hl=en-US&gl=US&ceid=US:en"},
  {source:"Google News · 산업·기술",category:"산업",url:"https://news.google.com/rss/search?q=반도체+AI+배터리+자동차+산업&hl=ko&gl=KR&ceid=KR:ko"}
];

const clean = (s="") =>
  String(s)
    .replace(/<[^>]*>/g," ")
    .replace(/&nbsp;/g," ")
    .replace(/&amp;/g,"&")
    .replace(/\s+/g," ")
    .trim();

const dateKST = new Intl.DateTimeFormat("en-CA", {
  timeZone:"Asia/Seoul",
  year:"numeric",
  month:"2-digit",
  day:"2-digit"
}).format(new Date());

const uniq = new Map();

console.log(`Collecting RSS feeds for ${dateKST}`);

const results = await Promise.allSettled(
  FEEDS.map(async feed => {
    const parsed = await parser.parseURL(feed.url);

    return (parsed.items || []).slice(0,18).map(item => ({
      title: clean(item.title),
      summary: clean(
        item.contentSnippet ||
        item.content ||
        item.summary ||
        ""
      ).slice(0,700),
      url: item.link || "",
      publishedAt: item.isoDate || item.pubDate || "",
      source: feed.source,
      category: feed.category
    })).filter(x => x.title && x.url.startsWith("http"));
  })
);

for (const result of results) {
  if (result.status === "fulfilled") {
    for (const item of result.value) {
      const key = item.title.toLowerCase().replace(/\W/g,"").slice(0,100);
      if (!uniq.has(key)) uniq.set(key,item);
    }
  }
}

const news = [...uniq.values()]
  .sort((a,b) => new Date(b.publishedAt || 0) - new Date(a.publishedAt || 0))
  .slice(0,65);

if (news.length < 5) {
  throw new Error(`Not enough RSS articles collected (${news.length}). Check feed access.`);
}

const compact = news.map((n,i) => ({
  id:i+1,
  title:n.title,
  summary:n.summary,
  url:n.url,
  publishedAt:n.publishedAt,
  source:n.source,
  category:n.category
}));

const prompt = `당신은 한국어 경제 전문 편집자이자 거시경제 분석가입니다.
아래 RSS 기사 목록만 근거로 오늘의 아침 경제 브리핑을 작성하세요.
중요: 기사에 없는 수치, 사실, 인용, 전망을 만들어내지 마세요. 수치가 없으면 "수치 미제공"으로 처리하세요.
서로 같은 사건을 다룬 기사는 중복 선정하지 말고, 출처 기사 링크를 정확히 유지하세요.
투자 매수/매도 권유를 하지 말고, 불확실성 및 상반된 해석이 있으면 명시하세요.
반드시 유효한 JSON 객체만 출력하세요. 마크다운 코드펜스 금지.

반환 JSON 스키마:
{
 "executiveSummary":"한국어 2~4문장, 오늘의 거시 흐름과 핵심 논점",
 "keyThemes":["주제1","주제2","주제3"],
 "marketPulse":[{"name":"지표명","value":"기사에 명시된 값 또는 수치 미제공"}],
 "topStories":[{"id":1,"category":"국내|글로벌|금융|산업","title":"원문 제목을 보존한 한국어 제목","summary":"핵심 사실 중심 2~3문장 요약","whyItMatters":"한국 경제/시장에 중요한 이유 한 문장","url":"입력 기사 URL","source":"입력 출처"}],
 "marketImpact":[{"area":"주식·채권 등 자산군","analysis":"가능한 영향과 조건을 2~3문장. 사실과 해석을 구분."}],
 "news":[{"id":1,"category":"국내|글로벌|금융|산업","title":"한국어 제목","summary":"한두 문장 요약","url":"입력 기사 URL","source":"입력 출처"}]
}
규칙: topStories는 정확히 5개, keyThemes 3~5개, marketImpact 3~4개, marketPulse 0~6개, news는 중요도 높은 최대 25개. id는 아래 목록 id이며 모든 URL은 반드시 입력 목록에서 복사하세요. news와 topStories에 실제 기사만 넣으세요.
기사 목록:
${JSON.stringify(compact)}`;

console.log(`Generating briefing with Gemini (${MODEL})...`);

const response = await ai.models.generateContent({
  model: MODEL,
  contents: prompt,
  config: {
    systemInstruction:
      "정확성과 출처 충실도를 최우선으로 하는 경제 뉴스 편집자입니다. 사용자 제공 기사만 근거로 삼고 JSON만 반환합니다.",
    responseMimeType: "application/json"
  }
});

const raw = response.text?.trim();

if (!raw) {
  throw new Error("The AI returned an empty response.");
}

let brief;

try {
  brief = JSON.parse(
    raw.replace(/^```(?:json)?\s*/i,"").replace(/\s*```$/,"")
  );
} catch {
  throw new Error(`Could not parse AI JSON: ${raw.slice(0,500)}`);
}

const byUrl = new Map(news.map(n => [n.url,n]));

const normalize = (items,max) =>
  (Array.isArray(items) ? items : [])
    .slice(0,max)
    .map(x => {
      const original = byUrl.get(x.url);
      if (!original) return null;

      return {
        category: original.category,
        title: clean(x.title) || original.title,
        summary: clean(x.summary).slice(0,650),
        url: original.url,
        source: original.source,
        ...(x.whyItMatters
          ? {whyItMatters:clean(x.whyItMatters).slice(0,300)}
          : {})
      };
    })
    .filter(Boolean);

const topStories = normalize(brief.topStories,5);

if (topStories.length < 3) {
  throw new Error("AI output did not contain enough source-verified top stories.");
}

const output = {
  date:dateKST,
  generatedAt:new Date().toISOString(),
  model:MODEL,
  sourceCount:news.length,
  executiveSummary:clean(brief.executiveSummary),
  keyThemes:(Array.isArray(brief.keyThemes)?brief.keyThemes:[])
    .slice(0,5).map(clean),
  marketPulse:(Array.isArray(brief.marketPulse)?brief.marketPulse:[])
    .slice(0,6)
    .map(x => ({name:clean(x.name),value:clean(x.value)})),
  topStories,
  marketImpact:(Array.isArray(brief.marketImpact)?brief.marketImpact:[])
    .slice(0,4)
    .map(x => ({area:clean(x.area),analysis:clean(x.analysis)})),
  news:normalize(brief.news,25)
};

await fs.mkdir(path.join(ROOT,"data/archive"),{recursive:true});

await fs.writeFile(
  path.join(ROOT,"data/latest.json"),
  JSON.stringify(output,null,2)+"\n"
);

await fs.writeFile(
  path.join(ROOT,`data/archive/${dateKST}.json`),
  JSON.stringify(output,null,2)+"\n"
);

console.log(
  `Saved ${topStories.length} top stories and ${output.news.length} related stories.`
);
```