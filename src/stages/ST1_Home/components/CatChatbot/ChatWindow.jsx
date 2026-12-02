
import { useEffect, useRef } from "react";
import { motion } from "motion/react";
import { X, Send } from "lucide-react";

const QUICK_OPTIONS = [
  "Cà phê",
  "Matcha",
  "Trà trái cây",
  "Detox",
];

function ChatWindow({
  messages = [],
  input,
  setInput,
  sendMessage,
  onClose,
  isLoading = false,
}) {
  const messagesEndRef = useRef(null);

  // Tự cuộn xuống khi có tin nhắn mới
  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({
      behavior: "smooth",
      block: "end",
    });
  }, [messages]);

  const handleSubmit = (event) => {
    event.preventDefault();

    if (!input.trim() || isLoading) return;

    sendMessage();
  };

  return (
    <motion.section
      initial={{ opacity: 0, scale: 0.95, y: 15 }}
      animate={{ opacity: 1, scale: 1, y: 0 }}
      exit={{ opacity: 0, scale: 0.95, y: 15 }}
      transition={{ duration: 0.25 }}
      aria-label="TANCA Assistant"
      className="
        absolute bottom-4 right-4 z-50
        flex h-[480px] max-h-[75svh]
        w-[calc(100%-2rem)] max-w-[360px]
        flex-col overflow-hidden rounded-3xl
        border border-brown/20
        bg-[#FFF8ED] shadow-2xl
        sm:bottom-6 sm:right-6
      "
    >
      {/* HEADER */}
      <div className="flex shrink-0 items-center gap-3 bg-brown p-4 text-white">
        <img
          src="/images/ST1/home/tanca-mascot.png"
          alt="TANCA Assistant"
          className="h-12 w-12 rounded-full bg-beige object-contain p-1"
        />

        <div className="flex-1">
          <h2 className="font-bold">
            TANCA Assistant
          </h2>
          <p className="text-xs text-white/80">
            Trợ lý đồ uống của bạn
          </p>
        </div>

        <button
          type="button"
          onClick={onClose}
          aria-label="Đóng chatbot"
          className="rounded-full p-2 hover:bg-white/20"
        >
          <X size={20} />
        </button>
      </div>

      {/* DANH SÁCH TIN NHẮN */}
      <div
        aria-live="polite"
        className="min-h-0 flex-1 space-y-3 overflow-y-auto p-4"
      >
        {messages.map((message, index) => (
          <div
            key={message.id ?? index}
            className={`flex ${
              message.role === "user"
                ? "justify-end"
                : "justify-start"
            }`}
          >
            <div
              className={`
                max-w-[85%] break-words
                whitespace-pre-line rounded-2xl
                px-4 py-3 text-sm leading-relaxed
                transition-all duration-200
                ${
                  message.pending
                    ? "animate-pulse opacity-70"
                    : ""
                }
                ${
                  message.role === "user"
                    ? "bg-brown text-white"
                    : "bg-[#EEDFCB] text-brown"
                }
              `}
            >
              {message.text}
            </div>
          </div>
        ))}

        <div ref={messagesEndRef} />
      </div>

      {/* GỢI Ý NHANH */}
      <div className="flex shrink-0 flex-wrap gap-2 px-3 pb-3">
        {QUICK_OPTIONS.map((option) => (
          <button
            key={option}
            type="button"
            disabled={isLoading}
            onClick={() => sendMessage(option)}
            className="
              rounded-full border border-brown/30
              px-3 py-1.5 text-xs text-brown
              transition-colors
              hover:bg-brown hover:text-white
              disabled:cursor-not-allowed
              disabled:opacity-50
            "
          >
            {option}
          </button>
        ))}
      </div>

      {/* NHẬP TIN NHẮN */}
      <form
        onSubmit={handleSubmit}
        className="
          flex shrink-0 items-center gap-2
          border-t border-brown/10 p-3
        "
      >
        <input
          type="text"
          value={input}
          onChange={(event) =>
            setInput(event.target.value)
          }
          maxLength={400}
          placeholder="Nhập tin nhắn..."
          aria-label="Nội dung tin nhắn"
          className="
            min-w-0 flex-1 rounded-full
            bg-beige px-4 py-3 text-sm
            text-brown outline-none
            focus:ring-1 focus:ring-brown
          "
        />

        <button
          type="submit"
          disabled={isLoading || !input.trim()}
          aria-label="Gửi tin nhắn"
          className="
            rounded-full bg-brown p-3 text-white
            transition-colors
            hover:bg-[#4B3528]
            disabled:cursor-not-allowed
            disabled:opacity-40
          "
        >
          <Send size={18} />
        </button>
      </form>
    </motion.section>
  );
}

export default ChatWindow;
