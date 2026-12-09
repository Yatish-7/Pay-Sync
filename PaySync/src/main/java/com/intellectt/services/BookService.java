package com.intellectt.services;

import com.intellectt.model.BookAccessResponse;
import com.intellectt.model.BookRequest;
import com.intellectt.model.BookResponse;
import java.util.List;
import org.springframework.web.multipart.MultipartFile;

/**
 * Book (sheet) operations with per-book access control.
 *
 * <p>Visibility and permissions: the owner has full control; an admin can do
 * anything; other users see a book only if the owner granted them VIEW or
 * WRITE access. WRITE (and owner/admin) may edit/import/delete rows and save;
 * VIEW is read-only. Only the owner or an admin may delete the book or manage
 * its sharing. Implemented by {@code BookServiceImpl}.
 */
public interface BookService {

    /** Books the user can see: owned + shared with them (all, for an admin). */
    List<BookResponse> listBooks(Long userId, boolean isAdmin);

    BookResponse getBook(Long id, Long userId, boolean isAdmin);

    BookResponse createBook(Long ownerId, String updatedBy, BookRequest request);

    BookResponse updateBook(Long id, Long userId, boolean isAdmin, String updatedBy, BookRequest request);

    /** Delete a book. Allowed only for the owner or an admin. */
    void deleteBook(Long id, Long userId, boolean isAdmin);

    BookResponse importIntoBook(Long id, Long userId, boolean isAdmin, String updatedBy, MultipartFile file);

    byte[] exportBook(Long id, Long userId, boolean isAdmin, String format);

    /** Every user with their access to this book (owner/admin only). */
    List<BookAccessResponse> listAccess(Long bookId, Long userId, boolean isAdmin);

    /** Grant VIEW/WRITE or revoke (NONE) a user's access (owner/admin only). */
    void setAccess(Long bookId, Long userId, boolean isAdmin, Long targetUserId, String level);
}
