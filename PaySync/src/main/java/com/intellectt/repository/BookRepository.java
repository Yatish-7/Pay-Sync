package com.intellectt.repository;

import com.intellectt.model.Book;
import java.util.List;
import java.util.Optional;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;

/**
 * Data-access layer for the "books" table.
 */
@Repository
public interface BookRepository extends JpaRepository<Book, Long> {

    /** All books, oldest first — the shared workspace is visible to everyone. */
    List<Book> findAllByOrderByCreatedAtAsc();

    List<Book> findByOwnerIdOrderByCreatedAtAsc(Long ownerId);

    Optional<Book> findByIdAndOwnerId(Long id, Long ownerId);

    long countByOwnerId(Long ownerId);
}
