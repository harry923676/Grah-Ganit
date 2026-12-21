# GrahaGanita Firestore Security Specification (Phase 0 — Payload-First TDD)

## 1. Core Data Invariants
1. **Strict Owner Isolation & Verified Email**: Every read and write on `/users/{userId}` and its subcollections (`profiles`, `matches`, `worksheets`, `plannedRituals`) requires `request.auth != null`, `request.auth.token.email_verified == true`, and `request.auth.uid == userId`.
2. **Master Gate Parent Existence**: Subcollection document creation (`profiles`, `matches`, `worksheets`, `plannedRituals`) requires that the parent `/users/{userId}` document already exists (`exists(...)`), preventing orphaned records.
3. **Identity & Temporal Integrity**: Every document stores `ownerId == request.auth.uid`. `ownerId` and `createdAt` are immutable after creation; `createdAt` (on create) and `updatedAt` (on create/update) MUST equal `request.time`.
4. **No Shadow Fields or Value Poisoning**: All creates enforce exact `hasAll` + `hasOnly` key sets, and all updates use named action branches with `affectedKeys().hasOnly(...)` wrapped by `isValid[Entity](incoming())`.
5. **Path Variable, Map & Array Guarding**: All single-document operations validate path IDs via `isValidId()` (`^[a-zA-Z0-9_\-]+$`, `<= 128` chars), every string enforces `.size()` limits matching `firebase-blueprint.json`, optional `doshaRituals` maps only allow canonical Dosha IDs with strict 4-field entries (`performed`, `performedDate`, `remarks` <= 1000 chars, `updatedAt` <= 40 chars), `plannedRituals` strictly validates category, Hora planet, status enums and notes bounds (`<= 1000`), and `layoutWidgets` is strictly bounded (`size() >= 1 && size() <= 12`) and allowlisted.
6. **No Blanket Reads or Client Query Delegation**: `users/{userId}` forbids `list` completely (PII isolation). All subcollection `allow list` rules explicitly verify `isVerifiedOwner(userId) && resource.data.ownerId == request.auth.uid`.

## 2. The "Dirty Dozen" Adversarial Payloads (Must All Be Denied)
1. **Unauthenticated Read** (`GET /users/uidA/profiles/p1` with `auth: null`) -> `PERMISSION_DENIED`
2. **Cross-User PII Read** (`GET /users/uidA` as `uidB`) -> `PERMISSION_DENIED`
3. **Unverified Email Write** (`CREATE /users/uidA` with `email_verified: false`) -> `PERMISSION_DENIED`
4. **Owner Spoofing on Create** (`CREATE /users/uidA/profiles/p1` with `ownerId: "uidB"`) -> `PERMISSION_DENIED`
5. **Shadow / Ghost Field Injection** (`CREATE /users/uidA` including `isAdmin: true` or ghost `doshaRituals` keys) -> `PERMISSION_DENIED`
6. **Client Timestamp Forgery** (`CREATE /users/uidA/profiles/p1` with `createdAt: Timestamp(2020-01-01)`) -> `PERMISSION_DENIED`
7. **Immortal Field Tampering** (`UPDATE /users/uidA/profiles/p1` modifying `ownerId` or `createdAt`) -> `PERMISSION_DENIED`
8. **Path ID Poisoning** (`CREATE /users/uidA/profiles/bad$id..1500chars`) -> `PERMISSION_DENIED`
9. **Resource Exhaustion String** (`CREATE /users/uidA/profiles/p1` with `notes` > 2000 chars, `name` > 120 chars, or `doshaRituals` remark > 1000 chars) -> `PERMISSION_DENIED`
10. **Coordinate / Date Pattern Poisoning** (`CREATE /users/uidA/profiles/p1` with `latitude: 999` or `birthDate: "15/05/1990"`) -> `PERMISSION_DENIED`
11. **Array Poisoning on Worksheet** (`CREATE /users/uidA/worksheets/w1` with 15 widgets or non-allowlisted widget `"HACK"`) -> `PERMISSION_DENIED`
12. **Orphaned Subcollection Write** (`CREATE /users/uidNew/profiles/p1` when `/users/uidNew` does not exist) -> `PERMISSION_DENIED`
13. **Planned Ritual Invalid Enum / Status** (`CREATE /users/uidA/plannedRituals/r1` with `status: "hacked"` or `category: "other"`) -> `PERMISSION_DENIED`
14. **Planned Ritual Cross-User List** (`LIST /users/uidA/plannedRituals` as `uidB`) -> `PERMISSION_DENIED`
