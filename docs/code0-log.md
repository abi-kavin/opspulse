# Code0 Development Log

## Task 1: User authentication and password hashing

**What I asked Code0:**
I asked Code0 to explain how password hashing works in the User model.

**How Code0 helped:**
(write in your own words what Code0 told you)

**What I verified independently:**
- (only list tests you have really run)

**Final outcome:**
Working register, login and JWT-protected route.

## Task 2: Service model, CRUD API and validation

**What I asked Code0:**
(your question, for example: explain how the URL validation in Service.js works)

**How Code0 helped:**
(1 or 2 sentences in your own words)

**What I verified independently:**
- Created, listed, updated and deleted a service through the API.
- A bad URL returned a validation error.
- An interval of 5 seconds was rejected (minimum is 30).
- A request without a token returned 401.

**Final outcome:**
Working service CRUD where each user can only access their own services.

## Task 3: Health check engine

**What I asked Code0:**
(Write your real question here. For example: "Explain how the timeout and error handling work in checkService.js" or "What failure cases should I test for a health checker?")

**How Code0 helped:**
(Write 1 or 2 sentences in your own words about what Code0 explained or suggested.)

**What I verified independently:**
- Ran a check on https://www.google.com through the API. It returned statusCode 200, a response time of 454 ms and success: true.
- Confirmed the result was saved to the database (checkresults collection).
- Ran a check on a website that does not exist and confirmed it is recorded as a failure with an error message.
- Confirmed a failed check does not crash the server.

**Final outcome:**
A working health check engine. It visits a service URL with a timeout, measures the response time, treats timeouts, connection errors and unexpected status codes as failures, and stores every result. Results are deleted automatically after 30 days using a MongoDB TTL index.

## Task 4: Incident logic, scheduler and a duplicate index warning

**What I asked Code0:**
(Paste the Mongoose "Duplicate schema index" warning into Code0 and ask: "Why does this warning appear and how do I fix it?")

**How Code0 helped:**
(Write in your own words what it explained.)

**What I verified independently:**
- A service with 2 failed checks did not open an incident; the 3rd failure opened exactly one.
- Extra failures after that did not create a second incident.
- When the service recovered, the incident resolved on its own with a duration (1150 seconds for AutoBroken2).
- The duplicate index warning is gone after removing the extra index definition.

**Final outcome:**
Automatic incident detection and recovery driven by the scheduler, with duplicate incidents prevented in code and by a unique partial index.