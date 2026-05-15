# Security Specification for Kusing-Saring POS

## Data Invariants
1. A Customer document must have a `qrId`, `currentTaps` (0-10), and `totalDebt`.
2. An Order must link to a valid `customerId`.
3. Only the owner (staff) can increment taps or update debt.
4. Terminal state: An order marked as `PAID` cannot be changed back to `PENDING_PAYMENT`.

## The "Dirty Dozen" Payloads (Denial Expected)
1. Creating a customer with `totalDebt: -100` (Stealing credit).
2. Updating `currentTaps` to 10 manually as a customer.
3. Deleting an order document to hide debt.
4. Setting `totalDebt` to 0 without a matching payment record.
5. Creating an order with a 100% discount without having 10 taps.
6. Spoofing `createdAt` to have historical records.
7. Injecting 1MB string into `qrId`.
8. Updating `customerId` on an existing order.
9. Reading other customers' PII (if added).
10. Anonymous writes to any collection.
11. Bypassing state locked `PAID` orders.
12. Batch writing 500 taps in one request.

## Test Runner (Logic Overview)
The `firestore.rules` will enforce:
- `isSignedIn()` check.
- `isValidCustomer()` schema validation.
- `isValidOrder()` schema validation.
- Strict key checks on updates using `affectedKeys()`.
