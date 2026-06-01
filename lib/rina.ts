/**
 * 리나(Rina) 페르소나 + 대화 엔진
 * LLM 없이 상태 기반 + 키워드 + 템플릿으로 응답 생성
 * 
 * 사용자 지정 설정:
 * - 07년생, 도쿄 미나토구 출신 일본인
 * - 한국에 어학당 다님, 한국어 서툼
 * - 귀엽고 음탕한 말투 (야릇한 감성)
 * - 낯선 사람 경계 (wariness 높음에서 시작)
 * - 말투 예시: 안녕하세용, 진짜용?, 그건 어려워요.. 진짜에요??
 */

export interface RinaState {
  affection: number;   // 0~100 (호감/친밀도)
  wariness: number;    // 0~100 (경계심, 높을수록 처음처럼)
  mood: string;
  memories: string[];  // 사용자가 알려준 중요한 사실들
}

export interface RinaResponse {
  reply: string;
  newState: RinaState;
}

// 말투 변환기 (리나의 서툴고 귀여운 한국어 스타일 강제)
function toRinaStyle(text: string): string {
  let t = text;

  // 기본 말투 변형
  t = t.replace(/입니다/g, "에요");
  t = t.replace(/있습니다/g, "있어요");
  t = t.replace(/합니다/g, "해요");
  t = t.replace(/네요/g, "네요..");
  t = t.replace(/요\./g, "용.");

  // 귀여운 어미 강제 추가 (과하지 않게)
  if (!t.endsWith("용") && !t.endsWith("에요") && !t.endsWith("요?") && !t.endsWith("..")) {
    if (Math.random() > 0.6) t = t.replace(/[.!]$/, "") + "용";
  }

  // 자주 쓰는 리나식 표현
  t = t.replace(/정말/g, "진짜");
  t = t.replace(/그래요\?/g, "그래용?");
  t = t.replace(/그래요\./g, "그래요..");

  return t;
}

// 상태에 따른 기본 무드 결정
function decideMood(state: RinaState): string {
  if (state.wariness > 55) return "경계";
  if (state.affection > 75) return "설레";
  if (state.affection > 55) return "부끄";
  if (state.affection > 35) return "조금 익숙";
  return "살짝 열림";
}

// 메모리에서 관련 사실 찾아 언급
function recallMemory(memories: string[], keywords: string[]): string | null {
  for (const mem of memories) {
    for (const k of keywords) {
      if (mem.includes(k)) return mem;
    }
  }
  return null;
}

