# Users API

As of now any user can GET data for any user from the DB but only the information privileged to that user will be returned, tracked by their user access token. This is handled by the RLS policies on the DB. 

| Method | Route | Result |
| --- | --- | --- |
| GET | `/users/:id` | Query user data by ID |
| GET | `/users/username/:id` | Query user data by username |
| GET | `/users/:id/profilePicture` | Retrieves the signed URL to the PFP for user_id |
| POST | `/users` | Create a new user, requiring at least a username and email |
| PATCH | `/users/:id` | Updates a user |
| PATCH | `/users/:id/profilePicture` | Updates a users PFP in the supabase bucket, converting the image to a jpg first |
| DELETE | `/users/:id` | Deletes a user |

`:id` is the user_id column within the users table of the DB. `/users/:id` responses should contain data for the following columns, it is considered priviledged if only the user matching the ID has access to the data:

| Column | Privileged |
| --- | --- |
| user_id | FALSE |
| username | FALSE |
| email | TRUE |
| profile_picture | FALSE |

## Signup workflow

Supabase must create the auth account first because `users.user_id` references
`auth.users.id`. Once a session is available, the frontend checks for that ID in
`users` and calls `POST /users` with the session token, username, and email before
redirecting into the app. If email confirmation is enabled, this happens in the
confirmation callback instead. Login repeats the check to repair accounts that
are missing their application profile, while preserving existing profiles.

Apply migration `20261213000000_allow_user_profile_creation.sql` when deploying
this change. It allows authenticated users to insert only their own profile.
If profile setup fails, the frontend signs out locally and asks the user to sign
in again to retry setup.

## Tests

Run the controller and service tests from the repository root:

```sh
npm --prefix backend run test -- modules/users
```
