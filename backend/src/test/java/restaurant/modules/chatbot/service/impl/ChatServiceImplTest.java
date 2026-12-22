package restaurant.modules.chatbot.service.impl;

import com.fasterxml.jackson.databind.ObjectMapper;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.data.domain.PageRequest;
import org.springframework.http.HttpMethod;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.test.util.ReflectionTestUtils;
import org.springframework.test.web.client.MockRestServiceServer;
import org.springframework.web.client.RestClient;
import restaurant.common.response.PageResponse;
import restaurant.modules.billing.service.BillingAndAnalyticsService;
import restaurant.modules.chatbot.dto.ChatRequestDTO;
import restaurant.modules.chatbot.dto.ChatResponseDTO;
import restaurant.modules.chatbot.exception.ChatException;
import restaurant.modules.menuorder.dto.ThucDonDTO;
import restaurant.modules.menuorder.service.MenuOrderService;
import restaurant.modules.reservation.service.ReservationService;

import java.util.List;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.verifyNoInteractions;
import static org.mockito.Mockito.when;
import static org.springframework.test.web.client.match.MockRestRequestMatchers.method;
import static org.springframework.test.web.client.match.MockRestRequestMatchers.requestTo;
import static org.springframework.test.web.client.response.MockRestResponseCreators.withStatus;
import static org.springframework.test.web.client.response.MockRestResponseCreators.withSuccess;

@ExtendWith(MockitoExtension.class)
class ChatServiceImplTest {

    @Mock
    private MenuOrderService menuOrderService;

    @Mock
    private ReservationService reservationService;

    @Mock
    private BillingAndAnalyticsService billingAndAnalyticsService;

    private MockRestServiceServer mockServer;
    private ChatServiceImpl chatService;

    @BeforeEach
    void setUp() {
        RestClient.Builder builder = RestClient.builder()
                .baseUrl("https://api.groq.com/openai");
        mockServer = MockRestServiceServer.bindTo(builder).build();

        chatService = new ChatServiceImpl(
                builder.build(),
                menuOrderService,
                reservationService,
                billingAndAnalyticsService,
                new ObjectMapper()
        );
        ReflectionTestUtils.setField(chatService, "apiKey", "test-groq-key");
        ReflectionTestUtils.setField(chatService, "model", "openai/gpt-oss-120b");
    }

    private ChatRequestDTO createRequest(String message) {
        ChatRequestDTO dto = new ChatRequestDTO();
        dto.setMessage(message);
        return dto;
    }

    private void stubEmptyRestaurantData() {
        when(menuOrderService.getAllMenuItems(any(PageRequest.class)))
                .thenReturn(PageResponse.<ThucDonDTO>builder().content(List.of()).build());
        when(reservationService.getAllTables()).thenReturn(List.of());
        when(billingAndAnalyticsService.getBestSellingDishes()).thenReturn(List.of());
        when(billingAndAnalyticsService.getRevenueStatsByArea()).thenReturn(List.of());
        when(billingAndAnalyticsService.getAllPaymentDetails()).thenReturn(List.of());
    }

    @Test
    void chat_shouldThrowServiceUnavailable_whenApiKeyMissing() {
        ReflectionTestUtils.setField(chatService, "apiKey", "   ");

        ChatException ex = assertThrows(
                ChatException.class,
                () -> chatService.chat(createRequest("Có bàn nào trống không?"))
        );

        assertEquals(HttpStatus.SERVICE_UNAVAILABLE, ex.getStatusCode());
        verifyNoInteractions(menuOrderService, reservationService, billingAndAnalyticsService);
    }

    @Test
    void chat_shouldThrowInternalServerError_whenFetchingRestaurantDataFails() {
        when(menuOrderService.getAllMenuItems(any(PageRequest.class)))
                .thenThrow(new RuntimeException("DB error"));

        ChatException ex = assertThrows(
                ChatException.class,
                () -> chatService.chat(createRequest("Thực đơn hôm nay có gì?"))
        );

        assertEquals(HttpStatus.INTERNAL_SERVER_ERROR, ex.getStatusCode());
    }

    @Test
    void chat_shouldReturnReply_whenGroqReturnsValidResponse() {
        stubEmptyRestaurantData();
        String groqResponse = """
                {
                  "choices": [
                    {
                      "message": {
                        "content": "Hiện nhà hàng còn 3 bàn trống."
                      }
                    }
                  ]
                }
                """;

        mockServer.expect(requestTo("https://api.groq.com/openai/v1/chat/completions"))
                .andExpect(method(HttpMethod.POST))
                .andRespond(withSuccess(groqResponse, MediaType.APPLICATION_JSON));

        ChatResponseDTO response = chatService.chat(createRequest("Có bàn nào trống không?"));

        assertEquals("Hiện nhà hàng còn 3 bàn trống.", response.getReply());
        mockServer.verify();
    }

    @Test
    void chat_shouldThrowBadGateway_whenGroqReturnsEmptyChoices() {
        stubEmptyRestaurantData();

        mockServer.expect(requestTo("https://api.groq.com/openai/v1/chat/completions"))
                .andExpect(method(HttpMethod.POST))
                .andRespond(withSuccess("{\"choices\":[]}", MediaType.APPLICATION_JSON));

        ChatException ex = assertThrows(
                ChatException.class,
                () -> chatService.chat(createRequest("Món nào bán chạy nhất?"))
        );

        assertEquals(HttpStatus.BAD_GATEWAY, ex.getStatusCode());
        mockServer.verify();
    }

    @Test
    void chat_shouldThrowTooManyRequests_whenGroqReturns429() {
        stubEmptyRestaurantData();

        mockServer.expect(requestTo("https://api.groq.com/openai/v1/chat/completions"))
                .andExpect(method(HttpMethod.POST))
                .andRespond(withStatus(HttpStatus.TOO_MANY_REQUESTS)
                        .contentType(MediaType.APPLICATION_JSON)
                        .body("{\"error\":\"rate_limit\"}"));

        ChatException ex = assertThrows(
                ChatException.class,
                () -> chatService.chat(createRequest("Doanh thu theo khu vực?"))
        );

        assertEquals(HttpStatus.TOO_MANY_REQUESTS, ex.getStatusCode());
        mockServer.verify();
    }
}