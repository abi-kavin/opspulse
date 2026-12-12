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