package com.travelplanner.repository;

import com.travelplanner.model.Trip;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import org.springframework.stereotype.Repository;

import java.util.List;

@Repository
public interface TripRepository extends JpaRepository<Trip, Long> {

    @Query("""
            SELECT t FROM Trip t
            WHERE (:destination IS NULL OR LOWER(t.destination) LIKE LOWER(CONCAT('%', :destination, '%')))
              AND (:month IS NULL OR EXTRACT(MONTH FROM t.startDate) = :month)
              AND (:year IS NULL OR EXTRACT(YEAR FROM t.startDate) = :year)
            ORDER BY t.startDate ASC, t.id ASC
            """)
    List<Trip> searchAndFilter(
            @Param("destination") String destination,
            @Param("month") Integer month,
            @Param("year") Integer year
    );
}
