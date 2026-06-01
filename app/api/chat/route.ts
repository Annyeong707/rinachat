import { NextRequest, NextResponse } from "next/server";
import db from "@/lib/db";
import { generateRinaResponse, RinaState } from "@/lib/rina";

// 사용자 가져오기 또는 생성
function getOrCreateUser(nickname: string) {
  let user = db.prepare("SELECT * FROM users WHERE nickname = ?").get(nickname) as any;
  if (!user) {
    const info = db.prepare("INSERT INTO users (nickname) VALUES (?)").run(nickname);
    user = { id: info.lastInsertRowid, nickname };
  }
  return user;
}

// 대화 가져오기 또는 생성
function getOrCreateConversation(userId: number) {
  let conv = db.prepare(
    "SELECT * FROM conversations WHERE user_id = ? ORDER BY started_at DESC LIMIT 1"
  ).get(userId) as any;

  if (!conv) {
    const info = db.prepare("INSERT INTO conversations (user_id) VALUES (?)").run(userId);
    conv = { id: info.lastInsertRowid, user_id: userId };
  }
  return conv;
}

// 상태 가져오기
function getState(userId: number): RinaState {
  const row = db.prepare("SELECT * FROM rina_state WHERE user_id = ?").get(userId) as any;
  if (row) {
    return {
      affection: row.affection,
      wariness: row.wariness,
      mood: row.mood,
      memories: JSON.parse(row.memories || "[]")
    };
  }
  return {
    affection: 12,
    wariness: 68,
    mood: "경계",
    memories: []
  };
}

// 상태 저장
function saveState(userId: number, state: RinaState) {
  const now = new Date().toISOString();
  db.prepare(`
    INSERT INTO rina_state (user_id, affection, wariness, mood, memories, last_interaction, updated_at)
    VALUES (?, ?, ?, ?, ?, ?, ?)
    ON CONFLICT(user_id) DO UPDATE SET
      affection = excluded.affection,
      wariness = excluded.wariness,
      mood = excluded.mood,
      memories = excluded.memories,
      last_interaction = excluded.last_interaction,
      updated_at = excluded.updated_at
  `).run(
    userId,
    state.affection,
    state.wariness,
    state.mood,
    JSON.stringify(state.memories),
    now,
    now
  );
}

// 메시지 저장
function saveMessage(conversationId: number, role: "user" | "ai", content: string) {
  db.prepare(
    "INSERT INTO messages (conversation_id, role, content) VALUES (?, ?, ?)"
  ).run(conversationId, role, content);
}

// GET: 채팅 기록 + 현재 상태 불러오기
export async function GET(request: NextRequest) {
  const { searchParams } = new URL(request.url);
  const nickname = searchParams.get("nickname");

  if (!nickname) {
    return NextResponse.json({ error: "nickname required" }, { status: 400 });
  }

  const user = getOrCreateUser(nickname);
  const conv = getOrCreateConversation(user.id);
  const state = getState(user.id);

  const messages = db
    .prepare(
      "SELECT id, role, content, created_at FROM messages WHERE conversation_id = ? ORDER BY created_at ASC"
    )
    .all(conv.id) as any[];

  if (messages.length === 0) {
    const firstMessage = "……안녕하세용. 처음 보는 사람인데…… 누구세요?";
    saveMessage(conv.id, "ai", firstMessage);
    return NextResponse.json({
      messages: [
        {
          id: 1,
          role: "ai",
          content: firstMessage,
          created_at: new Date().toISOString()
        }
      ],
      state
    });
  }

  return NextResponse.json({ messages, state });
}

// POST: 메시지 보내기 + 리나 응답 받기
export async function POST(request: NextRequest) {
  const body = await request.json();
  const { nickname, message } = body;

  if (!nickname || !message) {
    return NextResponse.json({ error: "nickname and message required" }, { status: 400 });
  }

  const user = getOrCreateUser(nickname);
  const conv = getOrCreateConversation(user.id);
  const currentState = getState(user.id);

  // 사용자 메시지 저장
  saveMessage(conv.id, "user", message);

  // 리나 응답 생성
  const { reply, newState } = generateRinaResponse(message, currentState);

  // 리나 메시지 저장
  saveMessage(conv.id, "ai", reply);

  // 상태 저장
  saveState(user.id, newState);

  return NextResponse.json({
    reply,
    state: newState
  });
}
saveState(user.id, newState);

  return NextResponse.json({
    reply,
    state: newState
  });
}
