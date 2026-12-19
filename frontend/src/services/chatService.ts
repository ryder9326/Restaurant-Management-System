
import { apiRequest } from './apiConfig';

interface ChatResponseDTO {
  reply: string;
}

export async function sendChatMessage(message: string): Promise<string> {
  const response = await apiRequest<ChatResponseDTO>('/chat', {
    method: 'POST',
    body: { message },
  });

  if (!response.success || !response.data?.reply) {
    throw new Error(response.message || 'Chatbot không thể trả lời.');
  }

  return response.data.reply;
}
