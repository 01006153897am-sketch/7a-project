import uuid
import qrcode
import os

os.makedirs("assets/qrcodes", exist_ok=True)


def generate_qr():
    token = str(uuid.uuid4())

    path = f"assets/qrcodes/{token}.png"

    img = qrcode.make(token)
    img.save(path)

    return token, f"/assets/qrcodes/{token}.png"