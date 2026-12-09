package com.intellectt.services;

import com.intellectt.model.Book;
import com.intellectt.model.BookAccess;
import com.intellectt.model.BookAccessResponse;
import com.intellectt.model.BookRequest;
import com.intellectt.model.BookResponse;
import com.intellectt.model.User;
import com.intellectt.repository.BookAccessRepository;
import com.intellectt.repository.BookRepository;
import com.intellectt.repository.UserRepository;
import java.time.LocalDateTime;
import java.util.ArrayList;
import java.util.Comparator;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.web.multipart.MultipartFile;
import org.springframework.web.server.ResponseStatusException;

/**
 * Implementation of {@link BookService} with per-book access control.
 */
@Service
public class BookServiceImpl implements BookService {

    private static final org.slf4j.Logger log =
            org.slf4j.LoggerFactory.getLogger(BookServiceImpl.class);

    // Default template for new books (mirrors the shared "Cash Payments" sheet).
    // Columns: S No., Date Physical, Date, Amount Received From, Account Credit To,
    // Amount Credit, Amount Paid To, Paid Amount, Remarks, Last Updated, Action.
    private static final String DEFAULT_GRID =
            "{\"columns\":[\"S No.\",\"Date Physical\",\"Date\",\"Amount Received From\","
            + "\"Account Credit To\",\"Amount Credit\",\"Amount Paid To\",\"Paid Amount\","
            + "\"Remarks\",\"Last Updated\",\"Action\"],"
            + "\"rows\":["
            + "[\"\",\"\",\"\",\"\",\"\",\"\",\"\",\"\",\"\",\"\",\"\"],"
            + "[\"\",\"\",\"\",\"\",\"\",\"\",\"\",\"\",\"\",\"\",\"\"],"
            + "[\"\",\"\",\"\",\"\",\"\",\"\",\"\",\"\",\"\",\"\",\"\"],"
            + "[\"\",\"\",\"\",\"\",\"\",\"\",\"\",\"\",\"\",\"\",\"\"],"
            + "[\"\",\"\",\"\",\"\",\"\",\"\",\"\",\"\",\"\",\"\",\"\"],"
            + "[\"\",\"\",\"\",\"\",\"\",\"\",\"\",\"\",\"\",\"\",\"\"]],"
            + "\"deleted\":[]}";

    private final BookRepository bookRepository;
    private final ExcelService excelService;
    private final UserRepository userRepository;
    private final BookAccessRepository bookAccessRepository;

    public BookServiceImpl(
            BookRepository bookRepository,
            ExcelService excelService,
            UserRepository userRepository,
            BookAccessRepository bookAccessRepository) {
        this.bookRepository = bookRepository;
        this.excelService = excelService;
        this.userRepository = userRepository;
        this.bookAccessRepository = bookAccessRepository;
    }

    // --- Permissions ------------------------------------------------------

    /** The requesting user's access to a book: ADMIN, OWNER, WRITE, VIEW, or null. */
    private String myAccess(Book book, Long userId, boolean isAdmin) {
        if (isAdmin) {
            return "ADMIN";
        }
        if (book.getOwnerId().equals(userId)) {
            return "OWNER";
        }
        return bookAccessRepository.findByBookIdAndUserId(book.getId(), userId)
                .map(BookAccess::getAccessLevel)
                .orElse(null);
    }

    private boolean canView(String access) {
        return access != null;
    }

    private boolean canWrite(String access) {
        return "ADMIN".equals(access) || "OWNER".equals(access) || "WRITE".equals(access);
    }

    private boolean canManage(String access) {
        return "ADMIN".equals(access) || "OWNER".equals(access);
    }

    private Book requireView(Long id, Long userId, boolean isAdmin) {
        Book book = load(id);
        if (!canView(myAccess(book, userId, isAdmin))) {
            throw new ResponseStatusException(HttpStatus.NOT_FOUND, "Book not found");
        }
        return book;
    }

    private Book requireWrite(Long id, Long userId, boolean isAdmin) {
        Book book = load(id);
        String access = myAccess(book, userId, isAdmin);
        if (!canView(access)) {
            throw new ResponseStatusException(HttpStatus.NOT_FOUND, "Book not found");
        }
        if (!canWrite(access)) {
            throw new ResponseStatusException(HttpStatus.FORBIDDEN, "You have view-only access to this book");
        }
        return book;
    }

    private Book requireManage(Long id, Long userId, boolean isAdmin) {
        Book book = load(id);
        if (!canManage(myAccess(book, userId, isAdmin))) {
            throw new ResponseStatusException(HttpStatus.FORBIDDEN,
                    "Only the owner or an admin can do that");
        }
        return book;
    }

    private BookResponse build(Book book, Long userId, boolean isAdmin) {
        BookResponse r = BookResponse.from(book);
        r.setOwnerId(book.getOwnerId());
        userRepository.findById(book.getOwnerId()).ifPresent(o -> r.setOwnerEmail(o.getEmail()));
        r.setMyAccess(myAccess(book, userId, isAdmin));

        List<BookAccessResponse> shared = new ArrayList<>();
        for (BookAccess acc : bookAccessRepository.findByBookId(book.getId())) {
            userRepository.findById(acc.getUserId()).ifPresent(u ->
                    shared.add(new BookAccessResponse(u.getId(), u.getEmail(), u.getRole(), acc.getAccessLevel())));
        }
        r.setSharedWith(shared);
        return r;
    }

    // --- CRUD -------------------------------------------------------------

