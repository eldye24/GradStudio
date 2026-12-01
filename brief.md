# PA#3 brief

## Prompt 1
Write the API contract in `docs/api/` BEFORE writing any front-end code or setting up a mock server. This step must be completed and committed first; do not touch any React code or mock implementations until then.

PROJECT CONTEXT:
GradStudio is a photography booking website with four user roles: Superadmin, Customer, Admin, and Staff. Main Flow (G1–G11):
- G1: Visitors view the homepage and service catalog (packages, prices, sample photos, reviews) - no login required.
- G2: Log in/log out; each role returns to its own homepage.
- G3: Customers chat with the studio or submit booking requests (service type, desired date and time, extras such as makeup costume rental).
- G4: Admin views the list of conversations by status (Unanswered, In consultation, Schedule confirmed, Completed), opens and replies.
- G5: Check for scheduling conflicts by staff member and room for a given time slot. If a conflict occurs, the system must return the reason (e.g., "Staff member 'Mai' is busy from 08:00–12:00") and suggest alternative available slots; Admins can propose times within the chat.
- G6: Customers can accept or decline proposed times via the chat. A booking can only be created once the customer agrees; the Admin then creates a booking linked to the conversation, with an initial status of "Awaiting 30% Deposit."
- G7: Customers can view their "My Bookings" page (showing the package, confirmed time, total price, 30% deposit, and the remaining 70% balance). Customers make the deposit payment via a test payment gateway: if successful, the status updates to "Booked"; if it fails, the status remains "Awaiting 30% Deposit" along with the reason for the failure. - Clients can view a list of scheduled reminders, including the status of email notifications.
- G8: Staff can view assigned tasks (time, location, and nature of the task), update task statuses, and add preview images to a booking.
- G9: Clients select images for editing (up to the limit allowed by their package—e.g., 30 photos), pay the remaining 70% balance, and click "Receive Photos" once the final file link is provided—updating the booking status to "Completed."
- G10: Admins can monitor the payment status of bookings, modify or cancel bookings (requiring a schedule conflict check for any new time slots), and add links to the final image files.
- G11: Superadmins manage Admin accounts (viewing the list and creating new accounts) and configure system settings (such as operating hours and the timing for sending automated reminders before a scheduled session).

The following sample data MUST be used consistently throughout all examples:
- Client: Nguyễn Thúy Linh, email: linh@gradstudio.test
- Admin: Thảo
- Make-up Artist: Mai (unavailable from 08:00–12:00 on October 24, 2026)
- Photographer: Tuấn; Studio: Room B
- Booking ID: GS-1024; Package: "Premium Graduation Package" (2 hours, 30 final photos); Type: "Individual Graduation"; Price: 1,800,000 VND; Deposit: 30% (540,000 VND); Remaining Balance: 1,260,000 VND.
- Confirmed Schedule: Saturday, October 24, 2026—Make-up with Mai from 13:00–14:00, followed by the photoshoot with Tuấn from 14:00–16:00 in Room B (the client initially requested a 09:00 slot, but this conflicted with Mai’s schedule). 


Structure for `docs/api/`:

1. Create `docs/api/README.md` containing:
- Base path: `/api`
- Authentication method: `Authorization: Bearer <token>` header
- A SINGLE, unified error format used across the entire API (with a clearly defined JSON structure)
- A list of HTTP status codes to be used (e.g., 200, 400, 401, 403, 404, 409, etc.)
- A table listing ALL endpoints, including: method, path, authorized roles, and the corresponding documentation filename

2. Create individual files for each resource, for example:
- `docs/api/auth.md` (login, retrieve current user information)
- `docs/api/catalog.md` (services, packages, sample images, reviews – for G1)
- `docs/api/chat.md` (conversations, messages, booking requests – for G3, G4)
- `docs/api/schedule.md` (checking for scheduling conflicts, suggesting available time slots – for G5)
- `docs/api/bookings.md` (creating/modifying/canceling bookings, status updates, payments – for G6, G7, G9, G10)
- `docs/api/staff.md` (assigned tasks, status updates, uploading previews – for G8)
- `docs/api/reminders.md` (list of reminders, email delivery status – for G7)
- `docs/api/admin.md` (admin account management, system settings – for G11)
- `docs/api/payments.md` (test payment gateway, including mock routes for success/failure scenarios)

Prefix each filename with a sequence number (e.g., `01-auth.md`, `02-catalog.md`, etc.) to reflect the required initialization order for a mock server. ...ensure that the examples can be executed sequentially (e.g., the authentication endpoint must come first, as all other requests require a token).

3. EACH endpoint in the resource files must include the following:
- Authorized roles (who can call it)
- Path and query parameters
- Request body: specify the data type for each field, whether it is mandatory, and any constraints (length, format, etc.)
- Successful response (status code + sample body)
- ALL potential error responses: 400 (with specific error messages for each invalid field), 401, 403, 404, and 409—include these wherever applicable.
- At least one practical example: a request block followed by a response block, both enclosed in ```http code blocks, using the sample data mentioned above (Linh, Thao, Mai, Tuan, GS-1024, etc.).
- If an endpoint requires a token, include `Authorization: Bearer {{token:linh}}` (or `{{token:thao}}`, `{{token:mai}}`, etc.). The names must match the "Demo accounts" table provided in `FRONTEND.md`: linh (customer), thao (admin), mai and tuan (staff), and superadmin.
- Use `...` to represent values ​​or elements that do not need to be fully written out.

4. The payment endpoint (`payments.md`) MUST simulate a test payment gateway by returning an INTERNAL route within the React application (rather than an actual external gateway). It should account for two scenarios—success and failure—and demonstrate the redirect/callback flow, mimicking the behavior of a real payment gateway so that only the target destination needs to be updated for PA#4.

5. At the end of EACH resource file, add a "## Changes" section (leave it empty, but include a comment explaining that this section will be updated whenever the contract is modified following a code implementation that calls the corresponding endpoint).

6. Ensure that ALL actions from G1–G11 (listed above) are covered—no endpoints required for the main workflow should be omitted.

7. Maintain internal consistency: field names and status names (e.g., "Unanswered," "Consulting," "Scheduled," "Completed" for conversations; "Awaiting 30% Deposit," "Booked," "Completed" for bookings) must be used identically across all files; do not use alternative names.

Once completed, provide the following: (a) a full list of all created endpoints and the corresponding G-steps (G1–G11) they support, and (b) an indication of whether any G-steps (G1–G11) lack a corresponding endpoint.

DO NOT write React code, DO NOT create a mock server, and DO NOT create any files outside of the `docs/api/` directory at this stage. (All content must be in English and contained within the `.md` files.) If you require additional documentation to proceed, please ask; do not make assumptions or write content without clarification.
