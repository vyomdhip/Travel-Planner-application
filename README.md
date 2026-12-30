# Travel Planner Application

A full-stack Travel Planner web application for creating, viewing, updating, deleting, searching, and filtering travel plans.

## Project Structure

```text
Travel_planner_application/
├── backend/                  # Spring Boot 4.2.1 REST API (Java 21 target, Maven Wrapper)
│   ├── .mvn/
│   ├── mvnw / mvnw.cmd
│   ├── pom.xml
│   └── src/
│       ├── main/java/com/travelplanner/
│       │   ├── config/       # CORS configuration (CorsConfig)
│       │   ├── controller/   # REST endpoints (/api/trips)
│       │   ├── dto/          # Request/response records & validation
│       │   ├── exception/    # Global error handling
│       │   ├── model/        # JPA Trip entity
│       │   ├── repository/   # Spring Data JPA repository + search/filter query
│       │   ├── service/      # Business logic & validation
│       │   └── TravelPlannerApplication.java
│       ├── main/resources/
│       │   └── application.properties
│       └── test/java/com/travelplanner/
├── frontend/                 # Responsive vanilla HTML, CSS, and JavaScript UI
│   ├── index.html
│   ├── styles.css
│   └── app.js
├── database/                 # MySQL 8.0+ SQL scripts
│   ├── schema.sql
│   └── seed.sql
├── .gitignore
└── README.md
```

## Functional Requirements Coverage

| ID | Feature | Endpoint / Implementation |
| :--- | :--- | :--- |
| **FR-01** | Create Trip | `POST /api/trips` (`201 Created`) |
| **FR-02** | View Trips | `GET /api/trips` & `GET /api/trips/{id}` |
| **FR-03** | Update Trip | `PUT /api/trips/{id}` |
| **FR-04** | Delete Trip | `DELETE /api/trips/{id}` (`204 No Content`) |
| **FR-05** | Search by Destination | `GET /api/trips?destination=...` (case-insensitive partial match) |
| **FR-06** | Filter by Month & Year | `GET /api/trips?month=4&year=2026` (combinable with `destination`) |

## Tech Stack

- **Frontend:** HTML5, CSS3, Vanilla JavaScript (`fetch`, debounced search with `AbortController`, Light/Dark theme, INR `₹` formatting)
- **Backend:** Spring Boot `4.2.1`, Spring Data JPA, Jakarta Validation, Maven Wrapper (`3.10.2`)
- **Database:** MySQL `8.0+`
- **API Testing:** Postman

## Getting Started

### 1. Database Setup (`database/`)
1. Start your local MySQL 8.0 service (`MySQL80`).
2. In MySQL Workbench (or CLI), run:
   - `database/schema.sql` — creates `travel_planner_db` and the `trips` table
   - `database/seed.sql` — *(optional)* inserts 5 sample trips

### 2. Backend Setup (`backend/`)
Set your database credentials via environment variables (do not hardcode passwords) and start Spring Boot:

```powershell
cd backend
$env:DB_USERNAME="root"
$env:DB_PASSWORD="your_mysql_password"
.\mvnw.cmd spring-boot:run
```

The API runs at `http://localhost:8080/api/trips`.

**Run unit tests:**
```powershell
cd backend
.\mvnw.cmd -Dtest=TripServiceTest test
```

### 3. Frontend Setup (`frontend/`)
Serve `frontend/` over HTTP (recommended so browser requests send a valid `localhost` / `127.0.0.1` origin for CORS):
- **VS Code Live Server:** right-click `frontend/index.html` → **Open with Live Server**, or
- **Python:**
  ```powershell
  cd frontend
  python -m http.server 5500
  ```
  Then open `http://localhost:5500`.

If your backend runs on a different host or port, update `API_BASE` at the top of `frontend/app.js` and `app.cors.allowed-origins` in `backend/src/main/resources/application.properties`.

## Sample `POST` / `PUT` Request Body

```json
{
  "title": "Weekend in Paris",
  "destination": "Paris, France",
  "startDate": "2027-05-10",
  "endDate": "2027-05-14",
  "budget": 1400.00,
  "notes": "Louvre and Montmartre."
}
```

## Design Attribution

Frontend visual palette and workspace layout adapted from [`charlielucas/travel-planning-dashboard`](https://github.com/charlielucas/travel-planning-dashboard) (MIT License).
