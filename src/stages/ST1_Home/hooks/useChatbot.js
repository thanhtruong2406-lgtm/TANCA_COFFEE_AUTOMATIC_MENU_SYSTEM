
import { useRef, useState } from "react";

const INITIAL_MESSAGES = [
  {
    id: "welcome",
    role: "assistant",
    text: "Konnichiwa! 🐱 Mình là TANCA Assistant. Bạn muốn tìm món nào hôm nay?",
  },
];

export default function useChatbot() {
  const [messages, setMessages] = useState(INITIAL_MESSAGES);
  const [input, setInput] = useState("");
  const [isLoading, setIsLoading] = useState(false);

  const counterRef = useRef(0);
  const busyRef = useRef(false);
  const lastProductIdRef = useRef(null);

  async function sendMessage(value = input) {
    const message = String(value || "").trim();

    if (!message || busyRef.current) return;

    if (message.length > 400) {
      setMessages((prev) => [
        ...prev,
        {
          id: `warning-${++counterRef.current}`,
          role: "assistant",
          text: "Câu hỏi tối đa 400 ký tự nhé!",
        },
      ]);
      return;
    }

    busyRef.current = true;
    setIsLoading(true);
    setInput("");

    const id = ++counterRef.current;

    setMessages((prev) => [
      ...prev,
      {
        id: `user-${id}`,
        role: "user",
        text: message,
      },
      {
        id: `answer-${id}`,
        role: "assistant",
        text: "Mình đang kiểm tra thông tin TANCA...",
        pending: true,
      },
    ]);

    try {
      // Không gửi số điện thoại hoặc email lên API chat
      const containsPrivateData =
        /(?:\+?84|0)(?:[\s.-]?\d){9,10}\b/.test(message) ||
        /[^\s@]+@[^\s@]+\.[^\s@]+/.test(message);

      if (containsPrivateData) {
        setMessages((prev) =>
          prev.map((item) =>
            item.id === `answer-${id}`
              ? {
                  ...item,
                  pending: false,
                  text: "Bạn vui lòng không gửi thông tin cá nhân vào chatbot. Hãy nhập số điện thoại và địa chỉ ở trang thanh toán để bảo vệ quyền riêng tư.",
                }
              : item
          )
        );
        return;
      }

      const response = await fetch("/api/chat", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          message,
          lastProductId: lastProductIdRef.current,
        }),
      });

      const data = await response.json();

      if (!response.ok) {
        throw new Error(
          data.reply || "Chatbot chưa phản hồi được."
        );
      }

      lastProductIdRef.current =
        Number.isSafeInteger(data.lastProductId)
          ? data.lastProductId
          : null;

      setMessages((prev) =>
        prev.map((item) =>
          item.id === `answer-${id}`
            ? {
                ...item,
                text: data.reply,
                pending: false,
              }
            : item
        )
      );
    } catch (error) {
      setMessages((prev) =>
        prev.map((item) =>
          item.id === `answer-${id}`
            ? {
                ...item,
                text: error.message ||
                  "Mình chưa thể kết nối hệ thống TANCA.",
                pending: false,
              }
            : item
        )
      );
    } finally {
      busyRef.current = false;
      setIsLoading(false);
    }
  }

  return {
    messages,
    input,
    setInput,
    sendMessage,
    isLoading,
  };
}
