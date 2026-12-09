package com.intellectt.controller;

import com.intellectt.config.AuthUser;
import com.intellectt.model.BookAccessResponse;
import com.intellectt.model.BookRequest;
import com.intellectt.model.BookResponse;
import com.intellectt.model.UserResponse;
import com.intellectt.services.AuditService;
import com.intellectt.services.BookService;
import com.intellectt.services.UserService;
import jakarta.validation.Valid;
import java.util.List;
import org.springframework.http.HttpHeaders;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;
import org.springframework.web.multipart.MultipartFile;

/**
 * Book (sheet) endpoints. All require a valid token. Visibility and edit rights
 * are enforced per book: the owner has full control, an admin can do anything,
 * and other users see a book only when granted VIEW or WRITE access.
 */
@RestController
@RequestMapping("/api/books")
public class BookController {

    private final BookService bookService;
    private final AuditService auditService;
    private final UserService userService;

    public BookController(BookService bookService, AuditService auditService, UserService userService) {
        this.bookService = bookService;
        this.auditService = auditService;
        this.userService = userService;
    }

    private boolean isAdmin(AuthUser user) {
        return "ADMIN".equals(user.role());
    }

    /** Books the user owns or has been given access to (all, for an admin). */
    @GetMapping
    public List<BookResponse> list(@AuthenticationPrincipal AuthUser user) {
        return bookService.listBooks(user.userId(), isAdmin(user));
    }

    /** Directory of all users, for the share dialog. */
    @GetMapping("/members")
    public List<UserResponse> members() {
        return userService.findAll();
    }

    /** Full book including its grid, shown when a book is opened. */
    @GetMapping("/{id}")
    public BookResponse get(@AuthenticationPrincipal AuthUser user, @PathVariable Long id) {
        return bookService.getBook(id, user.userId(), isAdmin(user));
    }

    /** Create a new book (the "New Book" button). */
    @PostMapping
    public BookResponse create(
            @AuthenticationPrincipal AuthUser user,
            @Valid @RequestBody BookRequest request) {
        BookResponse created = bookService.createBook(user.userId(), user.username(), request);
        auditService.record(user.username(), "BOOK_CREATE", "Created book '" + created.getName() + "'");
        return created;
    }

    /** Save edits to a book's grid or rename it (the "Save" button). */
    @PutMapping("/{id}")
    public BookResponse update(
            @AuthenticationPrincipal AuthUser user,
            @PathVariable Long id,
            @Valid @RequestBody BookRequest request) {
        BookResponse updated = bookService.updateBook(id, user.userId(), isAdmin(user), user.username(), request);
        auditService.record(user.username(), "BOOK_UPDATE", "Saved changes to book '" + updated.getName() + "'");
        return updated;
    }

    /** Delete a book. Only the owner or an admin. */
    @DeleteMapping("/{id}")
    public ResponseEntity<Void> delete(@AuthenticationPrincipal AuthUser user, @PathVariable Long id) {
        BookResponse book = bookService.getBook(id, user.userId(), isAdmin(user));
        bookService.deleteBook(id, user.userId(), isAdmin(user));
        auditService.record(user.username(), "BOOK_DELETE", "Deleted book '" + book.getName() + "'");
        return ResponseEntity.noContent().build();
    }

    /** Import an uploaded XLS/XLSX/CSV file into a book (the "Import" button). */
    @PostMapping("/{id}/import")
    public BookResponse importFile(
            @AuthenticationPrincipal AuthUser user,
            @PathVariable Long id,
            @RequestParam("file") MultipartFile file) {
        BookResponse updated = bookService.importIntoBook(id, user.userId(), isAdmin(user), user.username(), file);
        auditService.record(user.username(), "BOOK_IMPORT",
                "Imported '" + (file.getOriginalFilename() == null ? "file" : file.getOriginalFilename())
                        + "' into book '" + updated.getName() + "'");
        return updated;
    }

    /** Download a book. {@code format}: xlsx (default), xls or csv. */
    @GetMapping("/{id}/export")
    public ResponseEntity<byte[]> export(
            @AuthenticationPrincipal AuthUser user,
            @PathVariable Long id,
            @RequestParam(defaultValue = "xlsx") String format) {
        BookResponse book = bookService.getBook(id, user.userId(), isAdmin(user));
        String fmt = format == null ? "xlsx" : format.trim().toLowerCase();

        String ext;
        String contentType;
        switch (fmt) {
            case "xls" -> {
                ext = ".xls";
                contentType = "application/vnd.ms-excel";
            }
            case "csv" -> {
                ext = ".csv";
                contentType = "text/csv";
            }
            default -> {
                fmt = "xlsx";
                ext = ".xlsx";
                contentType = "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet";
            }
        }

        byte[] bytes = bookService.exportBook(id, user.userId(), isAdmin(user), fmt);
        auditService.record(user.username(), "BOOK_EXPORT",
                "Exported book '" + book.getName() + "' as " + fmt.toUpperCase());
        String filename = book.getName().replaceAll("[^a-zA-Z0-9-_ ]", "_") + ext;
        return ResponseEntity.ok()
                .header(HttpHeaders.CONTENT_DISPOSITION, "attachment; filename=\"" + filename + "\"")
                .contentType(MediaType.parseMediaType(contentType))
                .body(bytes);
    }

    /** List every user and their access to this book (owner/admin only). */
    @GetMapping("/{id}/access")
    public List<BookAccessResponse> listAccess(@AuthenticationPrincipal AuthUser user, @PathVariable Long id) {
        return bookService.listAccess(id, user.userId(), isAdmin(user));
    }

    /** Grant (VIEW/WRITE) or revoke (NONE) a user's access (owner/admin only). */
    @PutMapping("/{id}/access")
    public ResponseEntity<Void> setAccess(
            @AuthenticationPrincipal AuthUser user,
            @PathVariable Long id,
            @RequestParam Long userId,
            @RequestParam String level) {
        bookService.setAccess(id, user.userId(), isAdmin(user), userId, level);
        auditService.record(user.username(), "BOOK_SHARE",
                "Set access for user #" + userId + " to " + level.toUpperCase() + " on book #" + id);
        return ResponseEntity.noContent().build();
    }
}
