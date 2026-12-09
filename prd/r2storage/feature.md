# Implementation Brief — Configurable Storage Drivers & Interview Selfie Capture

## 1. Context and Architectural Direction

I already have an initial technical blueprint prepared by my mentor. However, the mentor has never inspected our actual codebase, database schema, or existing Supabase infrastructure.

Treat that blueprint as an architectural reference, not as an implementation specification that must be followed blindly.

Before making any changes, inspect the existing codebase and understand how the current system works. Evaluate the mentor's recommendations against our actual implementation, identify what is reusable, and adopt the most appropriate solutions without introducing unnecessary complexity.

The overall direction is to build a **platform-agnostic storage architecture** that allows us to switch storage providers without rewriting business logic or coupling individual platforms to a specific storage service.

Currently, Supabase Storage is used to store interview audio recordings. I want to introduce Cloudflare R2 as another supported storage provider.

The target architecture must follow the **Driver / Adapter Pattern**, supported by dependency inversion and clear separation of concerns.

## 2. Primary Objectives

There are three main objectives:

1. Introduce a selfie-capture feature as part of the existing interview flow.
2. Introduce Cloudflare R2 as a storage provider for audio recordings and image files.
3. Implement a persistent, administrator-controlled storage driver configuration that allows the active storage provider to be switched between Supabase Storage and Cloudflare R2.

For the intended R2 rollout, R2 should become the primary storage destination. New audio and image uploads must use the selected storage driver rather than directly depending on Supabase.

**Important:** Supabase infrastructure must not be deleted. Existing Supabase storage-related database fields, configurations, and implementation components should remain intact as legacy infrastructure and as a supported alternative adapter.

Do not perform destructive cleanup merely because R2 is introduced.

## 3. Storage Architecture — Driver / Adapter Pattern

The storage implementation must be provider-agnostic.

The business layer must not directly depend on Supabase SDKs, Cloudflare APIs, or provider-specific implementation details.

Introduce a storage abstraction that represents the operations genuinely required by the existing application.

Conceptually:

```text
                  Application
                       |
                       v
                  Storage Port
                       |
                       v
                Storage Driver
                       |
             +---------+---------+
             |                   |
             v                   v
      Supabase Adapter       R2 Adapter
             |                   |
             v                   v
       Supabase Storage      Cloudflare R2
```

The architecture should support:

- A Supabase Storage adapter.
- A Cloudflare R2 adapter.
- A centralized mechanism for resolving the active storage driver.
- Consistent upload, retrieval, and deletion behavior across providers.
- A persistent configuration that determines which provider handles new storage operations.

Do not scatter provider-specific conditional statements throughout business services.

Use an appropriate driver registry, factory, or resolver that fits the existing architecture.

The abstraction should remain small and focused. Do not build a generic storage framework with capabilities that the application does not currently need.

### Storage ownership

Only binary assets should be stored in object storage:

- Audio recordings.
- Selfie images.

Interview answers, speech-to-text transcriptions, question relationships, submission records, and other structured application data should remain in the database.

The database should maintain logical references to stored objects rather than provider-specific physical file paths.

### Important: Storage provider identity

The active storage configuration and the storage provider of an existing file are two different things.

Consider this scenario:

1. A participant uploads audio while Supabase is selected.
2. An administrator switches the active provider to R2.
3. The participant's previously uploaded audio still needs to be accessible.

Therefore, existing media references must retain enough information to identify their actual storage provider.

Persist a minimal provider identifier alongside the logical object reference when the current schema does not already provide an equivalent mechanism.

Do not resolve historical files using only the currently selected global storage provider.

This distinction is essential to making provider switching reliable.

## 4. Administrator Storage Configuration

The administrator panel should expose a storage configuration interface.

Administrators must be able to choose the active storage provider:

- Supabase Storage.
- Cloudflare R2.

The selected provider must be persisted in the database so the configuration survives application restarts and deployments.

Conceptually:

```text
Storage Configuration

Active Storage Provider

[ Cloudflare R2          ]
[ Supabase Storage       ]

Save Configuration
```

The actual interface should reuse the existing admin design system and configuration patterns.

When the administrator changes the provider, subsequent uploads should use the newly selected driver without requiring changes to application code or redeployment.

However, changing the active provider must not break access to previously stored files. Existing files must continue to be resolved using their own persisted storage references.

Storage credentials must remain server-side. Do not expose access keys, secret keys, or other sensitive provider configuration through the frontend or ordinary database configuration records.

If the selected provider is unavailable or incorrectly configured, return an explicit error. Never silently fall back to another provider.

For the visual interface, obtain and use the appropriate Cloudflare R2 logo or official product icon rather than creating an inaccurate replacement.

## 5. Selfie Capture Feature

The next feature to implement is selfie capture.

A selfie is intended as supporting documentation for an interview, not as a replacement for the existing voice-based interview experience.

The selfie should appear at the very end of the interview process, after the participant has finished reviewing and confirming their answers, immediately before final submission.

