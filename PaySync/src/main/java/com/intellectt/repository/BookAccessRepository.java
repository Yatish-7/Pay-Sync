package com.intellectt.repository;

import com.intellectt.model.BookAccess;
import java.util.List;
import java.util.Optional;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;
import org.springframework.transaction.annotation.Transactional;

/**
 * Data-access layer for the "book_access" table (per-book sharing grants).
 */
@Repository
public interface BookAccessRepository extends JpaRepository<BookAccess, Long> {

    List<BookAccess> findByBookId(Long bookId);

    Optional<BookAccess> findByBookIdAndUserId(Long bookId, Long userId);

    List<BookAccess> findByUserId(Long userId);

    @Transactional
    void deleteByBookIdAndUserId(Long bookId, Long userId);

    @Transactional
    void deleteByBookId(Long bookId);
}
