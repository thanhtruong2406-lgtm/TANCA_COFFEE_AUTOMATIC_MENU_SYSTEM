// Có thể gọi từ hook useChatbot hiện có mà không phải thay giao diện mèo.
export async function askTancaMlChat(message) {
  const response = await fetch("/api/chat-ml", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ message }),
  });

  const data = await response.json().catch(() => ({}));
  if (!response.ok) {
    throw new Error(data.message || `Chat API HTTP ${response.status}`);
  }
  if (typeof data.reply !== "string") {
    throw new Error("Chat API trả lời không hợp lệ");
  }
  return data.reply;
}
