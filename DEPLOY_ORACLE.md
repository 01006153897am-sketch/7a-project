# Deploy Backend on Oracle Cloud Always Free

## What we are deploying
- A single Ubuntu VM on Oracle Cloud.
- FastAPI served by `uvicorn` as a `systemd` service.
- `nginx` in front of the app on port `80`.

## Before you start
- Create an Oracle Cloud Free Tier account.
- Oracle commonly asks for a credit card to verify identity during signup.
- In OCI, create an Always Free compute instance.

Official references:
- Always Free resources: https://docs.oracle.com/iaas/Content/FreeTier/freetier_topic-Always_Free_Resources.htm
- Free tier overview: https://docs.oracle.com/iaas/Content/FreeTier/freetier.htm
- Creating a Linux VM: https://docs.oracle.com/en-us/iaas/Content/Compute/Tasks/launchinginstance.htm

## 1. Create the VM
- In Oracle Cloud Console, open `Compute` -> `Instances`.
- Click `Create instance`.
- Use Ubuntu 22.04 or newer.
- Prefer an `Always Free` shape.
- Keep the generated SSH key pair or upload your own public key.
- Make sure the instance gets a public IPv4 address.

## 2. Open the needed ports
- In the instance subnet security list or network security group, allow inbound:
  - TCP `22` for SSH
  - TCP `80` for HTTP
  - TCP `443` later if you add HTTPS

## 3. SSH into the VM

```bash
ssh -i /path/to/private-key ubuntu@YOUR_PUBLIC_IP
```

## 4. Install system packages

```bash
sudo apt update
sudo apt install -y python3-venv python3-pip nginx git
```

## 5. Upload the project
- Option A: clone from GitHub
- Option B: upload a zip and extract it

Example with Git:

```bash
git clone https://github.com/YOUR_USERNAME/YOUR_REPO.git /home/ubuntu/7A
cd /home/ubuntu/7A
```

## 6. Create the virtual environment and install dependencies

```bash
python3 -m venv .venv
source .venv/bin/activate
pip install --upgrade pip
pip install -r requirements.txt
```

## 7. Configure environment variables

```bash
cp deploy/oracle/7a.env.example deploy/oracle/7a.env
nano deploy/oracle/7a.env
```

Recommended first values:
- `DATABASE_URL=sqlite:////home/ubuntu/7A/7a.db`
- `SECRET_KEY=` any long random secret
- `CORS_ORIGINS=https://ann-fc377.web.app,https://ann-fc377.firebaseapp.com`

## 8. Install the systemd service

```bash
sudo cp deploy/oracle/7a-backend.service /etc/systemd/system/7a-backend.service
sudo systemctl daemon-reload
sudo systemctl enable 7a-backend
sudo systemctl start 7a-backend
sudo systemctl status 7a-backend
```

## 9. Configure nginx

```bash
sudo cp deploy/oracle/nginx-7a.conf /etc/nginx/sites-available/7a
sudo ln -s /etc/nginx/sites-available/7a /etc/nginx/sites-enabled/7a
sudo rm -f /etc/nginx/sites-enabled/default
sudo nginx -t
sudo systemctl restart nginx
```

## 10. Test the backend
- Open:
  `http://YOUR_PUBLIC_IP/docs`

If FastAPI is running, the Swagger page should load.

## 11. Connect the frontend to Oracle
- Edit [`frontend/js/config.js`](/c:/7A/frontend/js/config.js)
- Replace:

```js
window.APP_CONFIG = window.APP_CONFIG || {
  apiBaseUrl: window.location.origin
};
```

With:

```js
window.APP_CONFIG = window.APP_CONFIG || {
  apiBaseUrl: "http://YOUR_PUBLIC_IP"
};
```

Then redeploy the frontend:

```powershell
.\firebase-local.cmd deploy --only hosting --project ann-fc377
```

## 12. Useful commands on the server

```bash
sudo systemctl restart 7a-backend
sudo systemctl status 7a-backend
journalctl -u 7a-backend -n 100 --no-pager
sudo systemctl restart nginx
```

## Notes
- This setup uses SQLite first because it is simplest to get online quickly.
- If the VM is recreated, local SQLite data is lost unless you back it up.
- Later we can move to Postgres inside Oracle Cloud if you want a stronger setup.