The intended flow is:

```text
Complete Interview
       |
       v
Review / Confirm Answers
       |
       v
Selfie Capture (when enabled)
       |
       v
Final Confirmation
       |
       v
Submit Interview
```

Whether a selfie is required should be configurable by the administrator.

The feature should support the relevant states:

- Disabled: no selfie step is presented.
- Optional: the participant may skip the selfie.
- Required: the participant must provide a selfie before submission.

Reuse the existing interview configuration and administrative patterns wherever possible. Do not introduce an independent configuration system without a concrete reason.

### Camera framing and aspect ratio

The camera framing must be flexible.

Possible framing options include:

- Square (1:1).
- Landscape.
- Custom or manually adjustable framing, where supported.

The administrator should be able to control the intended framing rather than forcing one permanently hardcoded ratio.

The most important visual requirement is that the resulting image must not contain unwanted black padding around the captured frame.

The camera preview and final image should use appropriate cropping and framing behavior so that the captured image fills the selected aspect ratio naturally.

The participant should be able to inspect and retake the photo before continuing.

**Aspect-ratio configuration is a capture utility, not a new business entity.**

Do not create a dedicated database subsystem for camera framing presets. Only persist relevant image metadata when there is a concrete retrieval, filtering, or documentation requirement. Avoid storing unnecessary information merely because it might become useful in the future.

## 6. Future Possibilities — Explicitly Out of Scope

The captured selfie may eventually be used for additional documentation experiences.

For example, I may want to combine a participant's selfie with another image using AI, or create reusable visual templates that make the participant appear to be attending an online interview through Zoom or Discord.

However, these are future possibilities, not current implementation requirements.

For now, focus only on:

1. Capturing the selfie.
2. Allowing the participant to review or retake it.
3. Uploading the image through the selected storage driver.
4. Persisting the logical media reference.
5. Associating the image with the relevant interview submission.

Do not implement AI image composition, Zoom templates, Discord templates, or other speculative functionality.

## 7. Migration and Backward Compatibility

The migration from Supabase Storage to Cloudflare R2 must be handled carefully.

First, inspect how existing audio recordings are stored and referenced.

Determine whether historical audio objects need to be migrated to R2 as part of this release. If they are in scope, implement a controlled and verifiable migration process.

The migration must preserve the relationship between existing interview answers and their corresponding audio files.

Important rules:

- Do not delete existing Supabase storage infrastructure.
- Do not remove legacy database fields simply because they are no longer the primary implementation.
- Do not break access to historical audio recordings.
- Do not change existing references without verifying the destination objects.
- Do not delete source objects before migration has been successfully verified.
- Keep the migration process traceable and safe to retry.

The intended outcome is that R2 can become the primary storage destination while Supabase remains available as a supported legacy or alternative driver.

## 8. Engineering Principles and Non-Negotiable Rules

Follow these principles throughout implementation.

### 8.1 Inspect Before Implementing

Do not start by creating new controllers, services, repositories, tables, or configuration modules.

First investigate:

- Existing upload and recording implementations.
- Current Supabase Storage integration.
- Database entities, relationships, and migrations.
- Existing file and media references.
- Existing admin configuration mechanisms.
- Authentication and authorization.
- API validation conventions.
- Dependency injection and module boundaries.
- Existing frontend and mobile integration points.
- Existing tests and project scripts.

Reuse established implementations wherever appropriate.

Do not create a parallel architecture because existing components were not investigated.

### 8.2 Single Source of Truth

Maintain one authoritative source for each semantic value.

Avoid duplicated provider identifiers, storage keys, configuration values, status definitions, API paths, and other domain-specific values.

Use centralized constants, validated configuration, backend-owned settings, or existing domain contracts where appropriate.

Do not create unnecessary global constants or abstractions for ordinary literals.

### 8.3 No Hardcoding

Do not hardcode:

- Active storage providers.
- Provider-specific credentials.
- Storage bucket names when they are environment configuration.
- Business rules.
- Feature configuration.
- User identifiers.
- Image-framing defaults that should be configurable.

Use the appropriate database configuration, environment configuration, or existing source of truth.

Do not introduce dummy data or speculative defaults into production paths.

### 8.4 No Silent Fallback

Never use fallback logic to hide missing configuration or invalid state.

For example, if Cloudflare R2 is selected but its configuration is invalid, do not silently redirect the upload to Supabase.

Return a meaningful application error and preserve the distinction between loading, missing configuration, invalid configuration, provider failure, and successful execution.

### 8.5 SOLID, DRY, SRP, DI and DIP

Every component should have a clear responsibility.

Storage provider implementations belong behind the storage contract.

Business services should depend on abstractions rather than concrete infrastructure.

Avoid duplicated upload logic, provider-specific logic in presentation components, God classes, circular dependencies, and unnecessary layers.

Reuse the existing dependency-injection and module conventions.

### 8.6 Database and Backend Authority

The backend remains authoritative for:

