import { FormEvent, useEffect, useRef, useState } from 'react';
import { sendChatMessage } from '../../services/chatService';
import './ChatbotWidget.css';
import ReactMarkdown from 'react-markdown';

interface Message {
  id: number;
  role: 'user' | 'assistant';
  content: string;
}

export function ChatbotWidget() {
  const [isOpen, setIsOpen] = useState(false);
  const [input, setInput] = useState('');
  const [loading, setLoading] = useState(false);

  const [messages, setMessages] = useState<Message[]>([
    {
      id: 1,
      role: 'assistant',
      content:
        'Xin chào! Tôi là trợ lý AI của nhà hàng. Bạn muốn tìm hiểu món ăn hoặc giá thực đơn nào?',
    },
  ]);

  const bottomRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages, loading]);

  const handleSubmit = async (event: FormEvent) => {
    event.preventDefault();

    const question = input.trim();

    if (!question || loading) return;

    const userMessage: Message = {
      id: Date.now(),
      role: 'user',
      content: question,
    };

    setMessages((prev) => [...prev, userMessage]);
    setInput('');
    setLoading(true);

    try {
      const reply = await sendChatMessage(question);

      setMessages((prev) => [
        ...prev,
        {
          id: Date.now() + 1,
          role: 'assistant',
          content: reply,
        },
      ]);
    } catch (error) {
      setMessages((prev) => [
        ...prev,
        {
          id: Date.now() + 1,
          role: 'assistant',
          content:
            error instanceof Error
              ? error.message
              : 'Đã xảy ra lỗi. Vui lòng thử lại.',
        },
      ]);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="chatbot-container">
      {isOpen && (
        <div className="chatbot-window">
          <div className="chatbot-header">
            <div>
              <div className="chatbot-title">Trợ lý nhà hàng</div>
              <div className="chatbot-status">
                <span className="chatbot-status-dot" />
                Tư vấn thực đơn
              </div>
            </div>

            <button
              className="chatbot-close"
              onClick={() => setIsOpen(false)}
              aria-label="Đóng chatbot"
            >
              ×
            </button>
          </div>

          <div className="chatbot-messages">
            {messages.map((message) => (
              <div
                key={message.id}
                className={`chatbot-message ${message.role}`}
              >
                <ReactMarkdown>{message.content}</ReactMarkdown>
              </div>
            ))}

            {loading && (
              <div className="chatbot-message assistant">
                Đang suy nghĩ...
              </div>
            )}

            <div ref={bottomRef} />
          </div>

          <form className="chatbot-input-area" onSubmit={handleSubmit}>
            <input
              value={input}
              onChange={(event) => setInput(event.target.value)}
              placeholder="Nhập câu hỏi của bạn..."
              maxLength={2000}
              disabled={loading}
            />

            <button
              type="submit"
              disabled={!input.trim() || loading}
            >
              Gửi
            </button>
          </form>
        </div>
      )}

      {!isOpen && (
        <button
          className="chatbot-toggle"
          onClick={() => setIsOpen(true)}
          aria-label="Mở chatbot"
        >
          💬
        </button>
      )}
    </div>
  );
}
