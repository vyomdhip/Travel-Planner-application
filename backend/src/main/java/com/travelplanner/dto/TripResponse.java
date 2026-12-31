package com.travelplanner.dto;

import com.travelplanner.model.Trip;

import java.math.BigDecimal;
import java.time.Instant;
import java.time.LocalDate;

public record TripResponse(
        Long id,
        String title,
        String destination,
        LocalDate startDate,
        LocalDate endDate,
        BigDecimal budget,
        String notes,
        Instant createdAt,
        Instant updatedAt
) {
    public static TripResponse fromEntity(Trip trip) {
        return new TripResponse(
                trip.getId(),
                trip.getTitle(),
                trip.getDestination(),
                trip.getStartDate(),
                trip.getEndDate(),
                trip.getBudget(),
                trip.getNotes(),
                trip.getCreatedAt(),
                trip.getUpdatedAt()
        );
    }
}
