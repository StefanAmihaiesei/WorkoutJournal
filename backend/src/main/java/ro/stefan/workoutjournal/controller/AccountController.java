package ro.stefan.workoutjournal.controller;

import jakarta.validation.Valid;
import jakarta.validation.constraints.*;
import org.springframework.http.HttpHeaders;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;
import ro.stefan.workoutjournal.dto.JournalExport;
import ro.stefan.workoutjournal.service.AccountService;
import ro.stefan.workoutjournal.service.CurrentUser;
import ro.stefan.workoutjournal.service.JournalService;

@RestController
@RequestMapping("/api/account")
public class AccountController {
    private final AccountService accounts;
    private final CurrentUser user;
    private final JournalService journal;

    public AccountController(AccountService accounts, CurrentUser user, JournalService journal) {
        this.accounts = accounts;
        this.user = user;
        this.journal = journal;
    }

    public record Credentials(@NotNull @Pattern(regexp="[a-zA-Z0-9._-]{3,40}") String username,
                              @NotNull @Size(min=10,max=128) String password, @Size(max=256) String code) {}

    @GetMapping
    public String account() {
        return accounts.username(user.id());
    }

    @GetMapping("/export")
    public ResponseEntity<JournalExport> export() {
        return ResponseEntity.ok()
                .header(HttpHeaders.CONTENT_DISPOSITION, "attachment; filename=\"workout-journal.json\"")
                .body(journal.export());
    }

    @PostMapping("/register")
    public void register(@Valid @RequestBody Credentials input) {
        user.signIn(accounts.register(input.username(), input.password(), input.code()));
    }

    @PostMapping("/login")
    public void login(@Valid @RequestBody Credentials input) {
        user.signIn(accounts.login(input.username(), input.password()));
    }

    @PostMapping("/logout")
    public void logout() {
        user.logout();
    }
}