- Storage provider selection.
- Authorization.
- Upload validation.
- Object ownership.
- Storage key generation.
- Media references.
- Provider resolution.
- Persistence coordination.

Frontend and mobile clients should not independently determine storage destinations or implement separate provider-selection rules.

Validate external input at system boundaries using the project's existing validation standards.

### 8.7 Reliability and Failure Handling

Consider failures across storage and database boundaries.

For example:

1. Validate the uploaded image or audio.
2. Upload the new object.
3. Confirm that the storage operation succeeded.
4. Persist its logical reference in the database.
5. Remove an obsolete object only after the database update succeeds.

If database persistence fails after a successful upload, attempt to clean up the newly created orphan object without destroying the previous valid reference.

If cleanup fails, log the issue for reconciliation.

Do not pretend that object storage and a relational database share one atomic transaction.

### 8.8 YAGNI — You Aren't Gonna Need It

Do not over-engineer this implementation.

Only introduce abstractions, database columns, metadata, dependencies, and infrastructure that solve a real requirement.

Do not build a generic media management platform just to support two storage providers and one selfie feature.

Do not introduce Redis, queues, background workers, or additional services unless the existing architecture or a demonstrated requirement justifies them.

Prefer the smallest maintainable solution that preserves the required extension points.

## 9. Recommended Implementation Plan

Follow this sequence.

### Phase 1 — Codebase Discovery

Inspect the current application and document:

- Existing Supabase upload flow.
- Existing audio recording lifecycle.
- Database storage references.
- Existing configuration and admin settings.
- Existing API and dependency-injection patterns.
- Existing migration and testing conventions.

Identify the minimum changes required before implementation.

### Phase 2 — Storage Contract and R2 Adapter

Define or reuse the existing storage abstraction.

Implement the Cloudflare R2 adapter and retain the Supabase adapter.

Integrate both through the existing dependency-injection mechanism.

Test upload, retrieval, deletion, invalid configuration, and provider failures.

### Phase 3 — Persistent Admin Configuration

Introduce the administrator-controlled active storage provider setting.

Persist the selected provider in the database.

Expose the setting through the existing admin panel.

Verify that switching providers affects subsequent uploads without breaking historical media access.

### Phase 4 — Existing Storage Migration

Inspect historical Supabase audio objects.

If historical migration is required, implement a controlled migration process with verification and safe retry behavior.

Preserve the original Supabase data until migration has been verified.

### Phase 5 — Selfie Capture

Integrate selfie capture into the final interview flow.

Implement configurable selfie requirements, camera permissions, framing, preview, retake, and submission integration.

Avoid unrelated changes to the existing voice-interview experience.

### Phase 6 — Storage Integration

Send both audio and selfie image uploads through the same storage abstraction.

Ensure the selected driver handles the actual binary upload while the database maintains the relevant logical references.

Verify that retrieval continues working after switching the active provider.

### Phase 7 — Verification

Test the complete lifecycle, including:

- R2 upload and retrieval.
- Supabase upload and retrieval.
- Storage provider switching.
- Persistence across application restarts.
- Existing historical media access.
- Selfie-enabled and selfie-disabled interview flows.
- Optional and required selfie behavior.
- Camera permission denial.
- Invalid image uploads.
- Storage failures.
- Database failures after successful uploads.
- Repeated submission or upload attempts.
- Cleanup and backward compatibility.

Run the existing relevant tests, linting, type checks, and build commands. Use the actual commands defined by the repository rather than inventing new ones.

## 10. Definition of Done

The implementation is complete when:

- [ ] Cloudflare R2 is integrated through a proper storage adapter.
- [ ] Supabase remains available through its own adapter.
- [ ] The active storage provider can be changed through the admin panel.
- [ ] The selected provider is persisted in the database.
- [ ] New audio uploads use the selected storage driver.
- [ ] Selfie images use the same storage abstraction.
- [ ] Historical media remains accessible after provider switching.
- [ ] Existing Supabase infrastructure has not been destructively removed.
- [ ] Selfie capture appears at the final stage of the interview.
- [ ] Administrators can configure whether selfie capture is disabled, optional, or required.
- [ ] Camera framing supports the required aspect-ratio behavior without unwanted black padding.
- [ ] Only necessary media references and metadata are persisted.
- [ ] Storage and database failure scenarios are handled explicitly.
- [ ] The existing interview experience remains functional.
- [ ] No unnecessary infrastructure or speculative features have been introduced.

---

**Final Direction**

Build this as a small, well-separated, provider-agnostic storage capability rather than a Supabase-to-R2 replacement scattered throughout the application.

R2 is the intended primary storage destination, Supabase remains a supported legacy/alternative driver, and the administrator controls which provider handles new uploads.

The selfie feature should integrate naturally into the existing interview lifecycle and use the same storage infrastructure.

Most importantly, inspect the actual codebase first, preserve working functionality, follow the Driver / Adapter Pattern, and implement only what is genuinely needed.