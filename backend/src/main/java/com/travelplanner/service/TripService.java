package com.travelplanner.service;

import com.travelplanner.dto.TripRequest;
import com.travelplanner.dto.TripResponse;
import com.travelplanner.exception.BadRequestException;
import com.travelplanner.exception.ResourceNotFoundException;
import com.travelplanner.model.Trip;
import com.travelplanner.repository.TripRepository;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.LocalDate;
import java.util.List;

@Service
public class TripService {

    private static final int MIN_YEAR = 1900;
    private static final int MAX_YEAR = 2100;

    private final TripRepository tripRepository;

    public TripService(TripRepository tripRepository) {
        this.tripRepository = tripRepository;
    }

    @Transactional
    public TripResponse createTrip(TripRequest request) {
        validateDateRange(request.getStartDate(), request.getEndDate());

        Trip trip = new Trip();
        applyRequest(trip, request);
        Trip saved = tripRepository.save(trip);
        return TripResponse.fromEntity(saved);
    }

    @Transactional(readOnly = true)
    public List<TripResponse> getTrips(String destination, Integer month, Integer year) {
        if (month != null && (month < 1 || month > 12)) {
            throw new BadRequestException("Month must be between 1 and 12");
        }
        if (year != null && (year < MIN_YEAR || year > MAX_YEAR)) {
            throw new BadRequestException("Year must be between " + MIN_YEAR + " and " + MAX_YEAR);
        }

        String normalizedDestination = normalizeBlankToNull(destination);
        return tripRepository.searchAndFilter(normalizedDestination, month, year)
                .stream()
                .map(TripResponse::fromEntity)
                .toList();
    }

    @Transactional(readOnly = true)
    public TripResponse getTripById(Long id) {
        return TripResponse.fromEntity(findTripOrThrow(id));
    }

    @Transactional
    public TripResponse updateTrip(Long id, TripRequest request) {
        validateDateRange(request.getStartDate(), request.getEndDate());

        Trip existing = findTripOrThrow(id);
        applyRequest(existing, request);
        Trip updated = tripRepository.saveAndFlush(existing);
        return TripResponse.fromEntity(updated);
    }

    @Transactional
    public void deleteTrip(Long id) {
        Trip existing = findTripOrThrow(id);
        tripRepository.delete(existing);
    }

    private Trip findTripOrThrow(Long id) {
        return tripRepository.findById(id)
                .orElseThrow(() -> new ResourceNotFoundException("Trip not found with id: " + id));
    }

    private void validateDateRange(LocalDate startDate, LocalDate endDate) {
        if (startDate != null && endDate != null && endDate.isBefore(startDate)) {
            throw new BadRequestException("End date must be on or after start date");
        }
    }

    private void applyRequest(Trip trip, TripRequest request) {
        trip.setTitle(request.getTitle().trim());
        trip.setDestination(request.getDestination().trim());
        trip.setStartDate(request.getStartDate());
        trip.setEndDate(request.getEndDate());
        trip.setBudget(request.getBudget());
        trip.setNotes(normalizeBlankToNull(request.getNotes()));
    }

    private String normalizeBlankToNull(String value) {
        if (value == null) {
            return null;
        }
        String trimmed = value.trim();
        return trimmed.isEmpty() ? null : trimmed;
    }
}
