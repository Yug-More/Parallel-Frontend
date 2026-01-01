# VS Code OAuth Integration - Manual Test Checklist

This document provides a checklist for testing the VS Code extension OAuth flow.

## Environment Setup

### Required Environment Variables
```bash
# Backend (.env)
VITE_API_BASE_URL=http://localhost:8000

# Frontend (.env.local) - Optional
VITE_ENABLE_DEV_PAT=false  # Set to "true" to show PAT generator (dev only)
VITE_API_BASE_URL=http://localhost:8000
```

## Test Scenarios

### 1. OAuth Authorization - Logged In User

**Steps:**
1. Sign in to Parallel at `/app`
2. Open VS Code and run "Parallel: Sign In" from Command Palette
3. Browser opens to `/oauth/authorize?client_id=vscode&...`
4. Verify approval screen shows:
   - [ ] App name "Parallel VS Code"
   - [ ] Your logged-in user badge (name + email)
   - [ ] Requested scopes/permissions list
   - [ ] "Authorize" and "Cancel" buttons
   - [ ] Terms/Privacy links in footer

**Expected:**
- [ ] Clean, professional OAuth consent UI
- [ ] User can review permissions before approving

### 2. OAuth Authorization - Click Approve

**Steps:**
1. From the approval screen, click "Authorize"
2. Observe the loading state

**Expected:**
- [ ] Button shows "Authorizing..." with spinner
- [ ] Success screen appears with green checkmark
- [ ] "Returning to VS Code..." countdown
- [ ] Page redirects (or shows hint to close tab)

### 3. OAuth Authorization - Not Logged In

**Steps:**
1. Sign out of Parallel (or use incognito)
2. Navigate directly to `/oauth/authorize?client_id=vscode`

**Expected:**
- [ ] "Sign in required" screen appears
- [ ] "Sign in to Parallel" button is visible
- [ ] "Cancel" button is visible
- [ ] Clicking "Sign in" navigates to login

### 4. OAuth Authorization - After Login Redirect

**Steps:**
1. Start from not-logged-in OAuth flow
2. Click "Sign in to Parallel"
3. Log in successfully
4. Should return to OAuth flow

**Expected:**
- [ ] After login, user is returned to approval screen
- [ ] User info is correctly populated

### 5. OAuth Authorization - Cancel Flow

**Steps:**
1. From approval screen, click "Cancel"

**Expected:**
- [ ] If redirect_uri exists: redirect with `error=access_denied`
- [ ] If no redirect_uri: navigate to `/app/vscode`

### 6. OAuth Error Handling

**Steps:**
1. Simulate backend errors (e.g., stop backend)
2. Try to approve authorization

**Expected:**
- [ ] Error message appears (not a crash)
- [ ] User can retry
- [ ] App doesn't "soft-brick"

### 7. VS Code Settings Page - Not Connected

**Steps:**
1. Navigate to `/app/vscode` when not connected

**Expected:**
- [ ] Status pill shows "Not connected"
- [ ] "Get started" card with install/connect instructions
- [ ] "Connect from VS Code" is the recommended option
- [ ] PAT generator is HIDDEN (unless `VITE_ENABLE_DEV_PAT=true`)
- [ ] Permissions card visible

### 8. VS Code Settings Page - Connected

**Steps:**
1. Complete OAuth flow successfully
2. Navigate to `/app/vscode`

**Expected:**
- [ ] Status pill shows "Connected" (green)
- [ ] Sessions table lists active connections
- [ ] "Disconnect all" button works
- [ ] Individual "Revoke" buttons work
- [ ] After revoke, status updates

### 9. PAT Generator - Dev Mode Only

**Steps:**
1. Set `VITE_ENABLE_DEV_PAT=true` in env
2. Rebuild/restart frontend
3. Navigate to `/app/vscode` (not connected)

**Expected:**
- [ ] PAT generator card appears with "Dev Only" badge
- [ ] "Generate token" button works
- [ ] Token appears with copy button
- [ ] Token is NOT shown when `VITE_ENABLE_DEV_PAT=false`

### 10. Production Build PAT Hidden

**Steps:**
1. Build production: `npm run build`
2. Serve the build (e.g., `npx serve dist`)
3. Navigate to VS Code page

**Expected:**
- [ ] PAT generator is NOT visible
- [ ] Only browser OAuth flow is shown

### 11. Error Boundary - Render Crash

**Steps:**
1. (Dev) Intentionally break OAuthAuthorize component
2. Navigate to `/oauth/authorize`

**Expected:**
- [ ] Error boundary shows friendly error
- [ ] "Try Again" and "Go to Dashboard" buttons work
- [ ] App doesn't white-screen

### 12. Logout/Login Cycle

**Steps:**
1. Be logged in at `/app`
2. Log out
3. Log back in
4. Navigate around the app

**Expected:**
- [ ] No "soft-brick" (app doesn't get stuck)
- [ ] All pages load correctly after re-login

## API Endpoints Required

The following backend endpoints should exist:

| Endpoint | Method | Purpose |
|----------|--------|---------|
| `/api/me` | GET | Get current user |
| `/api/v1/oauth/authorize` | POST | Process OAuth approval |
| `/api/v1/oauth/revoke` | POST | Revoke OAuth token |
| `/api/v1/oauth/sessions` | GET | List OAuth sessions |
| `/api/v1/integrations/vscode/status` | GET | Get VS Code status |
| `/api/v1/integrations/vscode/sessions` | GET | List sessions |
| `/api/v1/integrations/vscode/sessions/:id/revoke` | POST | Revoke session |
| `/api/v1/integrations/vscode/disconnect` | POST | Disconnect all |

## Browser Compatibility

Test on:
- [ ] Chrome (latest)
- [ ] Firefox (latest)
- [ ] Safari (latest)
- [ ] Edge (latest)

## Accessibility

- [ ] Keyboard navigation works
- [ ] Focus states are visible
- [ ] Screen reader announces content correctly
- [ ] Color contrast is sufficient

## Notes

- The OAuth flow is initiated from VS Code, NOT from the web UI
- The web UI's "Connect" flow is for checking approval status, not starting auth
- PAT is a development/fallback option only



