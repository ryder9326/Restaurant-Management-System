import { FormEvent, useEffect, useRef, useState } from 'react';
import { sendChatMessage } from '../../services/chatService';
import './ChatbotWidget.css';
import ReactMarkdown from 'react-markdown';

interface Message {
  id: number;
  role: 'user' | 'assistant';
  content: string;
}

function ChatBubbleIcon() {
  return (
    <svg
      width="24"
      height="24"
      viewBox="0 0 24 24"
      fill="none"
      aria-hidden="true"
    >
      <path
        d="M12 3.75C6.89 3.75 2.75 7.36 2.75 11.81C2.75 13.86 3.63 15.73 5.08 17.15L4.32 20.12C4.24 20.43 4.56 20.7 4.85 20.56L7.95 19.07C9.2 19.53 10.57 19.87 12 19.87C17.11 19.87 21.25 16.26 21.25 11.81C21.25 7.36 17.11 3.75 12 3.75Z"
        stroke="currentColor"
        strokeWidth="1.8"
        strokeLinejoin="round"
      />
      <circle cx="8.75" cy="11.8" r="1.15" fill="currentColor" />
      <circle cx="12" cy="11.8" r="1.15" fill="currentColor" />
      <circle cx="15.25" cy="11.8" r="1.15" fill="currentColor" />
    </svg>
  );
}

function BotMiniIcon() {
  return (
    <svg
      width="15"
      height="15"
      viewBox="0 0 24 24"
      fill="none"
      aria-hidden="true"
    >
      <path
        d="M12 3V6M8.5 9.5H15.5C17.16 9.5 18.5 10.84 18.5 12.5V16.5C18.5 18.16 17.16 19.5 15.5 19.5H8.5C6.84 19.5 5.5 18.16 5.5 16.5V12.5C5.5 10.84 6.84 9.5 8.5 9.5Z"
        stroke="currentColor"
        strokeWidth="1.8"
        strokeLinecap="round"
      />
      <circle cx="9.8" cy="14.2" r="1.1" fill="currentColor" />
      <circle cx="14.2" cy="14.2" r="1.1" fill="currentColor" />
    </svg>
  );
}

function SendIcon() {
  return (
    <svg
      width="17"
      height="17"
      viewBox="0 0 24 24"
      fill="none"
      aria-hidden="true"
    >
      <path
        d="M20.5 3.5L10.8 13.2M20.5 3.5L14.2 20.5L10.8 13.2M20.5 3.5L3.5 9.8L10.8 13.2"
        stroke="currentColor"
        strokeWidth="1.9"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

function CloseIcon() {
  return (
    <svg
      width="18"
      height="18"
      viewBox="0 0 24 24"
      fill="none"
      aria-hidden="true"
    >
      <path
        d="M6 6L18 18M18 6L6 18"
        stroke="currentColor"
        strokeWidth="2"
        strokeLinecap="round"
      />
    </svg>
  );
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
        'Xin chào! Tôi là trợ lý AI quản lý nhà hàng. Tôi có thể hỗ trợ bạn tra cứu thông tin thực đơn và các hoạt động kinh doanh. Bạn cần hỗ trợ gì?',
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
            <div className="chatbot-header-left">
              <div className="chatbot-header-avatar">
                <BotMiniIcon />
              </div>
              <div>
                <div className="chatbot-title">Trợ lý nhà hàng</div>
                <div className="chatbot-status">
                  <span className="chatbot-status-dot" />
                  Tư vấn thực đơn
                </div>
              </div>
            </div>

            <button
              type="button"
              className="chatbot-close"
              onClick={() => setIsOpen(false)}
              aria-label="Đóng chatbot"
            >
              <CloseIcon />
            </button>
          </div>

          <div className="chatbot-messages">
            {messages.map((message) => (
              <div
                key={message.id}
                className={`chatbot-message-row ${message.role}`}
              >
                {message.role === 'assistant' && (
                  <div className="chatbot-msg-avatar" aria-hidden="true">
                    <BotMiniIcon />
                  </div>
                )}

                <div className={`chatbot-message ${message.role}`}>
                  <ReactMarkdown>{message.content}</ReactMarkdown>
                </div>
              </div>
            ))}

            {loading && (
              <div className="chatbot-message-row assistant">
                <div className="chatbot-msg-avatar" aria-hidden="true">
                  <BotMiniIcon />
                </div>
                <div className="chatbot-message assistant chatbot-typing">
                  <span />
                  <span />
                  <span />
                </div>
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
              aria-label="Gửi tin nhắn"
            >
              <SendIcon />
            </button>
          </form>
        </div>
      )}

      {!isOpen && (
        <button
          type="button"
          className="chatbot-toggle"
          onClick={() => setIsOpen(true)}
          aria-label="Mở chatbot"
        >
          <ChatBubbleIcon />
        </button>
      )}
    </div>
  );
}