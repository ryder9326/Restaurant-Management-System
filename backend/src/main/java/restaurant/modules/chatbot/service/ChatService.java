package restaurant.modules.chatbot.service;

import restaurant.modules.chatbot.dto.ChatRequestDTO;
import restaurant.modules.chatbot.dto.ChatResponseDTO;

public interface ChatService {

    ChatResponseDTO chat(ChatRequestDTO request);
}
