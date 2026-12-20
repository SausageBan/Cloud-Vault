# File sharing

All endpoints below require `Authorization: Bearer <aether_token>`.

- `GET /api/v1/files` lists files owned by the signed-in user and includes each file's `shared_count`.
- `GET /api/v1/files/shared-with-me` lists active files shared with the signed-in user. Shared access is read-only: recipients can list and download, but cannot manage shares or delete the owner's file.
- `POST /api/v1/files/:id/shares` shares an owned active file with an existing account. JSON body: `{ "email": "recipient@example.com", "role": "Viewer" }`.
- `GET /api/v1/files/:id/shares` lists recipients for an owned active file.
- `DELETE /api/v1/files/:id/shares/:shareId` revokes a recipient's access; only the owner can do this.
- `DELETE /api/v1/files/shared-with-me/:id` removes the file from the signed-in recipient's shared list by revoking that recipient's grant.
- `GET /api/v1/files/:id/download` permits the owner or a current recipient to download an active file.

Sharing requests return `404` when the signed-in user does not own the file. Only existing accounts can be selected as recipients. Moving an owned file to Trash hides it from recipients; restoring it makes the existing grants active again.

## Storage overview

`GET /api/v1/storage/overview` requires `Authorization: Bearer <aether_token>` and returns the signed-in user's storage summary:

- `quota`: active-file bytes used and the account allocation.
- `trashBytes` and `trashFileCount`: soft-deleted files.
- `activeFileCount`: active files.
- `breakdown`: active-file byte totals grouped into Documents, Images, Archives, and Other.
- `largestFiles`: up to five largest active files, including their name, type, size, and date.