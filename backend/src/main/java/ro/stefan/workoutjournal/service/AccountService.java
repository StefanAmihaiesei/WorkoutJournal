package ro.stefan.workoutjournal.service;

import java.security.GeneralSecurityException;
import java.security.MessageDigest;
import java.security.SecureRandom;
import java.util.Base64;
import java.util.Locale;
import javax.crypto.SecretKeyFactory;
import javax.crypto.spec.PBEKeySpec;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Service;
import org.springframework.web.server.ResponseStatusException;
import ro.stefan.workoutjournal.repository.AccountRepository;

import static org.springframework.http.HttpStatus.*;

@Service
public class AccountService {
    private final AccountRepository accounts;
    private final String importCode;
    private final SecureRandom random = new SecureRandom();

    public AccountService(AccountRepository accounts, @Value("${JOURNAL_IMPORT_CODE:}") String importCode) {
        this.accounts = accounts;
        this.importCode = importCode;
    }

    public String username(long owner) {
        return accounts.username(owner);
    }

    // Existing accounts use base64(salt):base64(PBKDF2-HMAC-SHA256).
    private byte[] hash(String password, byte[] salt) {
        var spec = new PBEKeySpec(password.toCharArray(), salt, 600_000, 256);
        try {
            return SecretKeyFactory.getInstance("PBKDF2WithHmacSHA256").generateSecret(spec).getEncoded();
        } catch (GeneralSecurityException ex) {
            throw new IllegalStateException(ex);
        } finally {
            spec.clearPassword();
        }
    }

    public long register(String username, String password, String code) {
        boolean claimLegacy = code != null && !code.isBlank();
        if (claimLegacy && !importCode.equals(code)) throw new ResponseStatusException(FORBIDDEN);
        byte[] salt = new byte[16];
        random.nextBytes(salt);
        var encoder = Base64.getEncoder();
        String encoded = encoder.encodeToString(salt) + ":" + encoder.encodeToString(hash(password, salt));
        return accounts.register(username.toLowerCase(Locale.ROOT), encoded, claimLegacy)
                .orElseThrow(() -> new ResponseStatusException(CONFLICT));
    }

    public long login(String username, String password) {
        var account = accounts.login(username.toLowerCase(Locale.ROOT));
        if (account.isEmpty()) {
            hash(password, new byte[16]);
            throw new ResponseStatusException(UNAUTHORIZED);
        }
        String[] parts = account.get().passwordHash().split(":");
        var decoder = Base64.getDecoder();
        if (!MessageDigest.isEqual(decoder.decode(parts[1]), hash(password, decoder.decode(parts[0])))) {
            throw new ResponseStatusException(UNAUTHORIZED);
        }
        return account.get().id();
    }
}
