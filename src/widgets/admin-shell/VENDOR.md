# Vendored Dashboard Shell Components

## https://github.com/Kiranism/next-shadcn-dashboard-starter
- Commit: `80255d8ef9dc2120ebfb5ab652342de257a4e979`
- Ref requested: `HEAD`
- License files: `UPSTREAM-LICENSE` (MIT)
- Paths copied / adapted:
  - `src/components/ui/avatar.tsx` -> `src/shared/ui/avatar.tsx`
  - `src/components/ui/collapsible.tsx` -> `src/shared/ui/collapsible.tsx`
  - `src/components/layout/sidebar-toggle.tsx` -> `src/widgets/admin-shell/ui/SidebarToggle.tsx`
  - `src/components/user-avatar-profile.tsx` -> `src/widgets/admin-shell/ui/UserAvatarProfile.tsx`
  - `src/components/org-switcher.tsx` -> `src/widgets/admin-shell/ui/OrgSwitcher.tsx`
  - `src/components/layout/app-sidebar.tsx` -> `src/widgets/admin-shell/ui/AdminSidebar.tsx` & `src/widgets/admin-shell/ui/NavUser.tsx`
  - `src/app/dashboard/layout.tsx` -> `src/app/layouts/AdminLayout.tsx` & `src/widgets/admin-shell/ui/AdminShell.tsx`

### Local modifications
- Adapted `@/components/*` and `@/lib/utils` imports to FSD slices (`@/shared/ui/*`, `@/shared/lib/utils`, `@/shared/config`).
- Replaced `@tabler/icons-react` icon imports with the repository's existing `lucide-react` icons.
- Wired `OrgSwitcher`, `NavUser`, and `AdminSidebar` to existing `open-question` routes (`PAGE_ROUTES`), Master Admin / Tenant Admin navigation groups, and Clerk's `openUserProfile()` / `signOut()`.
- Persisted `sidebar_state` cookie via `cookies()` in `AdminLayout.tsx`.
