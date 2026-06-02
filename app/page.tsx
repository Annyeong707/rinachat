"use client";

import { useState, useEffect, useRef } from "react";
import { Send, Heart, AlertTriangle } from "lucide-react";
import { motion, AnimatePresence } from "framer-motion";

interface Message {
  id: number;
  role: "user" | "ai";
  content: string;
  created_at: string;
}

interface RinaState {
  affection: number;   // 0~100
  wariness: number;    // 0~100 (높을수록 경계)
  mood: string;
  memories: string[];
}

export default function RinaChat() {
  const [nickname, setNickname] = useState<string>("");
  const [nicknameInput, setNicknameInput] = useState("");
  const [messages, setMessages] = useState<Message[]>([]);
  const [input, setInput] = useState("");
  const [isLoading, setIsLoading] = useState(false);
  const [rinaState, setRinaState] = useState<RinaState | null>(null);
  const [showDisclaimer, setShowDisclaimer] = useState(true);

  const messagesEndRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  // 닉네임 로드 (localStorage)
  useEffect(() => {
    const saved = localStorage.getItem("rina_nickname");
    if (saved) {
      setNickname(saved);
    }
  }, []);

  // 채팅 로드
  useEffect(() => {
    if (!nickname) return;

    const loadChat = async () => {
      setIsLoading(true);
      try {
        const res = await fetch(`/api/chat?nickname=${encodeURIComponent(nickname)}`);
        const data = await res.json();
        if (data.messages) {
          setMessages(data.messages);
          setRinaState(data.state);
        }
      } catch (e) {
        console.error(e);
      }
      setIsLoading(false);
    };

    loadChat();
  }, [nickname]);

  // 스크롤 자동 이동
  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages]);

  // 메시지가 추가되거나 로딩이 끝나면 강제로 입력창에 포커스
  // (엔터로 보낸 후 바로 다시 타이핑할 수 있게)
  useEffect(() => {
    if (!isLoading) {
      // 렌더가 완전히 끝난 후 포커스 (가장 안정적)
      const id = window.setTimeout(() => {
        inputRef.current?.focus();
      }, 40);
      return () => window.clearTimeout(id);
    }
  }, [messages.length, isLoading]);

  // 추가 보험: 로딩이 끝나는 순간에도 포커스 시도
  useEffect(() => {
    if (!isLoading) {
      const id = window.setTimeout(() => {
        inputRef.current?.focus();
      }, 120);
      return () => window.clearTimeout(id);
    }
  }, [isLoading]);

  const saveNickname = () => {
    const trimmed = nicknameInput.trim();
    if (!trimmed) return;
    localStorage.setItem("rina_nickname", trimmed);
    setNickname(trimmed);
    setNicknameInput("");
  };

  const sendMessage = async () => {
    if (!input.trim() || !nickname || isLoading) return;

    const userMessage: Message = {
      id: Date.now(),
      role: "user",
      content: input.trim(),
      created_at: new Date().toISOString()
    };

    setMessages(prev => [...prev, userMessage]);
    const currentInput = input.trim();
    setInput("");
    setIsLoading(true);

    // 보내자마자 바로 입력창에 포커스 (엔터 후 바로 다음 입력 가능하게 - optimistic)
    setTimeout(() => {
      inputRef.current?.focus();
    }, 0);

    try {
      const res = await fetch("/api/chat", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          nickname,
          message: currentInput
        })
      });

      const data = await res.json();

      if (data.reply) {
        const aiMessage: Message = {
          id: Date.now() + 1,
          role: "ai",
          content: data.reply,
          created_at: new Date().toISOString()
        };
        setMessages(prev => [...prev, aiMessage]);
        setRinaState(data.state);
      }
    } catch (e) {
      console.error(e);
      // 에러 시 기본 응답
      setMessages(prev => [...prev, {
        id: Date.now() + 1,
        role: "ai",
        content: "……잠깐, 연결이 안 좋은 것 같아요. 다시 말해줄래요?",
        created_at: new Date().toISOString()
      }]);
    }

    setIsLoading(false);

    // AI 응답 온 후에도 확실히 포커스 (렌더 이후 + 조금 더 여유)
    setTimeout(() => {
      inputRef.current?.focus();
    }, 50);
  };

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === "Enter" && !e.shiftKey) {
      e.preventDefault();
      sendMessage();
    }
  };

  // 닉네임 선택 화면
  if (!nickname) {
    return (
      <div className="min-h-screen bg-[#fff1f7] flex items-center justify-center p-6">
        <div className="max-w-md w-full">
          <div className="text-center mb-8">
            <div className="inline-flex items-center justify-center w-20 h-20 rounded-full bg-pink-200 mb-4">
              <Heart className="w-10 h-10 text-pink-600" />
            </div>
            <h1 className="text-3xl font-bold text-[#3f2a35] mb-2">리나와의 채팅</h1>
            <p className="text-[#6b4c58]">당신은 어떤 이름으로 불리고 싶나요?</p>
          </div>

          <div className="bg-white rounded-3xl p-8 shadow-sm">
            <input
              type="text"
              value={nicknameInput}
              onChange={(e) => setNicknameInput(e.target.value)}
              onKeyDown={(e) => e.key === "Enter" && saveNickname()}
              placeholder="닉네임을 입력해주세요"
              className="w-full chat-input text-lg mb-4"
              autoFocus
            />
            <button
              onClick={saveNickname}
              disabled={!nicknameInput.trim()}
              className="w-full bg-[#ec4899] hover:bg-[#db2777] disabled:bg-pink-300 text-white font-medium py-4 rounded-2xl transition-colors text-lg"
            >
              리나와 대화 시작하기
            </button>

            <div className="mt-6 text-xs text-[#8b6b7a] leading-relaxed">
              ⚠️ 이곳의 '리나'는 AI입니다. 실제 사람이 아니며, 대화 내용은 저장됩니다.
              <br />감정적으로 몰입하기 쉬운 콘텐츠이니 주의해주세요.
            </div>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[#fff1f7] flex flex-col">
      {/* 헤더 */}
      <div className="bg-white/80 backdrop-blur border-b border-pink-200 px-4 py-3 flex items-center justify-between sticky top-0 z-10">
        <div className="flex items-center gap-3">
          <div className="w-9 h-9 rounded-full bg-gradient-to-br from-pink-400 to-pink-600 flex items-center justify-center">
            <Heart className="w-4 h-4 text-white" />
          </div>
          <div>
            <div className="font-semibold text-[#3f2a35]">리나</div>
            <div className="text-[11px] text-[#c26b8a]">도쿄 출신 · 한국 어학당 다니는 중</div>
          </div>
        </div>

        <div className="flex items-center gap-2 text-xs">
          <div className="px-3 py-1 rounded-full bg-pink-100 text-pink-700 font-medium">
            {nickname}님과 대화중
          </div>
          <button
            onClick={() => {
              if (confirm("정말 닉네임을 바꾸시겠어요? 기존 대화는 유지됩니다.")) {
                localStorage.removeItem("rina_nickname");
                window.location.reload();
              }
            }}
            className="text-[#c26b8a] hover:text-[#ec4899] px-2"
          >
            닉네임 변경
          </button>
        </div>
      </div>

      {/* AI 고지 배너 */}
      <AnimatePresence>
        {showDisclaimer && (
          <motion.div
            initial={{ opacity: 0, y: -10 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0 }}
            className="bg-[#3f2a35] text-white text-xs px-4 py-2 flex items-center gap-2"
          >
            <AlertTriangle className="w-3.5 h-3.5 flex-shrink-0" />
            <span>
              이 '리나'는 <strong>AI</strong>입니다. 실제 사람이 아니며, 당신의 대화는 영구 저장됩니다.
              감정적 의존에 주의해주세요.
            </span>
            <button onClick={() => setShowDisclaimer(false)} className="ml-auto underline opacity-70 hover:opacity-100">
              닫기
            </button>
          </motion.div>
        )}
      </AnimatePresence>

      {/* 채팅 영역 */}
      <div className="flex-1 overflow-y-auto chat-scroll px-4 py-6 space-y-4 max-w-3xl mx-auto w-full">
        {messages.length === 0 && !isLoading && (
          <div className="text-center text-[#8b6b7a] text-sm pt-10">
            리나와의 대화가 시작됩니다.<br />
            처음에는 조금 경계할 수 있어요.
          </div>
        )}

        {messages.map((msg, index) => (
          <div key={index} className={`flex ${msg.role === "user" ? "justify-end" : "justify-start"}`}>
            <div className={`max-w-[82%] px-4 py-3 text-[15px] leading-relaxed ${msg.role === "user" ? "bubble-me" : "bubble-her"}`}>
              {msg.content}
            </div>
          </div>
        ))}

        {isLoading && (
          <div className="flex justify-start">
            <div className="bubble-her px-4 py-3 text-[#8b6b7a] text-sm flex items-center gap-2">
              <span className="animate-pulse">리나가 생각 중이에요…</span>
            </div>
          </div>
        )}

        <div ref={messagesEndRef} />
      </div>

      {/* 상태 표시 (개발용, 나중에 숨길 수 있음) */}
      {rinaState && (
        <div className="px-4 py-1 text-[10px] text-[#c26b8a] flex gap-4 justify-center border-t border-pink-100 bg-white/50">
          <span>호감도: {rinaState.affection}</span>
          <span>경계심: {rinaState.wariness}</span>
          <span>무드: {rinaState.mood}</span>
          {rinaState.memories.length > 0 && <span>기억: {rinaState.memories.length}개</span>}
        </div>
      )}

      {/* 입력창 */}
      <div className="border-t border-pink-200 bg-white p-4 sticky bottom-0">
        <div className="max-w-3xl mx-auto flex gap-2">
          <input
            ref={inputRef}
            type="text"
            value={input}
            onChange={(e) => setInput(e.target.value)}
            onKeyDown={handleKeyDown}
            placeholder="리나에게 말하기…"
            className="chat-input flex-1 text-base"
            disabled={isLoading}
          />
          <button
            onClick={sendMessage}
            disabled={!input.trim() || isLoading}
            className="bg-[#ec4899] hover:bg-[#db2777] disabled:bg-pink-300 w-14 h-14 rounded-2xl flex items-center justify-center text-white transition-colors flex-shrink-0"
          >
            <Send className="w-5 h-5" />
          </button>
        </div>
        <div className="text-center text-[10px] text-[#c26b8a] mt-2">
          리나는 AI입니다. 솔직한 대화가 가능하지만, 감정적으로 조심해주세요.
        </div>
      </div>
    </div>
  );
}
