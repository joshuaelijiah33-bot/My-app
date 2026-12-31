# BudgetBloom Firestore Security Specification

## 1. Data Invariants
1. **Identity & Household Ownership**: Every `/users/{userId}` document is readable and writable only by `request.auth.uid == userId` with verified email (`email_verified == true`).
2. **Master Gate on Household Subcollections**: Every subcollection under `/households/{householdId}/...` (`members`, `budgets`, `expenses`, `plannedPurchases`, `savingsGoals`, `challenges`, `rewards`, `alerts`) MUST verify that the parent `/households/{householdId}` document exists and its `ownerId == request.auth.uid`, AND that `incoming().ownerId == request.auth.uid`.
3. **Immutable Ownership & Timestamps**: `ownerId` and `createdAt` can never change on update. `createdAt == request.time` on create; `updatedAt == request.time` on update.
4. **Strict Key & Size Enforcement**: Every create enforces `keys().hasAll(...)` and `keys().hasOnly(...)`; every update enforces `affectedKeys().hasOnly(...)` and invokes the entity's `isValid*` helper. All string fields enforce `.size()` bounds matching `firebase-blueprint.json`.
5. **Terminal State Locking**: Once a `PlannedPurchase` transitions to `'purchased'` or a `SavingsChallenge` transitions to `'completed'`, it cannot be mutated further by client writes.
6. **Secure List Queries**: Every `allow list` check explicitly evaluates `resource.data.ownerId == request.auth.uid` (and `uid == userId` for `/users`).

## 2. The "Dirty Dozen" Adversarial Payloads
1. **Unauthenticated Read/Write**: Read or write `/households/hh1/expenses/exp1` with `auth == null` -> `PERMISSION_DENIED`.
2. **Unverified Email Write**: Authenticated user with `email_verified: false` attempting `create` on `/households/hh1` -> `PERMISSION_DENIED`.
3. **Identity Spoofing on Create**: User `u1` creates `/households/hh1/expenses/exp1` with `ownerId: "u2"` -> `PERMISSION_DENIED`.
4. **Cross-Household Orphaned Write**: User `u1` creates `/households/hh2/expenses/exp1` where `hh2.ownerId == "u2"` -> `PERMISSION_DENIED`.
5. **Shadow / Ghost Field Injection**: User `u1` creates an Expense with extra field `isAdmin: true` -> `PERMISSION_DENIED`.
6. **Path ID Poisoning**: Document ID exceeding 128 chars or containing `$` / spaces -> `PERMISSION_DENIED`.
7. **String Size Overflow (Denial of Wallet)**: Expense `title` > 100 chars or `notes` > 240 chars -> `PERMISSION_DENIED`.
8. **Invalid Enum Value**: Expense `priority: "FRIVOLOUS"` (not in `['BUY', 'NEED', 'WANT', 'LUXURY']`) -> `PERMISSION_DENIED`.
9. **Client Timestamp Forgery**: Create Expense with client-supplied past timestamp instead of `request.time` -> `PERMISSION_DENIED`.
10. **Immutable Field Mutation**: Update Expense or Household attempting to alter `ownerId` or `createdAt` -> `PERMISSION_DENIED`.
11. **Terminal State Bypass**: Update a `PlannedPurchase` whose `existing().status == 'purchased'` back to `'planned'` -> `PERMISSION_DENIED`.
12. **PII Blanket Read / Unscoped List**: User `u1` attempting to `get` or `list` `/users/u2` or `/households/hh2/expenses` -> `PERMISSION_DENIED`.
