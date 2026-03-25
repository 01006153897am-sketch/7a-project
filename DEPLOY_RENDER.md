# Deploy Backend Externally on Render

## 1. Push the project to GitHub
- Create a new GitHub repository.
- Upload the contents of this project.

## 2. Create the backend on Render
- Open Render Dashboard.
- Choose `New` -> `Blueprint`.
- Connect your GitHub repository.
- Render will detect [`render.yaml`](/c:/7A/render.yaml).

## 3. Confirm the generated resources
- A web service named `7a-backend`
- A Postgres database named `7a-db`

## 4. Deploy
- Click `Apply`.
- Wait for the first deploy to finish.

## 5. Copy the backend URL
- It will look similar to:
  `https://7a-backend.onrender.com`

## 6. Update the frontend API URL
- Open [`frontend/js/config.js`](/c:/7A/frontend/js/config.js)
- Replace `window.location.origin` with your Render backend URL.

Example:

```js
window.APP_CONFIG = window.APP_CONFIG || {
  apiBaseUrl: "https://7a-backend.onrender.com"
};
```

## 7. Redeploy the frontend to Firebase

```powershell
.\firebase-local.cmd deploy --only hosting --project ann-fc377
```
