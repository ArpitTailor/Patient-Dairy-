# HomeoCare Deployment & MongoDB Atlas Setup Guide

## 1. MongoDB Atlas Setup (Production)

1. Sign in to [MongoDB Atlas](https://www.mongodb.com/cloud/atlas) and create a new cluster (M0 Free or Dedicated).
2. Under **Database Access**, create a database user with `readWrite` permission on the `homeocare` database and store the strong password securely.
3. Under **Network Access**, add your Render backend outbound IPs (or `0.0.0.0/0` only if dynamic IPs are required, paired with strong TLS and credentials).
4. Click **Connect -> Drivers -> Python** and copy the SRV connection string:
   ```
   mongodb+srv://<username>:<password>@<cluster-url>/homeocare?retryWrites=true&w=majority&tls=true
   ```
5. Indexes are automatically ensured on startup by `app/config/database.py`.

## 2. Backend Deployment on Render

1. Push the `homeocare` repository to GitHub.
2. In Render, click **New + -> Web Service** (or import `homeocare/render.yaml`).
3. Configure:
   - **Root Directory**: `homeocare/backend`
   - **Runtime**: Python 3
   - **Build Command**: `pip install -r requirements.txt`
   - **Start Command**: `gunicorn run:app --bind 0.0.0.0:$PORT --workers 2 --threads 4 --timeout 60`
4. Set Environment Variables in Render:
   - `FLASK_ENV=production`
   - `FLASK_DEBUG=False`
   - `SECRET_KEY=<64-char-random-hex>`
   - `JWT_SECRET_KEY=<64-char-random-hex>`
   - `MONGO_URI=<your-mongodb-atlas-uri>`
   - `MONGO_DB_NAME=homeocare`
   - `CORS_ORIGINS=https://your-vercel-app.vercel.app`
5. Verify deployment at `https://<your-render-service>.onrender.com/api/health`.

## 3. Frontend Deployment on Vercel

1. In Vercel, click **Add New -> Project** and select your repository.
2. Set **Root Directory** to `homeocare/frontend`.
3. Framework Preset: **Vite** (`npm run build`, output directory `dist`).
4. Add Environment Variable:
   - `VITE_API_BASE_URL=https://<your-render-service>.onrender.com/api`
5. `homeocare/frontend/vercel.json` is already included to handle React Router SPA rewrites.
6. Deploy and update `CORS_ORIGINS` on Render to match your exact Vercel domain.

## 4. Secure MongoDB Backups

Run scheduled encrypted backups using `mongodump`:

```bash
mongodump --uri="$MONGO_URI" --archive="homeocare_backup_$(date +%F).gz" --gzip
```

Store backup archives in encrypted cloud storage (e.g., AWS S3 with SSE-KMS or Google Cloud Storage) with restricted IAM access and retention policies matching local healthcare compliance requirements.