    @Override
    public List<BookResponse> listBooks(Long userId, boolean isAdmin) {
        List<Book> books;
        if (isAdmin) {
            books = bookRepository.findAllByOrderByCreatedAtAsc();
        } else {
            Map<Long, Book> map = new LinkedHashMap<>();
            bookRepository.findByOwnerIdOrderByCreatedAtAsc(userId).forEach(b -> map.put(b.getId(), b));
            List<Long> sharedIds = bookAccessRepository.findByUserId(userId).stream()
                    .map(BookAccess::getBookId).toList();
            bookRepository.findAllById(sharedIds).forEach(b -> map.put(b.getId(), b));
            books = new ArrayList<>(map.values());
            books.sort(Comparator.comparing(Book::getCreatedAt));
        }
        return books.stream().map(b -> build(b, userId, isAdmin)).toList();
    }

    @Override
    public BookResponse getBook(Long id, Long userId, boolean isAdmin) {
        return build(requireView(id, userId, isAdmin), userId, isAdmin);
    }

    @Override
    public BookResponse createBook(Long ownerId, String updatedBy, BookRequest request) {
        LocalDateTime now = LocalDateTime.now();
        Book book = new Book();
        book.setName(request.getName().trim());
        book.setOwnerId(ownerId);
        book.setGridData(request.getGridData() == null || request.getGridData().isBlank()
                ? DEFAULT_GRID : request.getGridData());
        book.setLastUpdatedBy(updatedBy);
        book.setCreatedAt(now);
        book.setUpdatedAt(now);
        Book saved = bookRepository.save(book);
        log.info("Book created: id={} name='{}' owner={}", saved.getId(), saved.getName(), ownerId);
        return build(saved, ownerId, false);
    }

    @Override
    public BookResponse updateBook(Long id, Long userId, boolean isAdmin, String updatedBy, BookRequest request) {
        Book book = requireWrite(id, userId, isAdmin);
        book.setName(request.getName().trim());
        if (request.getGridData() != null) {
            book.setGridData(request.getGridData());
        }
        book.setLastUpdatedBy(updatedBy);
        book.setUpdatedAt(LocalDateTime.now());
        log.info("Book updated: id={} name='{}' by user={}", book.getId(), book.getName(), userId);
        return build(bookRepository.save(book), userId, isAdmin);
    }

    @Override
    public void deleteBook(Long id, Long userId, boolean isAdmin) {
        Book book = requireManage(id, userId, isAdmin);
        bookAccessRepository.deleteByBookId(book.getId());
        bookRepository.delete(book);
        log.info("Book deleted: id={} name='{}' by user={}", book.getId(), book.getName(), userId);
    }

    @Override
    public BookResponse importIntoBook(Long id, Long userId, boolean isAdmin, String updatedBy, MultipartFile file) {
        Book book = requireWrite(id, userId, isAdmin);
        book.setGridData(excelService.parseToGridJson(file));
        book.setLastUpdatedBy(updatedBy);
        book.setUpdatedAt(LocalDateTime.now());
        log.info("Book import saved: id={} name='{}' by user={}", book.getId(), book.getName(), userId);
        return build(bookRepository.save(book), userId, isAdmin);
    }

    @Override
    public byte[] exportBook(Long id, Long userId, boolean isAdmin, String format) {
        Book book = requireView(id, userId, isAdmin);
        return excelService.writeGrid(book.getName(), book.getGridData(), format);
    }

    // --- Sharing ----------------------------------------------------------

    @Override
    public List<BookAccessResponse> listAccess(Long bookId, Long userId, boolean isAdmin) {
        Book book = requireManage(bookId, userId, isAdmin);
        Map<Long, String> grants = new LinkedHashMap<>();
        bookAccessRepository.findByBookId(bookId)
                .forEach(a -> grants.put(a.getUserId(), a.getAccessLevel()));

        List<BookAccessResponse> result = new ArrayList<>();
        for (User u : userRepository.findAll()) {
            String level = u.getId().equals(book.getOwnerId())
                    ? "OWNER"
                    : grants.getOrDefault(u.getId(), "NONE");
            result.add(new BookAccessResponse(u.getId(), u.getEmail(), u.getRole(), level));
        }
        return result;
    }

    @Override
    public void setAccess(Long bookId, Long userId, boolean isAdmin, Long targetUserId, String level) {
        Book book = requireManage(bookId, userId, isAdmin);
        if (targetUserId == null || !userRepository.existsById(targetUserId)) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Unknown user");
        }
        if (targetUserId.equals(book.getOwnerId())) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "The owner already has full access");
        }

        String normalized = level == null ? "NONE" : level.trim().toUpperCase();
        if (normalized.equals("NONE") || normalized.isBlank()) {
            bookAccessRepository.deleteByBookIdAndUserId(bookId, targetUserId);
            return;
        }
        if (!normalized.equals("VIEW") && !normalized.equals("WRITE")) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Access must be VIEW, WRITE or NONE");
        }

        BookAccess access = bookAccessRepository.findByBookIdAndUserId(bookId, targetUserId)
                .orElseGet(() -> new BookAccess(bookId, targetUserId, normalized, LocalDateTime.now()));
        access.setAccessLevel(normalized);
        if (access.getCreatedAt() == null) {
            access.setCreatedAt(LocalDateTime.now());
        }
        bookAccessRepository.save(access);
        log.info("Access set: book={} user={} level={} by user={}", bookId, targetUserId, normalized, userId);
    }

    // --- Helpers ----------------------------------------------------------

    private Book load(Long id) {
        return bookRepository.findById(id)
                .orElseThrow(() -> new ResponseStatusException(
                        HttpStatus.NOT_FOUND, "Book not found"));
    }
}