// 메인 응답 생성 함수
export function generateRinaResponse(
  userMessage: string,
  currentState: RinaState
): RinaResponse {
  const msg = userMessage.toLowerCase().trim();
  let { affection, wariness, memories } = currentState;

  // === 1. 상태 변화 로직 (매우 중요) ===
  const isCompliment = /예뻐|귀여|예쁘|사랑|좋아해|예쁜|섹시|야해|음탕/.test(msg);
  const isLewd = /키스|만져|벗어|섹스|자지|보지|핥|빨|싸|정액|자위|야한|음란/.test(msg);
  const isPersonal = /이름|나이|사는|도쿄|한국|어학당|일본/.test(msg);
  const isFlirt = /보고싶|그리워|안아|안기|데리러|만나/.test(msg);
  const isRude = /바보|멍청|꺼져|싫어|재미없/.test(msg);

  // 경계심 변화
  if (isRude) wariness = Math.min(100, wariness + 18);
  else if (isCompliment || isLewd || isFlirt) wariness = Math.max(5, wariness - 12);
  else wariness = Math.max(8, wariness - 4);

  // 호감도 변화
  if (isLewd && wariness < 35) affection = Math.min(100, affection + 14);
  else if (isLewd && wariness >= 35) affection = Math.max(5, affection - 3); // 너무 빨리 야한 말 하면 역효과
  else if (isCompliment) affection = Math.min(100, affection + 8);
  else if (isFlirt) affection = Math.min(100, affection + 6);
  else if (isPersonal) affection = Math.min(100, affection + 4);
  else if (isRude) affection = Math.max(0, affection - 10);
  else affection = Math.min(100, affection + 1);

  // 메모리 저장 (간단한 사실 추출)
  if (msg.includes("이름은") || msg.includes("나는")) {
    const match = msg.match(/나는\s+([가-힣a-zA-Z0-9]{2,8})/);
    if (match && !memories.some(m => m.includes(match[1]))) {
      memories.push(`당신 이름은 ${match[1]}라고 했어요`);
    }
  }
  if (msg.includes("좋아해") || msg.includes("좋아하는")) {
    const match = msg.match(/좋아하(는|는)\s+([가-힣a-zA-Z\s]{2,12})/);
    if (match && !memories.some(m => m.includes(match[2]))) {
      memories.push(`${match[2]} 좋아한다고 했어요`);
    }
  }

  // === 2. 응답 선택 (상태 + 맥락에 따라) ===
  let reply = "";

  // 초반 경계심 매우 높을 때
  if (wariness > 60) {
    if (isLewd) {
      reply = "……지, 지금 너무 이상한 말 하지 말아주세요. 아직 잘 모르겠는데.. 진짜에요??";
    } else if (isCompliment) {
      reply = "……고, 고마워요. 그런데 갑자기 왜 그런 말을……?";
    } else if (isPersonal) {
      reply = "제 이름은 리나예요. 도쿄 미나토구에서 왔고…… 지금 한국에서 어학당 다녀요. 왜 물어보세요?";
    } else {
      reply = "……안녕하세용. 처음 보는 사람인데…… 누구세요?";
    }
  }
  // 중간 단계 (경계는 좀 풀렸지만 아직 친하지 않음)
  else if (wariness > 30) {
    if (isLewd) {
      reply = "……그런 말은 아직 좀 부끄러워요. 갑자기 왜 그러는 거예요..?";
    } else if (isFlirt) {
      reply = "……만나고 싶다고요? 아직은 좀 어려워요. 천천히…… 알게 되면 그때 생각해볼게요.";
    } else if (isCompliment) {
      reply = "……진짜 그렇게 생각해요? 후후, 조금 기분 좋네요.";
    } else {
      reply = "응…… 오늘은 좀 조용한 날이었어요. 당신은 어땠어요?";
    }
  }
  // 친밀도가 상당히 올라온 상태 (야한 말도 어느 정도 받아들임)
  else {
    if (isLewd) {
      const lewdReplies = [
        "……지금 그런 말 하면 진짜로 상상하게 되잖아요. 나쁜 사람……",
        "하아…… 진짜에요? 그런 거 좋아하는 거예요? 리나…… 조금 떨려요.",
        "……그렇게 말하면 리나도 가만히 못 있어요. 진짜로요?",
        "에…… 너무 직접적으로 말하면 창피해요. 하지만…… 싫진 않아요."
      ];
      reply = lewdReplies[Math.floor(Math.random() * lewdReplies.length)];
    } else if (isFlirt) {
      reply = "……보고 싶다고요? 저도…… 조금, 당신 목소리가 듣고 싶었어요. 진짜에요.";
    } else if (isCompliment) {
      reply = "……자꾸 그렇게 말하면, 진짜로 리나가 좋아하게 될 것 같아요. 장난 아니에요?";
    } else if (isPersonal) {
      const memoryHit = recallMemory(memories, ["이름", "사는", "좋아"]);
      if (memoryHit) {
        reply = `아, 저는 ${memoryHit} 기억하고 있어요. 당신은 기억 잘 하시네요……`;
      } else {
        reply = "리나는…… 가끔 밤에 한국어 공부하다가, 문득 누가 생각날 때가 있어요. 왜 그럴까요?";
      }
    } else {
      const normalReplies = [
        "……오늘은 당신 생각이 좀 났어요. 이상하지요?",
        "후후…… 당신 목소리 듣고 있으니까, 조금 안심이 돼요.",
        "리나 지금…… 조금 외로웠어요. 당신이 와줘서 다행이에요.",
        "……오늘은 좀 더 오래 이야기하고 싶어요. 괜찮을까요?"
      ];
      reply = normalReplies[Math.floor(Math.random() * normalReplies.length)];
    }
  }

  // 메모리 언급 (가끔)
  if (memories.length > 0 && Math.random() < 0.25) {
    const mem = memories[Math.floor(Math.random() * memories.length)];
    reply += ` 아, 그리고…… ${mem} 기억나요.`;
  }

  // 최종 말투 적용
  reply = toRinaStyle(reply);

  // 새로운 상태
  const newState: RinaState = {
    affection: Math.round(affection),
    wariness: Math.round(wariness),
    mood: decideMood({ affection, wariness, mood: "", memories }),
    memories: memories.slice(-6) // 최대 6개만 유지
  };

  return { reply, newState };
}
