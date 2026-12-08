# Workplace directory

The dashboard workplace directory is available at `/dashboard/workplaces`.

## Capabilities

- Create and edit workplace/employer records and assign each to a union branch.
- Search workplaces by name, industry, or registration number.
- Activate or deactivate a workplace without deleting its history.
- Assign members as workers or workplace representatives.
- Move a member to another workplace in the same branch; the previous active assignment is closed.
- Keep the legacy `members.employer` field synchronized for existing filters.
- Import existing employer names into workplace records during database migration `0014`.

## API

All endpoints require authentication and the corresponding member permissions. Branch, district, and province administrators are restricted to their resolved branch scope.

| Method | Endpoint | Purpose |
| --- | --- | --- |
| GET | `/api/v1/workplaces` | Paginated workplace directory |
| GET | `/api/v1/workplaces/branches` | Branch options within the caller's scope |
| POST | `/api/v1/workplaces` | Create a workplace |
| GET | `/api/v1/workplaces/:id` | Workplace details and counts |
| PATCH | `/api/v1/workplaces/:id` | Update workplace details/status |
| DELETE | `/api/v1/workplaces/:id` | Soft-delete an empty workplace |
| GET | `/api/v1/workplaces/:id/members` | Current workers and representatives |
| GET | `/api/v1/workplaces/:id/candidates?search=...` | Find unassigned or differently assigned members in the same branch |
| POST | `/api/v1/workplaces/:id/members/:memberId` | Assign a worker or representative |
| DELETE | `/api/v1/workplaces/:id/members/:memberId` | End a workplace assignment |

Workplace deletion is rejected while active member assignments remain. Deactivation is preferred when a workplace has an employment history that should be retained.
