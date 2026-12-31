package com.travelplanner.service;

import com.travelplanner.dto.TripRequest;
import com.travelplanner.dto.TripResponse;
import com.travelplanner.exception.BadRequestException;
import com.travelplanner.exception.ResourceNotFoundException;
import com.travelplanner.model.Trip;
import com.travelplanner.repository.TripRepository;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.ArgumentCaptor;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;

import java.math.BigDecimal;
import java.time.Instant;
import java.time.LocalDate;
import java.util.List;
import java.util.Optional;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertNull;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

@ExtendWith(MockitoExtension.class)
class TripServiceTest {

    @Mock
    private TripRepository tripRepository;

    @InjectMocks
    private TripService tripService;

    @Test
    void createTrip_trimsFieldsAndSavesValidTrip() {
        TripRequest request = new TripRequest(
                "  Weekend Escape  ",
                "  Lisbon, Portugal  ",
                LocalDate.of(2026, 6, 10),
                LocalDate.of(2026, 6, 14),
                new BigDecimal("950.00"),
                "   "
        );

        Trip saved = buildTrip(1L, "Weekend Escape", "Lisbon, Portugal",
                LocalDate.of(2026, 6, 10), LocalDate.of(2026, 6, 14),
                new BigDecimal("950.00"), null);

        when(tripRepository.save(any(Trip.class))).thenReturn(saved);

        TripResponse response = tripService.createTrip(request);

        ArgumentCaptor<Trip> captor = ArgumentCaptor.forClass(Trip.class);
        verify(tripRepository).save(captor.capture());
        assertEquals("Weekend Escape", captor.getValue().getTitle());
        assertEquals("Lisbon, Portugal", captor.getValue().getDestination());
        assertNull(captor.getValue().getNotes());
        assertEquals(1L, response.id());
    }

    @Test
    void createTrip_throwsBadRequestWhenEndDateBeforeStartDate() {
        TripRequest request = new TripRequest(
                "Invalid Dates",
                "Rome, Italy",
                LocalDate.of(2026, 8, 15),
                LocalDate.of(2026, 8, 10),
                null,
                null
        );

        assertThrows(BadRequestException.class, () -> tripService.createTrip(request));
    }

    @Test
    void getTrips_normalizesBlankDestinationAndPassesFilters() {
        when(tripRepository.searchAndFilter(null, 4, 2026)).thenReturn(List.of());

        tripService.getTrips("   ", 4, 2026);

        verify(tripRepository).searchAndFilter(null, 4, 2026);
    }

    @Test
    void getTrips_trimsDestinationSearchTerm() {
        when(tripRepository.searchAndFilter("Japan", null, null)).thenReturn(List.of());

        tripService.getTrips("  Japan  ", null, null);

        verify(tripRepository).searchAndFilter("Japan", null, null);
    }

    @Test
    void getTrips_rejectsOutOfRangeMonthOrYear() {
        assertThrows(BadRequestException.class, () -> tripService.getTrips(null, 0, null));
        assertThrows(BadRequestException.class, () -> tripService.getTrips(null, 13, null));
        assertThrows(BadRequestException.class, () -> tripService.getTrips(null, null, 1899));
        assertThrows(BadRequestException.class, () -> tripService.getTrips(null, null, 2101));
    }

    @Test
    void getTripById_throwsNotFoundWhenMissing() {
        when(tripRepository.findById(99L)).thenReturn(Optional.empty());

        assertThrows(ResourceNotFoundException.class, () -> tripService.getTripById(99L));
    }

    @Test
    void updateTrip_updatesExistingTripFields() {
        Trip existing = buildTrip(2L, "Old Title", "Tokyo, Japan",
                LocalDate.of(2026, 4, 5), LocalDate.of(2026, 4, 14),
                new BigDecimal("2400.00"), "Old note");

        TripRequest request = new TripRequest(
                "Updated Title",
                "Osaka, Japan",
                LocalDate.of(2026, 5, 1),
                LocalDate.of(2026, 5, 7),
                new BigDecimal("1800.00"),
                "Updated note"
        );

        when(tripRepository.findById(2L)).thenReturn(Optional.of(existing));
        when(tripRepository.saveAndFlush(existing)).thenReturn(existing);

        TripResponse response = tripService.updateTrip(2L, request);

        verify(tripRepository).saveAndFlush(existing);

        assertEquals("Updated Title", response.title());
        assertEquals("Osaka, Japan", response.destination());
        assertEquals(LocalDate.of(2026, 5, 1), response.startDate());
        assertEquals("Updated note", response.notes());
    }

    @Test
    void deleteTrip_deletesExistingTrip() {
        Trip existing = buildTrip(3L, "Goa Break", "Goa, India",
                LocalDate.of(2026, 7, 10), LocalDate.of(2026, 7, 15),
                new BigDecimal("650.50"), null);

        when(tripRepository.findById(3L)).thenReturn(Optional.of(existing));

        tripService.deleteTrip(3L);

        verify(tripRepository).delete(existing);
    }

    @Test
    void deleteTrip_throwsNotFoundWhenMissing() {
        when(tripRepository.findById(404L)).thenReturn(Optional.empty());

        assertThrows(ResourceNotFoundException.class, () -> tripService.deleteTrip(404L));
    }

    private Trip buildTrip(Long id, String title, String destination,
                           LocalDate startDate, LocalDate endDate,
                           BigDecimal budget, String notes) {
        Trip trip = new Trip(title, destination, startDate, endDate, budget, notes);
        trip.setId(id);
        trip.setCreatedAt(Instant.parse("2026-12-30T12:00:00Z"));
        trip.setUpdatedAt(Instant.parse("2026-12-30T12:00:00Z"));
        return trip;
    }
}
