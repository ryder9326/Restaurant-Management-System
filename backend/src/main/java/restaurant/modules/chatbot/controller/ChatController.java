
package restaurant.modules.chatbot.controller;

import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;
import restaurant.common.response.ApiResponse;
import restaurant.modules.chatbot.dto.ChatRequestDTO;
import restaurant.modules.chatbot.dto.ChatResponseDTO;
import restaurant.modules.chatbot.service.ChatService;

@RestController
@RequestMapping("/chat")
@RequiredArgsConstructor
public class ChatController {

    private final ChatService chatService;

    @PostMapping
    public ResponseEntity<ApiResponse<ChatResponseDTO>> chat(
            @Valid @RequestBody ChatRequestDTO request
    ) {
        ChatResponseDTO response = chatService.chat(request);

        return ResponseEntity.ok(
                ApiResponse.success(
                        response,
                        "Chatbot trả lời thành công"
                )
        );
    }
}
