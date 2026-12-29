package ro.stefan.workoutjournal.service;

import jakarta.servlet.http.HttpServletRequest;
import org.springframework.stereotype.Component;
import org.springframework.web.server.ResponseStatusException;
import static org.springframework.http.HttpStatus.UNAUTHORIZED;

@Component
public class CurrentUser {
    private final HttpServletRequest request;

    public CurrentUser(HttpServletRequest request) {
        this.request = request;
    }

    public void signIn(long id) {
        logout();
        request.getSession().setAttribute("user", id);
    }

    public void logout() {
        var session = request.getSession(false);
        if (session != null) session.invalidate();
    }

    public long id() {
        var session = request.getSession(false);
        if (session == null || !(session.getAttribute("user") instanceof Long id))
            throw new ResponseStatusException(UNAUTHORIZED);
        return id;
    }
}
