
package restaurant.modules.chatbot.exception;

import org.springframework.http.HttpStatusCode;

public class ChatException extends RuntimeException {

    private final HttpStatusCode statusCode;

    public ChatException(
            String message,
            HttpStatusCode statusCode,
            Throwable cause
    ) {
        super(message, cause);
        this.statusCode = statusCode;
    }

    public HttpStatusCode getStatusCode() {
        return statusCode;
    }
}