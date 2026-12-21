
package restaurant.modules.chatbot.config;

import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.http.client.SimpleClientHttpRequestFactory;
import org.springframework.web.client.RestClient;

import java.time.Duration;

@Configuration
public class GeminiConfig {

    @Bean
    public RestClient geminiRestClient(RestClient.Builder builder) {

        SimpleClientHttpRequestFactory requestFactory =
                new SimpleClientHttpRequestFactory();

        // Thời gian thiết lập kết nối
        requestFactory.setConnectTimeout(Duration.ofSeconds(15));

        // Thời gian tối đa chờ Gemini trả dữ liệu
        requestFactory.setReadTimeout(Duration.ofSeconds(120));

        return builder
                .baseUrl("https://generativelanguage.googleapis.com")
                .requestFactory(requestFactory)
                .build();
    }
}
